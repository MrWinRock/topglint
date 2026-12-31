/**
 * The quick controls' state, read from the system on demand: when the
 * panel opens, then regularly while the Controls tab shows. Apps keep the
 * order they first appeared in, so the list does not reshuffle under the
 * pointer each time it is read.
 */
import { useEffect, useSyncExternalStore } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getBrightness, getControls, setOutput, setBrightness, type Brightness, type Controls } from "../../ipc/controls";

const POLL_MS = 1500;

let state: Controls | null = null;
let brightness: Brightness | null = null;
let brightnessRead = 0;
let displayGeneration = 0;
let brightnessWrite: Promise<void> = Promise.resolve();
/** Whether the output list is unfolded (the panel makes room for it). */
let outputsOpen = false;
const listeners = new Set<() => void>();

function publish() {
  for (const l of listeners) l();
}

/** `next`'s apps in `previous`'s order, newcomers after. */
export function keepOrder(previous: Controls["apps"], next: Controls["apps"]): Controls["apps"] {
  const rank = new Map(previous.map((a, i) => [a.key, i]));
  return [...next].sort((a, b) => (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity));
}

let readGeneration = 0;

export async function refreshControls(): Promise<Controls | null> {
  const ticket = ++readGeneration;
  const next = await getControls().catch(() => null);
  if (ticket !== readGeneration) return null;
  if (!next) return null;
  state = { ...next, apps: state ? keepOrder(state.apps, next.apps) : next.apps };
  if (!next.outputs.length) outputsOpen = false;
  publish();
  return state;
}

/** Windows can acknowledge the policy call before the new default is visible. */
export async function switchOutput(id: string, apply = setOutput, read = refreshControls) {
  try {
    await apply(id);
  } catch {
    await read();
    return false;
  }
  for (const delay of [0, 120, 300]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const snapshot = await read();
    const target = snapshot?.outputs.find(output => output.id === id);
    if (target?.default) return true;
    if (snapshot && !target) return false;
  }
  return false;
}

export function setOutputsOpen(open: boolean): void {
  outputsOpen = open;
  publish();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useControls(): Controls | null {
  return useSyncExternalStore(subscribe, () => state);
}

export function useOutputsOpen(): boolean {
  return useSyncExternalStore(subscribe, () => outputsOpen);
}

export function useBrightness(): number | null {
  return useSyncExternalStore(subscribe, () => brightness?.level ?? null);
}

function refreshBrightness(keepPrevious = false) {
  const ticket = ++brightnessRead;
  return getBrightness().then((value) => {
    if (brightnessRead !== ticket || (keepPrevious && value === null)) return;
    brightness = value;
    publish();
  }).catch(() => {});
}

export function applyBrightness(level: number): Promise<void> {
  const display = brightness?.display;
  const generation = displayGeneration;
  if (!display) return Promise.resolve();
  const write = brightnessWrite.catch(() => {}).then(async () => {
    if (generation !== displayGeneration) return;
    const applied = await setBrightness(display, level);
    if (generation !== displayGeneration) return;
    brightness = applied;
    publish();
    await refreshBrightness(true);
  });
  brightnessWrite = write;
  return write;
}

/** Reads once when `open` turns on, and keeps reading while `polling`. */
export function useControlsRefresh(open: boolean, polling: boolean): void {
  useEffect(() => {
    if (!open) setOutputsOpen(false);
    else if (!polling) void refreshControls();
  }, [open, polling]);
  useEffect(() => {
    if (!polling) return;
    void refreshControls();
    const timer = setInterval(refreshControls, POLL_MS);
    navigator.mediaDevices?.addEventListener("devicechange", refreshControls);
    let live = true;
    let unlisten: (() => void) | undefined;
    let moved: ReturnType<typeof setTimeout> | undefined;
    refreshBrightness();
    try {
      getCurrentWindow().onMoved(() => {
        if (!live) return;
        displayGeneration++;
        brightness = null;
        brightnessRead++;
        publish();
        clearTimeout(moved);
        moved = setTimeout(refreshBrightness, 200);
      }).then((stop) => { if (live) unlisten = stop; else stop(); }).catch(() => {});
    } catch {
      // Browser preview outside Tauri runtime.
    }
    return () => {
      live = false;
      unlisten?.();
      clearInterval(timer);
      navigator.mediaDevices?.removeEventListener("devicechange", refreshControls);
      clearTimeout(moved);
      brightness = null;
      brightnessRead++;
      displayGeneration++;
    };
  }, [polling]);
}
