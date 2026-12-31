/**
 * The running timer, shared by the launcher (which starts it) and the
 * island (which shows it). It rings at its end, then goes away by itself
 * if nobody answers an ordinary countdown. Pomodoro waits for confirmation.
 */
import { useSyncExternalStore } from "react";
import { durations, nextInterval } from "./pomodoro";
import { ring } from "./chime";
import { paused, resumed, ringing, started, type Timer } from "./state";

/** A ringing timer nobody answers leaves after this long. */
const RING_FOR_MS = 60_000;

let timer: Timer | null = null;
let alarm: ReturnType<typeof setTimeout> | null = null;
let silence: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(next: Timer | null) {
  if (alarm) clearTimeout(alarm);
  alarm = null;
  silence?.();
  silence = null;
  timer = next;
  if (next?.phase === "running") {
    // Check wall time after sleep even if the WebView suspended its timeout.
    const check = () => {
      if (timer !== next) return;
      const remaining = next.endsAt - Date.now();
      if (remaining <= 0) set(ringing(next));
      else alarm = setTimeout(check, next.session ? Math.min(remaining, 1000) : remaining);
    };
    check();
  } else if (next?.phase === "ringing") {
    silence = ring();
    alarm = setTimeout(() => {
      if (!next.session) set(null);
      else { silence?.(); silence = null; }
    }, RING_FOR_MS);
  }
  for (const l of listeners) l();
}

export function startPomodoro() {
  startTimer(durations().work * 60_000, true);
}

export function skipTimer() {
  if (!timer?.session) return;
  const next = nextInterval(timer.session);
  set(started(next.durations[next.interval] * 60_000, true, Date.now(), next));
}

export function startTimer(ms: number, pomodoro: boolean): void {
  set(started(ms, pomodoro, Date.now(),
    pomodoro ? { interval: "work", cycle: 1, durations: durations() } : undefined));
}

export function pauseTimer(): void {
  if (timer) set(paused(timer, Date.now()));
}

export function resumeTimer(): void {
  if (timer) set(resumed(timer, Date.now()));
}

/** The same duration, from the start. */
export function restartTimer(): void {
  if (timer) set(started(timer.total, timer.pomodoro, Date.now(), timer.session));
}

export function stopTimer(): void {
  set(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTimer(): Timer | null {
  return useSyncExternalStore(subscribe, () => timer);
}
