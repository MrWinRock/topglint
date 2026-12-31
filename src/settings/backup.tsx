import { useRef, useState } from "react";
import { exportBackup, MAX_BACKUP_SIZE, previewBackup } from "./backupFormat";
import { updateSettings, useSettings } from "./store";

function describe(value: unknown) {
  if (Array.isArray(value)) return value.join(", ") || "Default";
  if (typeof value === "boolean") return value ? "On" : "Off";
  return value === null || value === "" ? "None" : String(value);
}

export function SettingsBackup() {
  const current = useSettings();
  const picker = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ReturnType<typeof previewBackup>>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  function download() {
    const blob = new Blob([exportBackup(current)], { type: "application/json" });
    const link = document.createElement("a");
    link.download = "topglint-preferences.json";
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  async function read(file: File) {
    setBusy(true);
    setPreview(undefined);
    setStatus("");
    try {
      if (file.size > MAX_BACKUP_SIZE) throw new Error("File too large");
      const result = previewBackup(await file.text(), current);
      if (result.changes.length) setPreview(result);
      else setStatus("These preferences already match.");
    } catch {
      setStatus("Choose a valid Topglint preferences backup up to 64 KB. Nothing changed.");
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!preview) return;
    setBusy(true);
    try {
      await updateSettings(latest => {
        if (latest !== preview.base) throw new Error("Stale preview");
        return preview.next;
      }, false);
      setStatus("Preferences restored.");
      setPreview(undefined);
    } catch {
      setPreview(undefined);
      setStatus("Restore failed. Your previous settings were kept. Open the backup again to retry.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="about-card" aria-label="Preferences backup">
    <div className="row-title">Preferences backup</div>
    <p className="about-text">Save appearance, tab order, reminders and display preferences. Private content, location, accounts, permissions, shortcuts and device settings stay on this PC.</p>
    <div className="about-links">
      <button type="button" className="tg-btn" disabled={busy} onClick={download}>Export JSON</button>
      <button type="button" className="tg-btn" disabled={busy} onClick={() => picker.current?.click()}>Choose backup</button>
      <input ref={picker} hidden type="file" accept=".json,application/json" onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void read(file);
      }} />
    </div>
    {preview && !busy && (current !== preview.base ? <p role="status">Settings changed. Choose the backup again to refresh the preview.</p> : <>
      <p className="about-text">Review changes before restoring</p>
      <ul className="about-text" style={{ maxHeight: 200, overflow: "auto" }}>
        {preview.changes.map(change => <li key={change.field}>
          <strong>{change.field}</strong> {describe(change.before)} → {describe(change.after)}
        </li>)}
      </ul>
      <div className="about-links">
        <button type="button" className="tg-btn tg-btn--primary" onClick={restore}>Restore preferences</button>
        <button type="button" className="tg-btn" onClick={() => setPreview(undefined)}>Cancel</button>
      </div>
    </>)}
    {status && <p className="about-text" role="status">{status}</p>}
  </section>;
}
