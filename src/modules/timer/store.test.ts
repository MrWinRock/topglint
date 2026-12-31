import { afterEach, expect, it, vi } from "vitest";
import { pauseTimer, resumeTimer, skipTimer, startPomodoro, stopTimer, useTimer } from "./store";
import { timerRequests } from "./duration";
import { defaults, saveDurations } from "./pomodoro";
import { ring } from "./chime";

vi.mock("react", () => ({ useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read() }));
vi.mock("./chime", () => ({ ring: vi.fn(() => () => {}) }));
afterEach(() => { stopTimer(); saveDurations(defaults); vi.useRealTimers(); vi.clearAllMocks(); });

it("uses configured durations, pauses, skips and takes a long break every fourth round", () => {
  vi.useFakeTimers();
  saveDurations({ work: 20, short: 3, long: 10 });
  expect(timerRequests("pomodoro")[0].ms).toBe(1200000);
  startPomodoro();
  pauseTimer();
  vi.advanceTimersByTime(1800000);
  expect(ring).not.toHaveBeenCalled();
  resumeTimer();
  for (let cycle = 1; cycle <= 4; cycle++) {
    expect(useTimer()).toMatchObject({ total: 1200000, session: { cycle, interval: "work" } });
    skipTimer();
    expect(useTimer()?.total).toBe(cycle === 4 ? 600000 : 180000);
    skipTimer();
  }
  expect(useTimer()?.session?.cycle).toBe(1);
  stopTimer();
  expect(vi.getTimerCount()).toBe(0);
});

it("rings once when waking after the deadline, then waits for acknowledgement", () => {
  vi.useFakeTimers();
  startPomodoro();
  vi.setSystemTime(Date.now() + 3600000);
  vi.advanceTimersByTime(1000);
  expect(ring).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(60000);
  expect(useTimer()?.phase).toBe("ringing");
  skipTimer();
  expect(useTimer()?.session?.interval).toBe("short");
});
