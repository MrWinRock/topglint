import type { DeviceBattery } from "../../ipc/devices";

export const LOW_BATTERY_THRESHOLD = 15;
export const WARN_BATTERY_THRESHOLD = 30;
/** Rows shown in the 2-column grid before scrolling behind a fade. */
export const VISIBLE_ROWS = 3;
const CARD_HEIGHT = 68;
const ROW_GAP = 8;
/** Header bar + top/bottom padding. */
const CHROME_HEIGHT = 50;

export function devicesContentSize(count: number): [width: number, height: number] {
  if (count === 0) return [460, 146];
  const rows = Math.min(Math.ceil(count / 2), VISIBLE_ROWS);
  return [460, CHROME_HEIGHT + rows * CARD_HEIGHT + (rows - 1) * ROW_GAP];
}

export type BatteryTone = "good" | "warn" | "low" | "wired";

export function batteryTone(device: Pick<DeviceBattery, "percent" | "charging" | "wired">, threshold = LOW_BATTERY_THRESHOLD): BatteryTone {
  if (device.charging) return "good";
  if (device.percent === null) return "wired";
  if (threshold > 0 && device.percent <= threshold) return "low";
  if (device.percent <= WARN_BATTERY_THRESHOLD) return "warn";
  return "good";
}

export function lowBatteryCount(devices: readonly DeviceBattery[], threshold = LOW_BATTERY_THRESHOLD): number {
  let count = 0;
  for (const d of devices) {
    if (threshold > 0 && d.connected && !d.charging && !d.wired && d.percent !== null && d.percent <= threshold) {
      count++;
    }
  }
  return count;
}

export function batteryStatus(device: DeviceBattery, now: number): string {
  const age = device.sampledAt == null ? null : Math.max(0, Math.floor(now / 1000) - device.sampledAt);
  const when = age === null ? "" : age < 60 ? age + "s ago" : Math.floor(age / 60) + "m ago";
  if (!device.connected) return ["Disconnected", when].filter(Boolean).join(" · ");
  if (device.percent === null) return when ? "Last read " + when : "No battery data";
  return when;
}
