import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { formatSize } from "../shelf/format";
import { useT } from "../../i18n";
import type { Size } from "../../island/geometry";
import "./progress.css";

export interface ProgressItem {
  id: string;
  label: string;
  state: "running" | "succeeded" | "failed" | "canceled" | "interrupted";
  bytes?: number | null;
  totalBytes?: number | null;
  percent: number | null;
  detail: string | null;
  result: string | null;
  updated: number;
  expires: number;
}

const COMPLETE_PILL_MS = 8000;
export const PROGRESS_SIZE: Size = [310, 36, 18];

// Transfer producers must send a heartbeat at least every two minutes.
const STALE_MS = 120_000;
export function progressAt(items: ProgressItem[], now: number) {
  const visible: ProgressItem[] = [];
  let next = Infinity;
  for (const item of items) {
    if (item.expires <= now) continue;
    next = Math.min(next, item.expires);
    if (item.state === "running" && item.bytes != null) {
      const deadline = item.updated + STALE_MS;
      if (deadline <= now) {
        visible.push({ ...item, state: "interrupted", updated: deadline });
        continue;
      }
      next = Math.min(next, deadline);
    }
    visible.push(item);
  }
  const running = visible.find((item) => item.state === "running");
  const recent = visible.find((item) => item.state !== "running" && item.updated + COMPLETE_PILL_MS > now);
  if (recent) next = Math.min(next, recent.updated + COMPLETE_PILL_MS);
  return { items: visible, lead: running ?? recent ?? null, next };
}

export function useProgress() {
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let live = true;
    let heard = false;
    let stop: (() => void) | undefined;
    listen<ProgressItem[]>("progress://changed", ({ payload }) => {
      if (!live) return;
      heard = true;
      setNow(Date.now());
      setItems(payload);
    }).then((unlisten) => {
      if (!live) { unlisten(); return; }
      stop = unlisten;
      return invoke<ProgressItem[]>("progress_items").then((initial) => { if (live && !heard) setItems(initial); });
    }).catch(() => {});
    return () => { live = false; stop?.(); };
  }, []);
  const { next, ...progress } = progressAt(items, now);
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()));
    const wake = () => setNow(Date.now());
    window.addEventListener("focus", wake);
    return () => { clearTimeout(timer); window.removeEventListener("focus", wake); };
  }, [next, now]);
  return progress;
}

export function ProgressIcon({ size = 17 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 4 3 3-3 3m6 0h4" /></svg>;
}

function ProgressLabel({ item }: { item: ProgressItem }) {
  const t = useT().progress;
  const label = item.state === "interrupted" ? "Interrupted" : item.state === "canceled" ? "Canceled"
    : item.state === "succeeded" && item.bytes != null ? "Completed" : t[item.state];
  return <span className="progress-label" data-state={item.state}>{item.state === "running" && item.percent !== null ? `${item.percent}%` : label}</span>;
}

function ProgressBar({ item }: { item: ProgressItem }) {
  return (
    <progress className="progress-meter" aria-label={item.label} max={100} value={item.percent ?? undefined} />
  );
}

export function ProgressPill({ item, onOpen }: { item: ProgressItem; onOpen(): void }) {
  return <button className="progress-pill" onClick={(event) => { event.stopPropagation(); onOpen(); }}>
    <ProgressIcon size={16} />
    <span className="progress-title" title={item.label}>{item.label}</span>
    {item.state === "running" && <ProgressBar item={item} />}
    <ProgressLabel item={item} />
  </button>;
}

export function ProgressPanel({ items }: { items: ProgressItem[] }) {
  const t = useT().progress;
  const [failed, setFailed] = useState<string | null>(null);
  if (items.length === 0) return <div className="progress-empty">{t.empty}</div>;
  return <ul className="progress-list">
    {[...items].sort((a, b) => Number(b.state === "running") - Number(a.state === "running")).map((item) => (
      <li key={item.id} className="progress-row">
        <ProgressIcon />
        <div className="progress-info">
          <strong title={item.label}>{item.label}</strong>
          {(item.bytes != null || item.detail) && <span title={item.detail ?? undefined}>
            {item.bytes != null && formatSize(item.bytes)}
            {item.totalBytes != null && ` / ${formatSize(item.totalBytes)}`}
            {item.bytes != null && item.detail && " · "}{item.detail}
          </span>}
          {item.state === "running" && <ProgressBar item={item} />}
          {failed === item.id && <span className="progress-error" role="alert">{t.openFailed}</span>}
        </div>
        <ProgressLabel item={item} />
        {item.result && <button className="progress-result" onClick={(event) => {
          event.stopPropagation();
          setFailed(null);
          invoke("progress_open", { id: item.id }).catch(() => setFailed(item.id));
        }}>{t.open}</button>}
      </li>
    ))}
  </ul>;
}
