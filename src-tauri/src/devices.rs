//! Connected device batteries: Bluetooth (Classic & BLE), Logitech HID++ 2.0
//! (Lightspeed, Bolt, Unifying, USB), Xbox controllers (XInput & BLE), Keychron
//! HID, generic HID battery devices, and laptop system battery.
//!
//! A background watcher refreshes every 15 seconds, emits `devices://changed`
//! when readings change, and announces newly connected wireless peripherals or
//! low batteries via `peeks`. Device names are shown on the island, never logged.

use std::collections::{HashMap, HashSet};
use std::sync::{LazyLock, Mutex, RwLock};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use crate::peeks::{BluetoothKind, SystemPeek};
use crate::platform;

pub const CHANGED_EVENT: &str = "devices://changed";
const POLL_EVERY: Duration = Duration::from_secs(15);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DeviceKind {
    Laptop,
    Mouse,
    Keyboard,
    Gamepad,
    Earbuds,
    Headphones,
    Speaker,
    Other,
}

impl DeviceKind {
    fn sort_rank(self) -> u8 {
        match self {
            Self::Laptop => 0,
            Self::Mouse => 1,
            Self::Keyboard => 2,
            Self::Gamepad => 3,
            Self::Earbuds => 4,
            Self::Headphones => 5,
            Self::Speaker => 6,
            Self::Other => 7,
        }
    }

    pub fn is_audio(self) -> bool {
        matches!(self, Self::Earbuds | Self::Headphones | Self::Speaker)
    }

    pub fn to_peek_kind(self) -> BluetoothKind {
        match self {
            Self::Keyboard => BluetoothKind::Keyboard,
            Self::Mouse => BluetoothKind::Mouse,
            Self::Gamepad => BluetoothKind::Gamepad,
            Self::Headphones => BluetoothKind::Headphones,
            Self::Earbuds => BluetoothKind::Earbuds,
            Self::Laptop | Self::Speaker | Self::Other => BluetoothKind::Other,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DeviceTransport {
    Bluetooth,
    Wireless,
    Usb,
    System,
}

/// Mirrors `DeviceBattery` in `src/ipc/devices.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceBattery {
    pub connected: bool,
    pub last_charge: Option<u8>,
    /// Unix seconds of the last successful Bluetooth battery scan.
    pub sampled_at: Option<u64>,
    pub id: String,
    pub name: String,
    pub kind: DeviceKind,
    pub transport: DeviceTransport,
    /// Battery percentage (0–100), or None when wired with no battery level.
    pub percent: Option<u8>,
    /// True when the level is coarse/approximate (e.g. XInput 4-step level).
    pub approximate: bool,
    pub charging: bool,
    pub wired: bool,
    /// Optional status hint ("Wired", "Charging", "Full", "Low", etc.).
    pub status: Option<String>,
}

static SNAPSHOT: LazyLock<RwLock<Vec<DeviceBattery>>> = LazyLock::new(RwLock::default);
static REFRESH_LOCK: LazyLock<Mutex<()>> = LazyLock::new(Mutex::default);

/// Normalized token for cross-provider deduplication (e.g. BLE + XInput or USB + receiver).
fn normalized_name(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_lowercase())
        .collect()
}

/// Merges and deduplicates readings collected from all providers, preferring
/// exact percentage readings over coarse/approximate ones and richer names.
pub fn merge_readings(raw: Vec<DeviceBattery>) -> Vec<DeviceBattery> {
    let mut merged: Vec<DeviceBattery> = Vec::new();
    let mut seen_ids: HashSet<String> = HashSet::new();

    // Exact readings first so they win over coarse XInput or duplicate transports.
    let mut ordered = raw;
    ordered.sort_by_key(|d| {
        (
            d.approximate,
            d.percent.is_none(),
            match d.transport {
                DeviceTransport::System => 0,
                DeviceTransport::Wireless => 1,
                DeviceTransport::Bluetooth => 2,
                DeviceTransport::Usb => 3,
            },
        )
    });

    for mut device in ordered {
        if let Some(p) = device.percent.as_mut() {
            *p = (*p).min(100);
        }
        device.name = device.name.trim().to_owned();
        if device.name.is_empty() {
            continue;
        }
        if !seen_ids.insert(device.id.clone()) {
            continue;
        }

        // Deduplicate XInput coarse gamepad against a connected Bluetooth Xbox gamepad
        // that already reports an exact 0–100% battery reading.
        if device.kind == DeviceKind::Gamepad && device.id.starts_with("xinput:") {
            let has_exact_bt_gamepad = merged.iter().any(|existing| {
                existing.kind == DeviceKind::Gamepad
                    && existing.transport == DeviceTransport::Bluetooth
                    && existing.percent.is_some()
                    && !existing.approximate
            });
            if has_exact_bt_gamepad {
                continue;
            }
        }

        // Deduplicate same peripheral appearing on two transports (e.g. Logitech USB + Lightspeed).
        let norm = normalized_name(&device.name);
        if !norm.is_empty()
            && let Some(existing) = merged.iter_mut().find(|existing| {
                !(existing.transport == DeviceTransport::Bluetooth
                    && device.transport == DeviceTransport::Bluetooth)
                    && existing.kind == device.kind
                    && normalized_name(&existing.name) == norm
            })
        {
            if existing.percent.is_none() && device.percent.is_some() {
                existing.percent = device.percent;
                existing.approximate = device.approximate;
            }
            existing.charging |= device.charging;
            existing.wired |= device.wired;
            continue;
        }

        merged.push(device);
    }

    merged.sort_by(|a, b| {
        a.kind
            .sort_rank()
            .cmp(&b.kind.sort_rank())
            .then_with(|| {
                a.name
                    .to_ascii_lowercase()
                    .cmp(&b.name.to_ascii_lowercase())
            })
            .then_with(|| a.id.cmp(&b.id))
    });
    merged
}

struct KnownDevice {
    connected: bool,
    last: DeviceBattery,
    low_announced: bool,
    last_seen: Instant,
}

#[derive(Default)]
struct WatchTracker {
    initialized: bool,
    known: HashMap<String, KnownDevice>,
}

impl WatchTracker {
    #[cfg(test)]
    fn update(&mut self, devices: &[DeviceBattery], now: Instant) -> Vec<SystemPeek> {
        self.scan(&mut devices.to_vec(), now, 20, 123)
    }

    fn scan(
        &mut self,
        devices: &mut Vec<DeviceBattery>,
        now: Instant,
        threshold: u8,
        timestamp: u64,
    ) -> Vec<SystemPeek> {
        let mut peeks = Vec::new();
        let present: HashSet<&str> = devices.iter().map(|d| d.id.as_str()).collect();
        for (id, entry) in self.known.iter_mut() {
            if !present.contains(id.as_str()) {
                entry.connected = false;
            }
        }

        for device in devices.iter_mut() {
            if device.transport == DeviceTransport::System {
                continue;
            }
            let entry = self
                .known
                .entry(device.id.clone())
                .or_insert_with(|| KnownDevice {
                    connected: false,
                    last: device.clone(),
                    low_announced: false,
                    last_seen: now,
                });
            let newly_connected = self.initialized && !entry.connected;
            if device.transport == DeviceTransport::Bluetooth {
                device.last_charge = device.percent.or(entry.last.last_charge);
                device.sampled_at = device.percent.map(|_| timestamp).or(entry.last.sampled_at);
            }
            if let Some(level) = device.percent {
                // A reconnect, missing reading or charging flag alone does not rearm alerts.
                if threshold > 0 && level > threshold {
                    entry.low_announced = false;
                }
                let low = threshold > 0 && level <= threshold && !device.charging && !device.wired;
                if self.initialized
                    && ((low && !entry.low_announced)
                        || (!low && newly_connected && !device.kind.is_audio()))
                {
                    peeks.push(SystemPeek::Bluetooth {
                        name: device.name.clone(),
                        device: device.kind.to_peek_kind(),
                        battery: level,
                        low,
                    });
                }
                entry.low_announced |= low;
            }
            entry.last = device.clone();
            entry.connected = true;
            entry.last_seen = now;
        }

        // Retain warnings for the session. Hide disconnected cards after an hour.
        self.known.retain(|_, v| {
            v.connected
                || v.low_announced
                || now.saturating_duration_since(v.last_seen) < Duration::from_secs(3600)
        });
        let mut offline: Vec<_> = self
            .known
            .values()
            .filter(|v| {
                !v.connected
                    && now.saturating_duration_since(v.last_seen) < Duration::from_secs(3600)
                    && v.last.transport == DeviceTransport::Bluetooth
            })
            .map(|v| DeviceBattery {
                connected: false,
                percent: None,
                charging: false,
                ..v.last.clone()
            })
            .collect();
        offline.sort_by(|a, b| a.id.cmp(&b.id));
        devices.extend(offline);
        self.initialized = true;
        peeks
    }
}

static TRACKER: LazyLock<Mutex<WatchTracker>> = LazyLock::new(Mutex::default);

/// Polls all platform providers, updates the cached snapshot, and emits events/peeks.
fn poll_once(app: &AppHandle) -> Vec<DeviceBattery> {
    let _guard = REFRESH_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut next = merge_readings(platform::read_device_batteries());
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let peeks = TRACKER.lock().unwrap_or_else(|e| e.into_inner()).scan(
        &mut next,
        Instant::now(),
        crate::settings::get().general.battery_warning,
        timestamp,
    );
    let changed = {
        let mut current = SNAPSHOT.write().unwrap_or_else(|e| e.into_inner());
        if *current != next {
            *current = next.clone();
            true
        } else {
            false
        }
    };
    if changed && let Err(e) = app.emit(CHANGED_EVENT, &next) {
        log::warn!("could not emit device batteries: {e}");
    }
    for peek in peeks {
        crate::peeks::announce(app, peek);
    }
    next
}

pub fn start(app: &AppHandle) {
    let app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("topglint-devices".into())
        .spawn(move || {
            platform::lower_thread_priority();
            loop {
                poll_once(&app);
                std::thread::sleep(if crate::system::saving_power() {
                    POLL_EVERY * 2
                } else {
                    POLL_EVERY
                });
            }
        });
    if let Err(e) = spawned {
        log::error!("could not start the device battery watch: {e}");
    }
}

/// Returns the latest cached device battery readings immediately.
#[tauri::command]
pub fn devices_list() -> Vec<DeviceBattery> {
    SNAPSHOT.read().unwrap_or_else(|e| e.into_inner()).clone()
}

/// Refreshes all connected device batteries off the UI thread.
#[tauri::command]
pub async fn devices_refresh(app: AppHandle) -> Vec<DeviceBattery> {
    tauri::async_runtime::spawn_blocking(move || poll_once(&app))
        .await
        .unwrap_or_else(|_| devices_list())
}

#[derive(Default, Serialize)]
pub(crate) struct PrivacyActivity {
    microphone: Option<bool>,
    camera: Option<bool>,
}

// Capability Access Manager tracks desktop and packaged apps separately.
// Never return or cache application names.
#[cfg(windows)]
fn capture_state(capability: &str) -> Option<bool> {
    use windows_registry::{CURRENT_USER, Key};
    fn scan(key: &Key, desktop: bool) -> Option<bool> {
        if key.get_string("Value").ok().as_deref() == Some("Deny") {
            return None;
        }
        let mut result = Some(false);
        for name in key.keys().ok()? {
            let Ok(app) = key.open(&name) else {
                result = None;
                continue;
            };
            let reading = if !desktop && name == "NonPackaged" {
                scan(&app, true)
            } else if app.get_string("Value").ok().as_deref() == Some("Deny") {
                Some(false)
            } else {
                match (
                    app.get_u64("LastUsedTimeStart"),
                    app.get_u64("LastUsedTimeStop"),
                ) {
                    (Ok(start), Ok(stop)) => Some(start != 0 && stop == 0),
                    (Err(_), Err(_)) => Some(false),
                    _ => None,
                }
            };
            match reading {
                Some(true) => return Some(true),
                None => result = None,
                Some(false) => {}
            }
        }
        result
    }
    let root = CURRENT_USER.open(format!(r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\{capability}")).ok()?;
    scan(&root, false)
}

#[tauri::command]
pub(crate) async fn privacy_activity() -> PrivacyActivity {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(|| PrivacyActivity {
        microphone: capture_state("microphone"),
        camera: capture_state("webcam"),
    })
    .await
    .unwrap_or_default();
    #[cfg(not(windows))]
    PrivacyActivity::default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dev(
        id: &str,
        name: &str,
        kind: DeviceKind,
        transport: DeviceTransport,
        percent: Option<u8>,
    ) -> DeviceBattery {
        DeviceBattery {
            connected: true,
            last_charge: None,
            sampled_at: None,
            id: id.into(),
            name: name.into(),
            kind,
            transport,
            percent,
            approximate: false,
            charging: false,
            wired: false,
            status: None,
        }
    }

    #[test]
    fn merges_and_orders_devices_by_category_and_deduplicates_xinput_against_ble() {
        let mut xinput = dev(
            "xinput:0",
            "Xbox Controller",
            DeviceKind::Gamepad,
            DeviceTransport::Wireless,
            Some(65),
        );
        xinput.approximate = true;
        let ble_xbox = dev(
            "bt:xbox",
            "Xbox Wireless Controller",
            DeviceKind::Gamepad,
            DeviceTransport::Bluetooth,
            Some(78),
        );
        let mouse = dev(
            "logi:1",
            "PRO X 2",
            DeviceKind::Mouse,
            DeviceTransport::Wireless,
            Some(92),
        );
        let buds = dev(
            "bt:buds",
            "Galaxy Buds",
            DeviceKind::Earbuds,
            DeviceTransport::Bluetooth,
            Some(105), // clamped to 100
        );
        let kb = dev(
            "bt:keychron",
            "Keychron Q1 Max",
            DeviceKind::Keyboard,
            DeviceTransport::Bluetooth,
            Some(64),
        );

        let merged = merge_readings(vec![xinput, buds, kb, mouse, ble_xbox]);
        let names: Vec<_> = merged
            .iter()
            .map(|d| (d.name.as_str(), d.percent))
            .collect();
        assert_eq!(
            names,
            vec![
                ("PRO X 2", Some(92)),
                ("Keychron Q1 Max", Some(64)),
                ("Xbox Wireless Controller", Some(78)),
                ("Galaxy Buds", Some(100)),
            ]
        );
    }

    #[test]
    fn keeps_xinput_controller_when_not_paired_over_bluetooth() {
        let mut xinput = dev(
            "xinput:0",
            "Xbox Controller",
            DeviceKind::Gamepad,
            DeviceTransport::Wireless,
            Some(65),
        );
        xinput.approximate = true;
        let merged = merge_readings(vec![xinput]);
        assert_eq!(merged.len(), 1);
        assert_eq!(merged[0].percent, Some(65));
        assert!(merged[0].approximate);
    }

    #[test]
    fn tracker_stays_quiet_at_start_and_announces_connect_and_low_battery() {
        let mut tracker = WatchTracker::default();
        let t0 = Instant::now();
        let mouse = dev(
            "logi:1",
            "PRO X 2",
            DeviceKind::Mouse,
            DeviceTransport::Wireless,
            Some(50),
        );
        let buds = dev(
            "bt:buds",
            "Galaxy Buds",
            DeviceKind::Earbuds,
            DeviceTransport::Bluetooth,
            Some(40),
        );
        // Initial scan: already connected devices are not announced.
        assert!(tracker.update(std::slice::from_ref(&mouse), t0).is_empty());

        // New audio device connects: audio peek handles connect, not bluetooth peek.
        assert!(
            tracker
                .update(&[mouse.clone(), buds.clone()], t0 + Duration::from_secs(15))
                .is_empty()
        );

        // New keyboard connects: announced once.
        let kb = dev(
            "bt:kb",
            "Keychron",
            DeviceKind::Keyboard,
            DeviceTransport::Bluetooth,
            Some(80),
        );
        let peeks = tracker.update(
            &[mouse.clone(), buds.clone(), kb.clone()],
            t0 + Duration::from_secs(30),
        );
        assert_eq!(peeks.len(), 1);
        assert!(matches!(
            &peeks[0],
            SystemPeek::Bluetooth { name, device: BluetoothKind::Keyboard, battery: 80, low: false } if name == "Keychron"
        ));

        // Earbuds drop to 10%: announced once as low battery.
        let mut low_buds = buds.clone();
        low_buds.percent = Some(10);
        let peeks = tracker.update(
            &[mouse.clone(), low_buds.clone(), kb.clone()],
            t0 + Duration::from_secs(45),
        );
        assert_eq!(peeks.len(), 1);
        assert!(matches!(
            &peeks[0],
            SystemPeek::Bluetooth { name, device: BluetoothKind::Earbuds, battery: 10, low: true } if name == "Galaxy Buds"
        ));

        // Still 10% next cycle: not spammed.
        assert!(
            tracker
                .update(&[mouse, low_buds, kb], t0 + Duration::from_secs(60))
                .is_empty()
        );
    }

    #[test]
    fn reconnect_keeps_last_reading_and_does_not_rearm_until_recharged() {
        let mut tracker = WatchTracker::default();
        let now = Instant::now();
        let mut bt = dev(
            "bt:1",
            "Keys",
            DeviceKind::Keyboard,
            DeviceTransport::Bluetooth,
            Some(60),
        );
        tracker.scan(&mut vec![bt.clone()], now, 30, 1);
        bt.percent = Some(28);
        assert_eq!(tracker.scan(&mut vec![bt.clone()], now, 30, 2).len(), 1);
        let mut offline = vec![];
        tracker.scan(&mut offline, now, 30, 3);
        assert!(!offline[0].connected);
        assert_eq!(offline[0].last_charge, Some(28));
        let mut missing = vec![DeviceBattery {
            percent: None,
            ..bt.clone()
        }];
        tracker.scan(&mut missing, now, 30, 4);
        assert!(missing[0].connected);
        assert_eq!(missing[0].sampled_at, Some(2));
        assert!(tracker.scan(&mut vec![bt.clone()], now, 30, 5).is_empty());
        tracker.scan(
            &mut vec![DeviceBattery {
                percent: Some(50),
                ..bt.clone()
            }],
            now,
            30,
            6,
        );
        assert_eq!(tracker.scan(&mut vec![bt], now, 30, 7).len(), 1);
    }
}
