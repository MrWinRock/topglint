import { invoke } from "@tauri-apps/api/core";
import { useSyncExternalStore } from "react";

export interface Focus {
  until: number;
  battery: boolean;
  agents: boolean;
  meetings: boolean;
}

let current: Focus = { until: 0, battery: false, agents: false, meetings: false };
const listeners = new Set<() => void>();
function publish(next: Focus) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function restoreFocus() {
  const initial = current;
  invoke<Focus>("focus_status").then((next) => {
    if (initial === current) publish(next);
  }).catch(() => {});
}

export async function setFocus(minutes: number, { battery, agents, meetings }: Focus) {
  publish(await invoke<Focus>("focus_set", { minutes, battery, agents, meetings }));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useFocus() {
  return useSyncExternalStore(subscribe, () => current);
}

export function focusBlocksPeek(id: string, focus = current, now = Date.now()) {
  // Rust has already checked battery exceptions and Windows quiet mode.
  if (id.startsWith("system:") || focus.until <= now) return false;
  if (id === "agents") return !focus.agents;
  if (id === "calendar") return !focus.meetings;
  return true;
}

export function remaining(until: number, now: number) {
  const seconds = Math.ceil(Math.max(0, until - now) / 1000);
  return seconds ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "";
}
