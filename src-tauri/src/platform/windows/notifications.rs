//! Notifications on Windows, read with `UserNotificationListener`: the app,
//! its icon, and the texts of each toast in the notification centre.
//!
//! Windows only gives listeners the visuals: a toast's buttons and reply
//! box stay with the app that sent it. The listener's change event is not
//! always available outside the Store; the centre is then checked every
//! second (one cheap call).

use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::mpsc::{self, SyncSender};
use std::time::Duration;

use windows::Foundation::{Size, TypedEventHandler};
use windows::UI::Notifications::Management::{
    UserNotificationListener, UserNotificationListenerAccessStatus,
};
use windows::UI::Notifications::{
    KnownNotificationBindings, NotificationKinds, ToastNotificationManager, ToastNotificationMode,
    UserNotification, UserNotificationChangedEventArgs,
};
use windows::Win32::System::Com::{COINIT_MULTITHREADED, CoInitializeEx};
use windows::core::Interface;

use super::media::{read_artwork, unix_ms};
use crate::media::Artwork;
use crate::notifications::RawNotification;

const POLL: Duration = Duration::from_secs(1);
const ICON_SIZE: f32 = 64.0;

pub fn start_notification_watch(
    handler: impl Fn(RawNotification) + Send + 'static,
    removed: impl Fn(&HashSet<(u32, i64)>) + Send + 'static,
) {
    let spawned = std::thread::Builder::new()
        .name("topglint-notifications".into())
        .spawn(move || {
            if let Err(e) = run(handler, removed) {
                log::warn!("notifications unavailable: {e}");
            }
        });
    if let Err(e) = spawned {
        log::error!("could not start the notification watcher: {e}");
    }
}

fn run(
    handler: impl Fn(RawNotification),
    removed: impl Fn(&HashSet<(u32, i64)>),
) -> windows::core::Result<()> {
    // SAFETY: COM for this worker thread only; the blocking joins need MTA.
    unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.ok()?;
    let listener = UserNotificationListener::Current()?;
    let mut status = listener.GetAccessStatus()?;
    if status == UserNotificationListenerAccessStatus::Unspecified {
        status = listener.RequestAccessAsync()?.join()?;
    }
    if status != UserNotificationListenerAccessStatus::Allowed {
        log::warn!("notifications: access {status:?} (Settings › Privacy › Notifications)");
        return Ok(());
    }

    let (tx, rx) = mpsc::sync_channel::<()>(1);
    let evented = subscribe(&listener, &tx);
    log::info!(
        "notification watcher started ({})",
        if evented { "events" } else { "polling" }
    );

    // What is already in the centre is not news.
    let identity =
        |n: &UserNotification| Some((n.Id().ok()?, n.CreationTime().ok()?.UniversalTime));
    let mut known: HashSet<_> = current(&listener)?.iter().filter_map(identity).collect();
    let mut icons: HashMap<String, Option<Artwork>> = HashMap::new();

    loop {
        if evented {
            if rx.recv().is_err() {
                break;
            }
        } else {
            std::thread::sleep(POLL);
        }
        let Ok(list) = current(&listener) else {
            continue;
        };
        let mut next = HashSet::new();
        let mut fresh = Vec::new();
        for n in &list {
            let Some(key) = identity(n) else {
                continue;
            };
            if next.insert(key) && !known.contains(&key) {
                fresh.push((key.1, n));
            }
        }
        if !known.is_subset(&next) {
            removed(&next);
        }
        known = next;
        fresh.sort_by_key(|(time, _)| *time);
        for (_, n) in fresh {
            if icons.len() >= 50 {
                icons.clear();
            }
            if let Some(raw) = read(n, &mut icons) {
                handler(raw);
            }
        }
    }
    Ok(())
}

/// The change event, when Windows allows it for this app.
fn subscribe(listener: &UserNotificationListener, tx: &SyncSender<()>) -> bool {
    let tx = tx.clone();
    let handler =
        TypedEventHandler::<UserNotificationListener, UserNotificationChangedEventArgs>::new(
            move |_, _| {
                let _ = tx.try_send(());
                Ok(())
            },
        );
    listener.NotificationChanged(&handler).is_ok()
}

fn current(listener: &UserNotificationListener) -> windows::core::Result<Vec<UserNotification>> {
    let list = listener
        .GetNotificationsAsync(NotificationKinds::Toast)?
        .join()?;
    Ok(list.into_iter().collect())
}

fn read(
    n: &UserNotification,
    icons: &mut HashMap<String, Option<Artwork>>,
) -> Option<RawNotification> {
    let app = n.AppInfo().ok()?;
    let app_id = app.AppUserModelId().ok()?.to_string();
    let display = app.DisplayInfo().ok()?;
    let app_name = display
        .DisplayName()
        .map(|s| s.to_string())
        .unwrap_or_default();
    let texts: Vec<String> = n
        .Notification()
        .and_then(|n| n.Visual())
        .and_then(|v| v.GetBinding(&KnownNotificationBindings::ToastGeneric()?))
        .and_then(|b| b.GetTextElements())
        .map(|list| {
            list.into_iter()
                .filter_map(|t| t.Text().ok())
                .map(|t| t.to_string())
                .collect()
        })
        .unwrap_or_default();
    let mut texts = texts.into_iter().filter(|t| !t.trim().is_empty());
    let title = texts.next().unwrap_or_default();
    let body = texts.collect::<Vec<_>>().join("\n");
    let icon = icons
        .entry(app_id.clone())
        .or_insert_with(|| {
            display
                .GetLogo(Size {
                    Width: ICON_SIZE,
                    Height: ICON_SIZE,
                })
                .and_then(|logo| read_artwork(&logo.cast()?))
                .ok()
                .or_else(|| shell_icon(&app_id))
        })
        .clone();
    Some(RawNotification {
        id: n.Id().ok()?,
        created_ticks: n.CreationTime().ok()?.UniversalTime,
        app_id,
        app_name,
        title,
        body,
        expires_at: n
            .Notification()
            .and_then(|toast| toast.ExpirationTime())
            .and_then(|time| time.Value())
            .ok()
            .map(|time| unix_ms(time.UniversalTime)),
        arrived_ms: n
            .CreationTime()
            .map(|t| unix_ms(t.UniversalTime))
            .unwrap_or(0),
        icon,
    })
}

/// IDs may be reused. Re-read the exact toast immediately before removal.
pub fn dismiss_windows_notification(id: u32, created: i64, sender: &str) -> Result<(), String> {
    let listener = UserNotificationListener::Current().map_err(|_| "Unavailable")?;
    if listener.GetAccessStatus().ok() != Some(UserNotificationListenerAccessStatus::Allowed) {
        return Err("Access denied".into());
    }
    let toast = listener.GetNotification(id).map_err(|_| "Expired")?;
    if sender.is_empty()
        || toast.CreationTime().map(|date| date.UniversalTime).ok() != Some(created)
        || toast
            .AppInfo()
            .and_then(|app| app.AppUserModelId())
            .map(|id| id.to_string())
            .ok()
            .as_deref()
            != Some(sender)
    {
        return Err("Expired".into());
    }
    listener
        .RemoveNotification(id)
        .map_err(|_| "Could not dismiss in Windows".into())
}

/// Classic (non-Store) apps have no logo for listeners: their Start menu
/// icon then, from the shell. On its own thread, as the shell wants a
/// single-threaded apartment and this worker is multithreaded.
fn shell_icon(app_id: &str) -> Option<Artwork> {
    let item = format!("shell:AppsFolder\\{app_id}");
    let size = ICON_SIZE as u32;
    let png = std::thread::spawn(move || super::file_thumbnail(Path::new(&item), size))
        .join()
        .ok()??;
    Some(Artwork {
        bytes: png,
        mime: "image/png".into(),
    })
}

/// Whether Windows holds banners back (Do not disturb, focus): anything
/// but the normal mode.
pub fn notifications_quiet() -> bool {
    ToastNotificationManager::GetDefault()
        .and_then(|m| m.NotificationMode())
        .is_ok_and(|mode| mode != ToastNotificationMode::Unrestricted)
}

/// Prefer the explicit window AUMID, falling back to the packaged process identity.
pub fn foreground_app_id() -> Option<String> {
    use windows::Win32::Foundation::{CloseHandle, PROPERTYKEY};
    use windows::Win32::Storage::Packaging::Appx::GetApplicationUserModelId;
    use windows::Win32::System::Com::StructuredStorage::{PropVariantClear, PropVariantToString};
    use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION};
    use windows::Win32::UI::Shell::PropertiesSystem::{
        IPropertyStore, SHGetPropertyStoreForWindow,
    };
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
    use windows::core::{GUID, PWSTR};
    const APP_ID: PROPERTYKEY = PROPERTYKEY {
        fmtid: GUID::from_u128(0x9f4c2855_9f79_4b39_a8d0_e1d42de1d5f3),
        pid: 5,
    };

    // SAFETY: query only, with bounded buffers and owned handles released below.
    unsafe {
        let window = GetForegroundWindow();
        if window.is_invalid() {
            return None;
        }
        let mut buf = [0u16; 256];
        if let Ok(props) = SHGetPropertyStoreForWindow::<IPropertyStore>(window)
            && let Ok(mut value) = props.GetValue(&APP_ID)
        {
            let converted = PropVariantToString(&value, &mut buf);
            let _ = PropVariantClear(&mut value);
            if converted.is_ok() && buf[0] != 0 {
                return String::from_utf16(&buf[..buf.iter().position(|c| *c == 0)?]).ok();
            }
        }
        let mut pid = 0;
        GetWindowThreadProcessId(window, Some(&mut pid));
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut len = buf.len() as u32;
        let result = GetApplicationUserModelId(process, &mut len, Some(PWSTR(buf.as_mut_ptr())));
        let _ = CloseHandle(process);
        result.ok().ok()?;
        String::from_utf16(buf.get(..len.checked_sub(1)? as usize)?).ok()
    }
}

/// Opens the app that sent a notification, by its app user model id.
pub fn launch_app(app_id: &str) -> Result<(), String> {
    std::process::Command::new("explorer.exe")
        .arg(format!("shell:AppsFolder\\{app_id}"))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
