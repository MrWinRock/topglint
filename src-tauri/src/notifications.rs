//! Session history is independent of the Windows notification centre.
//! Content stays in memory and out of the log.

use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::sync::{LazyLock, Mutex};

use serde::Serialize;
use tauri::http::{Response, StatusCode, header};
use tauri::{AppHandle, Emitter};
use tauri_plugin_opener::OpenerExt;

use crate::media::Artwork;
use crate::peeks::{self, SystemPeek};
use crate::{platform, protocol};

pub const CHANGED_EVENT: &str = "notifications://changed";
pub const ICON_SCHEME: &str = "topglint-notif";
const MAX_ITEMS: usize = 50;

/// A notification as the platform reads it.
pub struct RawNotification {
    pub id: u32,
    pub created_ticks: i64,
    pub app_id: String,
    pub app_name: String,
    pub title: String,
    pub body: String,
    pub arrived_ms: u64,
    pub expires_at: Option<u64>,
    pub icon: Option<Artwork>,
}

/// Mirrors `NotificationItem` in `src/ipc/notifications.ts`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationItem {
    pub id: u32,
    #[serde(skip)]
    source: (u32, i64),
    pub can_dismiss_windows: bool,
    pub app_id: String,
    pub app: String,
    pub title: String,
    pub body: String,
    pub arrived_at: u64,
    pub expires_at: Option<u64>,
    /// The app's icon URL.
    pub icon: Option<String>,
}

#[derive(Default)]
struct Store {
    entries: Vec<NotificationItem>,
    // Keep only event identities after a local clear to suppress replay.
    recent: std::collections::VecDeque<(u32, u64, u64)>,
    next_id: u32,
    /// App icons, by a short key derived from the app id.
    icons: HashMap<String, Artwork>,
}

static STORE: LazyLock<Mutex<Store>> = LazyLock::new(Mutex::default);

fn store() -> std::sync::MutexGuard<'static, Store> {
    STORE.lock().unwrap_or_else(|e| e.into_inner())
}

fn icon_key(app_id: &str) -> String {
    let mut hasher = DefaultHasher::new();
    app_id.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

impl Store {
    fn add(&mut self, raw: RawNotification) -> Option<NotificationItem> {
        let mut sender = DefaultHasher::new();
        raw.app_id.hash(&mut sender);
        let identity = (raw.id, raw.arrived_ms, sender.finish());
        if self.recent.contains(&identity) {
            return None;
        }
        self.recent.push_front(identity);
        self.recent.truncate(MAX_ITEMS);
        // A Windows id may be reused after expiry.
        self.next_id = self.next_id.wrapping_add(1);
        let key = icon_key(&raw.app_id);
        if let Some(icon) = raw.icon {
            self.icons.insert(key.clone(), icon);
        }
        let item = NotificationItem {
            id: self.next_id,
            source: (raw.id, raw.created_ticks),
            can_dismiss_windows: cfg!(windows) && !raw.app_id.is_empty(),
            app_id: raw.app_id,
            app: raw.app_name,
            title: raw.title,
            body: raw.body,
            arrived_at: raw.arrived_ms,
            expires_at: raw.expires_at,
            icon: self
                .icons
                .contains_key(&key)
                .then(|| protocol::url(ICON_SCHEME, &key)),
        };
        self.entries.insert(0, item.clone());
        self.entries.truncate(MAX_ITEMS);
        self.prune_icons();
        Some(item)
    }

    fn prune_icons(&mut self) {
        self.icons
            .retain(|key, _| self.entries.iter().any(|e| icon_key(&e.app_id) == *key));
    }

    fn remove(&mut self, id: u32) -> bool {
        let before = self.entries.len();
        self.entries.retain(|e| e.id != id);
        self.prune_icons();
        self.entries.len() != before
    }

    fn clear(&mut self) {
        self.entries.clear();
        self.icons.clear();
    }

    fn items(&self) -> Vec<NotificationItem> {
        self.entries.clone()
    }

    #[cfg(any(windows, test))]
    fn refresh_actions(&mut self, active: &std::collections::HashSet<(u32, i64)>) -> bool {
        let mut updated = false;
        for item in &mut self.entries {
            if item.can_dismiss_windows && !active.contains(&item.source) {
                item.can_dismiss_windows = false;
                updated = true;
            }
        }
        updated
    }
}

fn changed(app: &AppHandle) {
    if let Err(e) = app.emit(CHANGED_EVENT, store().items()) {
        log::warn!("could not send the notifications: {e}");
    }
}

fn is_quiet_app(quiet_apps: &[crate::settings::SavedEntry], app_id: &str) -> bool {
    !app_id.is_empty() && quiet_apps.iter().any(|app| app.value == app_id)
}

fn matches_foreground(sender: &str, active: Option<&str>) -> bool {
    !sender.is_empty() && active.is_some_and(|id| id.eq_ignore_ascii_case(sender))
}

fn on_event(app: &AppHandle, raw: RawNotification) {
    let (item, prefs) = {
        let mut history = store();
        let prefs = crate::settings::get().notifications;
        if !prefs.enabled {
            return;
        }
        let Some(item) = history.add(raw) else {
            return;
        };
        (item, prefs)
    };
    changed(app);
    if !prefs.peek
        || is_quiet_app(&prefs.quiet_apps, &item.app_id)
        || (prefs.suppress_foreground
            && matches_foreground(&item.app_id, platform::foreground_app_id().as_deref()))
    {
        return;
    }
    peeks::announce(
        app,
        SystemPeek::Notification {
            id: item.id,
            app: item.app,
            title: item.title,
            body: item.body,
            icon: item.icon,
        },
    );
}

/// Empties the list (the notifications stay in Windows' centre).
pub fn clear_all(app: &AppHandle) {
    store().clear();
    changed(app);
}

pub fn start(app: &AppHandle) {
    let app = app.clone();
    #[cfg(windows)]
    {
        let handle = app.clone();
        platform::start_notification_watch(
            move |event| on_event(&app, event),
            move |active| {
                if store().refresh_actions(active) {
                    changed(&handle);
                }
            },
        );
    }
    #[cfg(not(windows))]
    platform::start_notification_watch(move |event| on_event(&app, event));
}

#[tauri::command]
pub fn notifications_items() -> Vec<NotificationItem> {
    store().items()
}

/// Opens the app that sent it.
#[tauri::command]
pub fn notification_open(id: u32) -> Result<(), String> {
    let app_id = store()
        .entries
        .iter()
        .find(|e| e.id == id)
        .map(|e| e.app_id.clone())
        .ok_or("no such notification")?;
    if app_id.trim().is_empty() {
        return Err("Unknown sender".into());
    }
    platform::launch_app(&app_id)
}

#[tauri::command]
pub fn notification_dismiss(app: AppHandle, id: u32) {
    if store().remove(id) {
        changed(&app);
    }
}

/// The separate, confirmed Windows action leaves session history intact.
#[tauri::command]
pub fn notification_dismiss_windows(id: u32) -> Result<(), String> {
    #[cfg(windows)]
    {
        let item = store()
            .entries
            .iter()
            .find(|e| e.id == id && e.can_dismiss_windows)
            .cloned()
            .ok_or("Expired")?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        if item.expires_at.is_some_and(|end| u128::from(end) <= now) {
            return Err("Expired".into());
        }
        platform::dismiss_windows_notification(item.source.0, item.source.1, &item.app_id)
    }
    #[cfg(not(windows))]
    {
        let _ = id;
        Err("Unavailable".into())
    }
}

#[tauri::command]
pub fn notifications_clear(app: AppHandle) {
    clear_all(&app);
}

/// Whether a link from a notification may be opened: web and mail only.
pub fn is_openable(url: &str) -> bool {
    ["https://", "http://", "mailto:"].iter().any(|scheme| {
        url.len() > scheme.len()
            && url
                .get(..scheme.len())
                .is_some_and(|prefix| prefix.eq_ignore_ascii_case(scheme))
    })
}

/// Opens a link found in a notification, in the default browser.
#[tauri::command]
pub fn open_link(app: AppHandle, url: String) -> Result<(), String> {
    if !is_openable(&url) {
        return Err("only web and mail links open".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

/// Serves an app icon: `/<key>`.
pub fn serve_icon(path: &str) -> Response<Vec<u8>> {
    let key = path.trim_start_matches('/');
    let icon = store().icons.get(key).cloned();
    let response = match icon {
        Some(icon) => Response::builder()
            .header(header::CONTENT_TYPE, icon.mime)
            .header(header::CACHE_CONTROL, "max-age=3600")
            .body(icon.bytes),
        None => Response::builder()
            .status(StatusCode::NOT_FOUND)
            // Not cached by the web view: it may come later.
            .header(header::CACHE_CONTROL, "no-store")
            .body(Vec::new()),
    };
    response.unwrap_or_else(|_| Response::new(Vec::new()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn raw(id: u32, app_id: &str, icon: bool) -> RawNotification {
        RawNotification {
            id,
            created_ticks: i64::from(id),
            app_id: app_id.into(),
            app_name: "App".into(),
            title: format!("t{id}"),
            body: String::new(),
            arrived_ms: u64::from(id),
            expires_at: None,
            icon: icon.then(|| Artwork {
                bytes: vec![1],
                mime: "image/png".into(),
            }),
        }
    }

    #[test]
    fn reused_windows_id_disables_old_action_without_removing_history() {
        let mut s = Store::default();
        s.add(raw(7, "mail", false)).unwrap();
        s.entries[0].can_dismiss_windows = true;
        assert!(!s.refresh_actions(&[(7, 7)].into()));
        assert!(s.refresh_actions(&[(7, 8)].into()));
        assert!(!s.entries[0].can_dismiss_windows);
    }

    #[test]
    fn replay_clear_expiry_and_restart() {
        let mut s = Store::default();
        let first = s.add(raw(1, "mail", true)).unwrap();
        assert!(s.add(raw(1, "mail", false)).is_none());
        let mut distinct = raw(2, "mail", false);
        distinct.title.clone_from(&first.title);
        s.add(distinct).unwrap();
        // Windows expiry never deletes local history. Even reused ids are independent.
        let mut reused = raw(1, "mail", false);
        reused.arrived_ms += 100;
        s.add(reused).unwrap();
        assert_eq!(s.items().len(), 3);
        assert!(s.remove(first.id));
        assert_eq!(s.items().len(), 2);
        s.clear();
        assert!(s.items().is_empty() && s.icons.is_empty());
        assert!(s.add(raw(1, "mail", false)).is_none());
        let mut restarted = Store::default();
        assert!(restarted.items().is_empty());
        assert!(restarted.add(raw(1, "mail", false)).is_some());
    }

    #[test]
    fn focus_changes_and_unknown_senders() {
        assert!(matches_foreground("Mail", Some("mail")));
        assert!(!matches_foreground("Mail", Some("Editor")));
        assert!(!matches_foreground("Mail", None));
        assert!(!matches_foreground("", Some("")));
    }

    #[test]
    fn newest_first_capped_and_icons_shared_by_app() {
        let mut s = Store::default();
        let first = s.add(raw(1, "Discord", true)).unwrap();
        let second = s.add(raw(2, "Discord", false)).unwrap();
        assert!(first.icon.is_some());
        assert_eq!(first.icon, second.icon, "the app's icon is reused");
        assert_eq!(s.items()[0].id, 2);
        for id in 3..(MAX_ITEMS as u32 + 10) {
            s.add(raw(id, "x", false));
        }
        assert_eq!(s.items().len(), MAX_ITEMS);
        assert!(s.remove(MAX_ITEMS as u32 + 9));
        assert!(!s.remove(1), "the oldest left already");
    }

    #[test]
    fn only_web_and_mail_links_open() {
        assert!(is_openable("https://discord.com/channels/1"));
        assert!(is_openable("HTTP://example.com"));
        assert!(is_openable("mailto:a@b.c"));
        assert!(!is_openable("file:///C:/Windows/System32/calc.exe"));
        assert!(!is_openable("javascript:alert(1)"));
        assert!(!is_openable("https://"));
        assert!(!is_openable("こんにちは世界"));
    }

    #[test]
    fn quiet_apps_match_only_configured_non_empty_app_ids() {
        let quiet = vec![crate::settings::SavedEntry {
            name: "Discord".into(),
            value: "com.squirrel.Discord.Discord".into(),
        }];
        assert!(is_quiet_app(&quiet, "com.squirrel.Discord.Discord"));
        assert!(!is_quiet_app(&quiet, "Microsoft.Windows.Explorer"));
        assert!(!is_quiet_app(&quiet, ""));
    }
}
