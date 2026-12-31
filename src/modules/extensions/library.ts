import { useSyncExternalStore } from "react";
import { parseLibrary, type Manifest } from "./manifest";

const KEY = "topglint.modules.v1";
const CHANGE = "topglint-modules-changed";
let previous: string | null | undefined;
let snapshot: Manifest[] = [];

function read() {
  const raw = localStorage.getItem(KEY);
  if (previous !== raw) {
    snapshot = parseLibrary(raw);
    previous = raw;
  }
  return snapshot;
}

function subscribe(refresh: () => void) {
  const changed = (event: StorageEvent) => {
    if (!event.key || event.key === KEY) refresh();
  };
  window.addEventListener("storage", changed);
  window.addEventListener(CHANGE, refresh);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener(CHANGE, refresh);
  };
}

export function useModules() {
  return useSyncExternalStore(subscribe, () => {
    try { return read(); } catch { return null; }
  });
}

export function saveModules(change: (current: Manifest[]) => Manifest[]) {
  const next = JSON.stringify(change(read()));
  parseLibrary(next);
  localStorage.setItem(KEY, next);
  window.dispatchEvent(new Event(CHANGE));
}

export function resetLibrary() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGE));
}
