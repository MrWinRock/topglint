//! Orca desktop writes Codex turn completions even when no hook ran.
use super::{
    AppHandle, Message, State, apply, codex_sessions_dir, now_ms, publish, read_tail, sessions,
};
use serde::Deserialize;
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read};
use std::path::Path;
use std::path::PathBuf;
use std::time::Duration;

#[derive(Deserialize)]
struct Metadata {
    originator: String,
    source: String, // Object-valued subagent sources are deliberately excluded.
    id: String,
    cwd: String,
}

#[derive(Deserialize)]
struct Record<T> {
    timestamp: String,
    r#type: String,
    payload: T,
}

#[derive(Deserialize)]
struct Event {
    r#type: String,
}

// Only deserialize metadata and event names. Never forward the agent's reply.
fn completion(path: &Path, since: u64) -> Option<(Message, u64)> {
    let file = std::fs::File::open(path).ok()?;
    let mut header = String::new();
    BufReader::new(file.take(512 * 1024))
        .read_line(&mut header)
        .ok()?;
    let meta: Record<Metadata> = serde_json::from_str(&header).ok()?;
    if meta.r#type != "session_meta"
        || meta.payload.originator != "orca_desktop"
        || meta.payload.source != "vscode"
        || meta.payload.id.is_empty()
    {
        return None;
    }
    let tail = read_tail(path, 512 * 1024)?;
    for line in tail
        .lines()
        .rev()
        .filter(|line| line.contains("task_") || line.contains("turn_aborted"))
    {
        let Ok(record) = serde_json::from_str::<Record<Event>>(line) else {
            continue;
        };
        if record.r#type != "event_msg" {
            continue;
        }
        match record.payload.r#type.as_str() {
            "task_started" | "turn_aborted" => return None,
            "task_complete" => {
                let timestamp = chrono::DateTime::parse_from_rfc3339(&record.timestamp).ok()?;
                let at = u64::try_from(timestamp.timestamp_millis()).ok()?;
                return (at >= since && at <= now_ms()).then(|| {
                    (
                        Message {
                            source: "orca".into(),
                            event: "Stop".into(),
                            session: meta.payload.id,
                            cwd: meta.payload.cwd,
                            ..Default::default()
                        },
                        at,
                    )
                });
            }
            _ => {}
        }
    }
    None
}

// Session files live under YYYY/MM/DD. Index existing days once so resumed
// chats are covered, then discover new files in today's folder.
#[derive(Default)]
struct Monitor {
    lengths: HashMap<PathBuf, u64>,
}

impl Monitor {
    fn discover(&mut self, dir: &Path, depth: usize) {
        let Ok(entries) = std::fs::read_dir(dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if depth > 0 && entry.file_type().is_ok_and(|t| t.is_dir()) {
                self.discover(&path, depth - 1);
            } else if depth == 0 && path.extension().is_some_and(|ext| ext == "jsonl") {
                self.lengths.entry(path).or_insert(0);
            }
        }
    }

    fn poll(&mut self, since: u64, mut report: impl FnMut(Message, u64)) {
        self.lengths.retain(|path, previous| {
            // Windows directory entries and change notifications can stay
            // stale until the writer closes its handle. Query the file itself.
            let len = match std::fs::metadata(path) {
                Ok(meta) => meta.len(),
                Err(e) => return e.kind() != std::io::ErrorKind::NotFound,
            };
            if len != *previous {
                *previous = len;
                if let Some((message, at)) = completion(path, since) {
                    report(message, at);
                }
            }
            true
        });
    }
}

fn report(app: &AppHandle, message: Message, at: u64) {
    if !crate::settings::get().agents.orca {
        return;
    }
    let mut list = sessions();
    // Preserve pending approvals and avoid repeating a Codex hook's Stop.
    if list.iter().any(|s| {
        s.id == message.session
            && (s.request.is_some()
                || s.updated >= at
                || (s.agent != "orca" && (s.agent != "codex" || s.state == State::Done)))
    }) {
        return;
    }
    if apply(&mut list, message, at) {
        drop(list);
        publish(app);
    }
}

pub(super) fn start(app: AppHandle) {
    let Some(root) = codex_sessions_dir(&app) else {
        return;
    };
    std::thread::spawn(move || {
        loop {
            if crate::settings::get().agents.orca && root.is_dir() {
                let since = now_ms();
                let mut monitor = Monitor::default();
                monitor.discover(&root, 3);
                while crate::settings::get().agents.orca {
                    monitor.discover(
                        &root.join(chrono::Local::now().format("%Y/%m/%d").to_string()),
                        0,
                    );
                    monitor.poll(since.max(now_ms().saturating_sub(10_000)), |message, at| {
                        report(&app, message, at)
                    });
                    std::thread::sleep(Duration::from_secs(1));
                }
            }
            std::thread::sleep(Duration::from_secs(2));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn detects_completion_while_writer_stays_open() {
        use std::io::Write;
        let dir = std::env::temp_dir().join(format!("orca-live-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("live.jsonl");
        let mut writer = std::fs::File::create(&path).unwrap();
        let mut monitor = Monitor::default();
        monitor.discover(&dir, 0);
        monitor.poll(0, |_, _| panic!());
        writer.write_all(br#"{"timestamp":"2026-01-01T00:00:00Z","type":"session_meta","payload":{"originator":"orca_desktop","source":"vscode","id":"a","cwd":"project"}}
{"timestamp":"2026-01-01T00:00:01Z","type":"event_msg","payload":{"type":"task_complete"}}
"#).unwrap();
        writer.flush().unwrap();
        let mut count = 0;
        monitor.poll(0, |_, _| count += 1);
        monitor.poll(0, |_, _| count += 1);
        drop(writer);
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();
        assert_eq!(count, 1);
    }

    #[test]
    fn reads_only_new_orca_completions() {
        let path = std::env::temp_dir().join(format!("orca-{}.jsonl", std::process::id()));
        let data = r#"{"timestamp":"2026-01-01T00:00:00Z","type":"session_meta","payload":{"originator":"orca_desktop","source":"vscode","id":"a","cwd":"project"}}
{"timestamp":"2026-01-01T00:00:01Z","type":"event_msg","payload":{"type":"task_complete","last_agent_message":"private"}}
"#;
        std::fs::write(&path, data).unwrap();
        let (msg, at) = completion(&path, 0).unwrap();
        assert_eq!(
            msg,
            Message {
                source: "orca".into(),
                event: "Stop".into(),
                session: "a".into(),
                cwd: "project".into(),
                ..Default::default()
            }
        );
        assert!(completion(&path, at + 1).is_none());
        for other in [
            data.replace("orca_desktop", "Codex Desktop"),
            data.replace("task_complete", "task_started"),
            data.replace("task_complete", "turn_aborted"),
            data.replace("\"vscode\"", "{\"subagent\":{}}"),
        ] {
            std::fs::write(&path, other).unwrap();
            assert!(completion(&path, 0).is_none());
        }
        std::fs::remove_file(path).unwrap();
    }
}
