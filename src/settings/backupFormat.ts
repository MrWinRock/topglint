import { metrics } from "../ipc/performance";
import { DEFAULT_SETTINGS, type Settings } from "../ipc/settings";
import { TABS } from "../island/tabs";

export const MAX_BACKUP_SIZE = 64 * 1024;
type Validator = (value: unknown) => boolean;
type Section = Exclude<keyof Settings, "version">;
type Rules = { [K in Section]?: Partial<Record<keyof Settings[K], Validator>> };

const flag: Validator = value => typeof value === "boolean";
const range = (low: number, high: number): Validator =>
  value => typeof value === "number" && Number.isInteger(value) && value >= low && value <= high;
const oneOf = (...choices: unknown[]): Validator => value => choices.includes(value);
const tabs = (allowHome: boolean): Validator => value => Array.isArray(value) && new Set(value).size === value.length
  && value.every(id => TABS.some(tab => tab.id === id && (allowHome || tab.hideable)));

// Only fields listed here may cross devices. No free text, machine identifiers,
// data collection permissions, integrations, saved paths or keyboard bindings.
const rules: Rules = {
  general: {
    followActiveWindow: flag, hideInFullscreen: flag, openOnHover: flag, passThrough: flag,
    displayMode: oneOf("minimal", "compact", "expanded"),
    powerSaver: oneOf("auto", "on", "off"), batteryWarning: range(0, 100),
    motion: oneOf("system", "reduced", "full"),
    theme: oneOf("midnight", "ocean", "forest", "ember", "graphite", "glass"),
    accent: value => typeof value === "string" && (value === "" || /^#[0-9a-f]{6}$/i.test(value)),
    opacity: range(0, 100), mediaFps: oneOf(30, 60, 120),
  },
  tabs: { order: tabs(true), hidden: tabs(false) },
  performance: { pin: oneOf(null, ...metrics) },
  calendar: { remindMinutes: range(1, 60), weekStart: oneOf("monday", "sunday"), showWeekNumbers: flag },
  agents: { usageAlert: flag, sound: flag },
  media: { lyricsOffsetMs: range(-5000, 5000) },
  notifications: { peek: flag, suppressForeground: flag },
  peeks: { power: flag, audioDevice: flag, bluetooth: flag, capsLock: flag, volume: flag },
  weather: { unit: oneOf("celsius", "fahrenheit"), showInIdle: flag },
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function exportBackup(settings: Settings): string {
  const data: Record<string, unknown> = { version: DEFAULT_SETTINGS.version };
  for (const [name, fields] of Object.entries(rules)) {
    const section = settings[name as Section] as unknown as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [field, validate] of Object.entries(fields)) {
      let value = section[field];
      if (name === "tabs" && Array.isArray(value)) {
        value = [...new Set(value.filter(id => TABS.some(tab => (field === "order" || tab.hideable) && tab.id === id)))];
      }
      if (validate(value)) output[field] = value;
    }
    if (Object.keys(output).length) data[name] = output;
  }
  return JSON.stringify(data, null, 2);
}

export interface Change { field: string; before: unknown; after: unknown }

export function previewBackup(text: string, current: Settings) {
  if (text.length > MAX_BACKUP_SIZE) throw new Error("File too large");
  const data: unknown = JSON.parse(text);
  // Older partial exports may omit sections. Never fill absent fields with defaults.
  if (!record(data) || (data.version !== 0 && data.version !== DEFAULT_SETTINGS.version)) {
    throw new Error("Unsupported version");
  }
  const next = structuredClone(current);
  const changes: Change[] = [];
  let count = 0;
  for (const [name, section] of Object.entries(data)) {
    if (name === "version") continue;
    if (!record(section) || !Object.hasOwn(rules, name)) throw new Error("Unknown section");
    const validators = rules[name as Section] as Record<string, Validator>;
    const target = next[name as Section] as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(section)) {
      if (!Object.hasOwn(validators, key) || !validators[key](value)) throw new Error("Invalid preference");
      count++;
      if (JSON.stringify(target[key]) !== JSON.stringify(value)) {
        changes.push({ field: `${name} · ${key.replace(/[A-Z]/g, letter => " " + letter.toLowerCase())}`, before: target[key], after: value });
        target[key] = value;
      }
    }
  }
  if (!count) throw new Error("Empty backup");
  return { next, changes, base: current };
}
