import { afterEach, expect, it, vi } from "vitest";
import type { NotificationItem } from "../ipc/notifications";
import { onNotifications } from "../ipc/notifications";
import { startNotifications, useNotifications } from "../modules/notifications/store";
import { createMonitor } from "../modules/performance/store";
import { ring } from "../modules/timer/chime";
import { startTimer, stopTimer } from "../modules/timer/store";

vi.mock("react", () => ({
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));
vi.mock("../modules/timer/chime", () => ({ ring: vi.fn(() => () => {}) }));
vi.mock("../ipc/notifications", () => ({
  onNotifications: vi.fn(async () => () => {}),
  getNotifications: vi.fn(async () => []),
}));

afterEach(() => {
  stopTimer();
  vi.useRealTimers();
});

it("keeps timers and notification delivery working across eight hours without panel sampling", async () => {
  vi.useFakeTimers();
  const duration = 8 * 60 * 60 * 1000;
  const collect = vi.fn(async () => ({
    cpu: 5, memoryUsed: 1, memoryTotal: 2, gpu: null, adapter: null,
    received: null, sent: null, processes: [],
  }));
  const monitor = createMonitor(collect);
  const close = monitor.watch("cpu", true);
  await vi.advanceTimersByTimeAsync(0);
  close();
  startNotifications();
  startTimer(duration, false);
  await vi.advanceTimersByTimeAsync(duration);
  expect(collect).toHaveBeenCalledTimes(1);
  expect(ring).toHaveBeenCalledTimes(1);

  const item: NotificationItem = {
    id: 1, appId: "mail", app: "Mail", title: "New", body: "", arrivedAt: Date.now(), icon: null,
  };
  vi.mocked(onNotifications).mock.calls[0][0]([item]);
  startNotifications();
  expect(onNotifications).toHaveBeenCalledTimes(1);
  expect(useNotifications()).toEqual([item]);
  const closeAgain = monitor.watch("memory", true);
  await vi.advanceTimersByTimeAsync(0);
  expect(collect).toHaveBeenCalledTimes(2);
  expect(monitor.get().history).toHaveLength(1);
  closeAgain();
});
