export const MAX_BYTES = 8192;
export const MAX_MODULES = 12;
export type Source = "clock" | "github" | "npm";

export interface Manifest {
  version: 1;
  id: string;
  name: string;
  permissions: string[];
  expanded: { source: Source; target: string };
}

export const providers = {
  clock: { label: "World clock", permission: "time.read", access: "Read the current time on this device" },
  github: { label: "GitHub release", permission: "github.release", access: "Check a public release at api.github.com" },
  npm: { label: "npm version", permission: "npm.version", access: "Check a public package at registry.npmjs.org" },
} as const;

function invalid(): never {
  throw new Error("Invalid module. Check the version, fields, target and permissions.");
}

function fields(input: unknown, keys: string[]): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).length !== keys.length || !keys.every(key => Object.hasOwn(input, key))) invalid();
  return input as Record<string, unknown>;
}

// Reconstruct the entire value. Never spread input into component props.
export function validate(input: unknown): Manifest {
  const { version, id, name, permissions, expanded } = fields(input, ["version","id","name","permissions","expanded"]);
  const { source, target } = fields(expanded, ["source","target"]);
  if (version !== 1 || typeof id !== "string" || !/^[a-z][a-z0-9.-]{0,47}$/.test(id) ||
      typeof name !== "string" || !name.trim() || name.length > 48 || /[\p{C}<>]/u.test(name) ||
      typeof target !== "string" || target.length > 140 ||
      (source !== "clock" && source !== "github" && source !== "npm")) invalid();
  if (!Array.isArray(permissions) || permissions.length !== 1 || permissions[0] !== providers[source].permission) invalid();
  if (source === "clock") {
    if (!/^[A-Za-z][A-Za-z_0-9+/-]*$/.test(target)) invalid();
    try { new Intl.DateTimeFormat("en", { timeZone: target }); } catch { invalid(); }
  }
  if (source === "github" && !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9._-]{0,99}$/i.test(target)) invalid();
  if (source === "npm" && !/^[a-z0-9][a-z0-9._-]*$/.test(target)) invalid();
  return { version, id, name: name.trim(), permissions: [providers[source].permission], expanded: { source, target } };
}

export function parseManifest(text: string) {
  if (new TextEncoder().encode(text).length > MAX_BYTES) invalid();
  try { return validate(JSON.parse(text)); } catch { invalid(); }
}

export function parseLibrary(raw: string | null): Manifest[] {
  if (raw === null) return [];
  if (raw.length > MAX_MODULES * MAX_BYTES) invalid();
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || data.length > MAX_MODULES) invalid();
  const items = data.map(validate);
  if (new Set(items.map(item => item.id)).size !== items.length) invalid();
  return items;
}

export function install(items: Manifest[], candidate: Manifest) {
  const module = validate(candidate);
  if (items.some(item => item.id === module.id)) throw new Error("This ID is already installed. Remove it before replacing it.");
  if (items.length >= MAX_MODULES) throw new Error("Remove a module first. Up to 12 can be installed.");
  return [...items, module];
}
