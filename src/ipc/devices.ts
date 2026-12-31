import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type DeviceKind =
  | "laptop"
  | "mouse"
  | "keyboard"
  | "gamepad"
  | "earbuds"
  | "headphones"
  | "speaker"
  | "other";

export type DeviceTransport = "bluetooth" | "wireless" | "usb" | "system";

/** Mirrors `DeviceBattery` in `src-tauri/src/devices.rs`. */
export interface DeviceBattery {
  connected: boolean;
  lastCharge: number | null;
  sampledAt: number | null;
  id: string;
  name: string;
  kind: DeviceKind;
  transport: DeviceTransport;
  percent: number | null;
  approximate: boolean;
  charging: boolean;
  wired: boolean;
  status: string | null;
}

export const getDevices = () => invoke<DeviceBattery[]>("devices_list");
export const refreshDevices = () => invoke<DeviceBattery[]>("devices_refresh");

export function onDevices(callback: (devices: DeviceBattery[]) => void): Promise<UnlistenFn> {
  return listen<DeviceBattery[]>("devices://changed", (event) => callback(event.payload));
}

export interface PrivacyActivity {
  microphone: boolean | null;
  camera: boolean | null;
}
export const getPrivacyActivity = () => invoke<PrivacyActivity>("privacy_activity");
