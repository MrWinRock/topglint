export const defaults = { work: 25, short: 5, long: 15 };
export type Durations = typeof defaults;
export type Interval = keyof Durations;
export const labels = { work: "Work", short: "Short break", long: "Long break" };
export type Session = { interval: Interval; cycle: number; durations: Durations };

const key = "topglint.timer.pomodoro";
let fallback = defaults;

export function durations(): Durations {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Object.keys(defaults).every(k => Number.isInteger(value?.[k]) && value[k] >= 1 && value[k] <= 120)) return value;
  } catch { /* In-memory preferences still work without storage. */ }
  return fallback;
}

export function saveDurations(value: Durations) {
  fallback = value;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session only. */ }
}

export function nextInterval(session: Session): Session {
  const { cycle, interval } = session;
  if (interval === "work") return { ...session, interval: cycle === 4 ? "long" : "short" };
  return { ...session, cycle: cycle % 4 + 1, interval: "work" };
}
