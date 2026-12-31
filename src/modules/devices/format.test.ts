import { describe, expect, it } from "vitest";
import type { DeviceBattery } from "../../ipc/devices";
import { describeActivity } from "./PrivacyIndicators";
import { batteryStatus, batteryTone, devicesContentSize, lowBatteryCount } from "./format";

function device(overrides: Partial<DeviceBattery> = {}): DeviceBattery {
  return {
    connected: true, lastCharge: null, sampledAt: null,
    id: "dev:1",
    name: "PRO X 2",
    kind: "mouse",
    transport: "wireless",
    percent: 80,
    approximate: false,
    charging: false,
    wired: false,
    status: null,
    ...overrides,
  };
}

describe("devicesContentSize", () => {
  it("sizes empty state and grows by 2-column rows up to 3 rows", () => {
    expect(devicesContentSize(0)).toEqual([460, 146]);
    expect(devicesContentSize(1)).toEqual(devicesContentSize(2));
    expect(devicesContentSize(3)).toEqual(devicesContentSize(4));
    expect(devicesContentSize(4)[1]).toBeGreaterThan(devicesContentSize(2)[1]);
    expect(devicesContentSize(8)).toEqual(devicesContentSize(6));
  });

  it("fits comfortably under the tab bar inside the island height cap", () => {
    expect(devicesContentSize(10)[1] + 32).toBeLessThanOrEqual(376);
  });
});

describe("batteryTone", () => {
  it("classifies charging, wired, good, warn, and low levels", () => {
    expect(batteryTone(device({ percent: 10, charging: true }))).toBe("good");
    expect(batteryTone(device({ percent: null, wired: true }))).toBe("wired");
    expect(batteryTone(device({ percent: 15 }))).toBe("low");
    expect(batteryTone(device({ percent: 25 }))).toBe("warn");
    expect(batteryTone(device({ percent: 85 }))).toBe("good");
  });
});

describe("lowBatteryCount", () => {
  it("counts only discharging devices at or below 15%", () => {
    const items = [
      device({ id: "1", percent: 12 }),
      device({ id: "2", percent: 10, charging: true }),
      device({ id: "3", percent: 15 }),
      device({ id: "4", percent: 16 }),
      device({ id: "5", percent: null, wired: true }),
    ];
    expect(lowBatteryCount(items)).toBe(2);
  });
});


it("distinguishes absent readings, offline devices and low battery alerts", () => {
  const missing = device({ percent: null });
  expect(batteryStatus(missing, 1000)).toBe("No battery data");
  expect(batteryStatus({ ...missing, connected: false, sampledAt: 10 }, 15000)).toBe("Disconnected · 5s ago");
  expect(lowBatteryCount([device({ percent: 25 })], 25)).toBe(1);
  expect(lowBatteryCount([device({ percent: 0 })], 0)).toBe(0);
});

it("describes simultaneous capture, revocation and release independently of mute", () => {
  expect(describeActivity({ microphone: true, camera: true })).toBe("Microphone in use · Camera in use");
  expect(describeActivity({ microphone: null, camera: false })).toBe("Microphone unavailable · Camera idle");
  expect(describeActivity({ microphone: false, camera: false })).not.toContain("in use");
});
