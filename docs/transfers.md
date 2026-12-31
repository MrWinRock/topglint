# Transfer reports

Applications and scripts can pipe a UTF-8 JSON report to the running Windows app through `topglint.exe --progress`. Downloads, uploads and file copies require a reporting integration. The island does not watch browsers or Explorer. The sender owns cancellation.

Try a local copy from the repository root with Python 3.8 or newer. Choose an unused destination.

```powershell
python scripts/copy-with-progress.py README.md README-copy.md --exe "$env:LOCALAPPDATA\Topglint\topglint.exe"
```

The example sends the source filename as the label. Press Ctrl+C during a large copy to report cancellation. A partial destination may remain. Existing files are never overwritten.

## Payload

```json
{"id":"transfer-1","label":"Archive","bytes":1048576,"totalBytes":4194304,"state":"running"}
```

- Send one complete snapshot per invocation. Use distinct IDs for concurrent tasks and reuse the same ID for all updates to one task. IDs accept up to 100 ASCII letters, digits, hyphens, dots and underscores.
- Include cumulative `bytes`, starting at zero. Omit `totalBytes` when unknown. Both counts are nonnegative integers. A known total must cover the transferred count. Without byte counts, scripts can still send `percent`.
- Send a heartbeat at least once per minute. After two minutes of silence a transfer reads **Interrupted**. Another report resumes it.
- Send `succeeded`, `failed` or `canceled` as the final state. Finished or interrupted rows disappear after 15 minutes. The latest 24 reports by distinct ID fit in memory. Exiting clears the session.
- Optional `detail` adds context. Optional `result` exposes an explicit open button for an HTTP(S) link, existing folder or supported text log. Keep secrets out of labels, details and URLs.
