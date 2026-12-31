//! Reacts to what the system reports (see `platform::SystemEvent`): the
//! island is re-placed when displays change or the session resumes, and the
//! frontend is told when a fullscreen app takes over.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager};

use crate::island;
use crate::platform::{self, SystemEvent};

/// Latest fullscreen state, for a frontend that starts (or reloads) late.
static FULLSCREEN: AtomicBool = AtomicBool::new(false);
#[cfg(windows)]
static MOVE_QUEUED: AtomicBool = AtomicBool::new(false);

pub const FULLSCREEN_EVENT: &str = "system://fullscreen";

/// True while a fullscreen app covers the island's monitor.
#[tauri::command]
pub fn get_fullscreen() -> bool {
    FULLSCREEN.load(Ordering::Relaxed)
}

static SAVER: AtomicBool = AtomicBool::new(false);
#[tauri::command]
pub fn saving_power() -> bool {
    SAVER.load(Ordering::Relaxed)
}

#[test]
fn power_mode_restores_after_unplug_and_reconnect() {
    assert!(!saver_enabled("auto", false));
    assert!(saver_enabled("auto", true));
    assert!(!saver_enabled("auto", false));
    assert!(saver_enabled("on", false));
    assert!(!saver_enabled("off", true));
}

fn saver_enabled(mode: &str, battery: bool) -> bool {
    mode == "on" || (mode == "auto" && battery)
}

pub fn update_power(handle: &AppHandle) {
    #[cfg(windows)]
    let battery = {
        use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
        let mut status = SYSTEM_POWER_STATUS::default();
        // SAFETY: Windows writes into a local status structure.
        unsafe { GetSystemPowerStatus(&mut status) }.is_ok() && status.ACLineStatus == 0
    };
    #[cfg(not(windows))]
    let battery = false;
    let enabled = saver_enabled(&crate::settings::get().general.power_saver, battery);
    if SAVER.swap(enabled, Ordering::Relaxed) != enabled {
        let _ = handle.emit("system://saver", enabled);
    }
}

pub fn start(handle: &AppHandle) {
    update_power(handle);
    let handle = handle.clone();
    platform::start_system_watch(move |event| {
        log::info!("system: {event:?}");
        match event {
            #[cfg(windows)]
            SystemEvent::PowerChanged => update_power(&handle),
            #[cfg(windows)]
            SystemEvent::ForegroundDisplayChanged => {
                if MOVE_QUEUED.swap(true, Ordering::Relaxed) {
                    return;
                }
                let main = handle.clone();
                let queued = handle.run_on_main_thread(move || {
                    MOVE_QUEUED.store(false, Ordering::Relaxed);
                    if crate::settings::follows_active_window()
                        && let Some(window) = main.get_webview_window(island::LABEL)
                        && let Err(error) = island::place(&window)
                    {
                        log::warn!("could not follow the active display: {error}");
                    }
                });
                if queued.is_err() {
                    MOVE_QUEUED.store(false, Ordering::Relaxed);
                }
            }
            SystemEvent::Fullscreen(on) => {
                FULLSCREEN.store(on, Ordering::Relaxed);
                if let Err(e) = handle.emit(FULLSCREEN_EVENT, on) {
                    log::warn!("could not tell the island about fullscreen: {e}");
                }
            }
            SystemEvent::DisplayChanged | SystemEvent::Resumed | SystemEvent::TaskbarCreated => {
                update_power(&handle);
                let _ = handle.emit("system://monitors", ());
                let main = handle.clone();
                let result = handle.run_on_main_thread(move || {
                    if let Some(window) = main.get_webview_window(island::LABEL) {
                        if let Err(e) = island::place(&window) {
                            log::warn!("could not re-place the island: {e}");
                        }
                        platform::prepare_island_window(&window);
                    }
                });
                if let Err(e) = result {
                    log::warn!("could not reach the main thread: {e}");
                }
            }
        }
    });
}
