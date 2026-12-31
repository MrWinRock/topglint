//! Local, display-only progress reported by scripts through the user's existing named pipe.

use std::io::{Read, Write};
use std::path::Path;
use std::sync::{LazyLock, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tauri_plugin_opener::OpenerExt;

pub const ARG: &str = "--progress";
const CHANGED: &str = "progress://changed";
const MAX_REPORTS: usize = 24;
const RUNNING_MS: u64 = 2 * 60 * 60 * 1000;
const TRANSFER_STALE_MS: u64 = 120_000;
const COMPLETE_MS: u64 = 15 * 60 * 1000;

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum State {
    Running,
    Succeeded,
    Failed,
    #[serde(alias = "cancelled")]
    Canceled,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    id: String,
    label: String,
    state: State,
    percent: Option<u8>,
    bytes: Option<u64>,
    total_bytes: Option<u64>,
    detail: Option<String>,
    result: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    #[serde(flatten)]
    report: Report,
    updated: u64,
    expires: u64,
}

#[derive(Deserialize, Serialize)]
pub struct Envelope {
    progress: Report,
}

static ACTIVITIES: LazyLock<Mutex<Vec<Activity>>> = LazyLock::new(Mutex::default);

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |duration| duration.as_millis() as u64)
}

fn result_path(target: &str) -> bool {
    let path = Path::new(target);
    path.is_absolute()
        && (path.is_dir()
            || (path.is_file()
                && path
                    .extension()
                    .and_then(|ext| ext.to_str())
                    .is_some_and(|ext| {
                        ["log", "txt", "md", "json", "xml"]
                            .iter()
                            .any(|known| ext.eq_ignore_ascii_case(known))
                    })))
}

fn result_url(target: &str) -> bool {
    tauri::Url::parse(target)
        .is_ok_and(|url| matches!(url.scheme(), "https" | "http") && url.host_str().is_some())
}

impl Report {
    fn validated(mut self) -> Option<Self> {
        if self.id.is_empty()
            || self.id.len() > 100
            || !self
                .id
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"-._".contains(&byte))
        {
            return None;
        }
        self.label = crate::clipboard::one_line(&self.label, 100);
        if self.label.is_empty() {
            return None;
        }
        self.percent = match (self.bytes, self.total_bytes) {
            (Some(done), Some(total)) if done > total => return None,
            (Some(done), Some(total)) if total > 0 => {
                Some((u128::from(done) * 100 / u128::from(total)) as u8)
            }
            (None, Some(_)) => return None,
            (Some(_), _) => None,
            (None, None) => self.percent.map(|level| level.min(100)),
        };
        self.detail = self
            .detail
            .map(|text| crate::clipboard::one_line(&text, 300));
        self.result = self
            .result
            .filter(|target| target.len() <= 4096 && (result_url(target) || result_path(target)));
        Some(self)
    }
}

impl Envelope {
    /// Consumed only on the existing per-user pipe. A report can display an update or an inert result link.
    pub fn publish(self, app: &AppHandle) -> bool {
        let Some(report) = self.progress.validated() else {
            return false;
        };
        let updated = now_ms();
        let mut items = ACTIVITIES.lock().unwrap_or_else(|error| error.into_inner());
        update(&mut items, report, updated);
        let _ = app.emit(CHANGED, items.as_slice());
        true
    }
}

fn update(items: &mut Vec<Activity>, report: Report, updated: u64) {
    let expires = updated
        + match (report.state, report.bytes) {
            (State::Running, Some(_)) => TRANSFER_STALE_MS + COMPLETE_MS,
            (State::Running, None) => RUNNING_MS,
            _ => COMPLETE_MS,
        };
    items.retain(|item| item.expires > updated && item.report.id != report.id);
    items.insert(
        0,
        Activity {
            report,
            updated,
            expires,
        },
    );
    items.truncate(MAX_REPORTS);
}

#[tauri::command]
pub fn progress_items() -> Vec<Activity> {
    let now = now_ms();
    ACTIVITIES
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .iter()
        .filter(|item| item.expires > now)
        .cloned()
        .collect()
}

#[tauri::command]
pub fn progress_open(app: AppHandle, id: &str) -> Result<(), String> {
    let target = progress_items()
        .into_iter()
        .find(|item| item.report.id == id)
        .and_then(|item| item.report.result)
        .ok_or("this activity has no result")?;
    let opener = app.opener();
    if result_url(&target) {
        opener.open_url(target, None::<&str>)
    } else if result_path(&target) {
        opener.open_path(target, None::<&str>)
    } else {
        return Err("this result is no longer available".into());
    }
    .map_err(|error| error.to_string())
}

pub fn run_cli() -> bool {
    let mut input = Vec::new();
    if std::io::stdin()
        .take(16 * 1024)
        .read_to_end(&mut input)
        .is_err()
    {
        return false;
    }
    let Ok(report) = serde_json::from_slice::<Report>(&input) else {
        return false;
    };
    let Some(progress) = report.validated() else {
        return false;
    };
    let Ok(line) = serde_json::to_string(&Envelope { progress }) else {
        return false;
    };
    let accepted = crate::platform::send_agent_message(&line, true).as_deref() == Some("ok");
    if !accepted {
        let _ = writeln!(
            std::io::stderr(),
            "Topglint did not accept the progress update."
        );
    }
    accepted
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn transfers_are_independent_and_expire_after_interrupt_or_cancel() {
        let transfer = |id: &str, state: &str, total: Option<u64>| {
            serde_json::from_value::<Report>(json!({
                "id": id, "label": "Copy", "bytes": 75, "totalBytes": total, "state": state
            }))
            .unwrap()
            .validated()
        };
        let mut items = vec![];
        update(&mut items, transfer("a", "running", Some(100)).unwrap(), 0);
        update(&mut items, transfer("b", "running", None).unwrap(), 0);
        assert_eq!(items[0].report.percent, None);
        assert_eq!(items[1].report.percent, Some(75));
        assert!(transfer("bad", "running", Some(10)).is_none());
        update(&mut items, transfer("a", "canceled", Some(100)).unwrap(), 1);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].report.state, State::Canceled);
        update(
            &mut items,
            transfer("c", "failed", None).unwrap(),
            COMPLETE_MS + 1,
        );
        assert_eq!(items[1].report.id, "b");
        update(
            &mut items,
            transfer("c", "succeeded", None).unwrap(),
            TRANSFER_STALE_MS + COMPLETE_MS,
        );
        assert_eq!(items.len(), 1);
    }

    #[test]
    fn validates_percent_and_only_accepts_inert_result_targets() {
        let data = json!({
            "id": "build-1", "label": "Build", "state": "running", "percent": 115,
            "result": "https://example.test/build/1",
        });
        let input =
            |value: serde_json::Value| serde_json::from_value::<Report>(value).unwrap().validated();
        let report = input(data.clone()).unwrap();
        assert_eq!(report.percent, Some(100));
        assert!(report.result.is_some());
        let mut invalid = data;
        invalid["result"] = json!("file:///C:/Windows/System32/cmd.exe");
        assert!(input(invalid.clone()).unwrap().result.is_none());
        invalid["id"] = json!("bad id");
        assert!(input(invalid).is_none());
    }
}
