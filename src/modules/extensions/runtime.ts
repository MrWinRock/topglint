import type { ReactNode } from "react";
import type { Size } from "../../island/geometry";
import { validate, type Manifest } from "./manifest";

export type Reading = { status: "idle" | "loading" | "ready" | "error"; text: string };
export interface ModuleContext {
  publish(value: Reading): void;
  onCheck(handler: () => void): () => void;
}

// Only trusted host code implements this contract. The JSON format cannot
// provide callbacks, URLs, component props or access to the Tauri bridge.
export interface IslandModule {
  id: string;
  views: { expanded: { size: Size; render(value: Reading): ReactNode } };
  subscribe(context: ModuleContext): () => void;
}

export const MODULE_SIZE: Size = [460, 268, 26];
export const IDLE: Reading = { status: "idle", text: "Check for the latest version" };

async function version(source: "github" | "npm", target: string, signal: AbortSignal) {
  const url = source === "github"
    ? "https://api.github.com/repos/" + target + "/releases/latest"
    : "https://registry.npmjs.org/" + target + "/latest";
  const response = await fetch(url, {
    signal, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", cache: "no-store",
  });
  if (!response.ok || !response.body) throw new Error("Unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 256 * 1024) {
      await reader.cancel();
      throw new Error("Response too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  const result = JSON.parse(text + decoder.decode());
  const label = source === "github" ? result.tag_name : result.version;
  if (typeof label !== "string" || !label.trim() || label.length > 100 || /[\p{C}]/u.test(label)) {
    throw new Error("Unexpected version");
  }
  return label;
}

export function createModule(input: Manifest): IslandModule {
  const { id, expanded: { source, target } } = validate(input);
  return {
    id,
    views: { expanded: { size: MODULE_SIZE, render: reading => reading.text } },
    subscribe({ publish, onCheck }) {
      if (source === "clock") {
        const format = new Intl.DateTimeFormat(undefined, { timeZone: target, weekday: "short", hour: "2-digit", minute: "2-digit" });
        let timer: ReturnType<typeof setTimeout>;
        const tick = () => {
          const now = Date.now();
          publish({ status: "ready", text: format.format(now) });
          timer = setTimeout(tick, 60000 - now % 60000);
        };
        tick();
        return () => clearTimeout(timer);
      }
      let active = true;
      let request: AbortController | undefined;
      const stop = onCheck(async () => {
        if (!active || request) return;
        request = new AbortController();
        const timeout = setTimeout(() => request?.abort(), 10000);
        publish({ status: "loading", text: "Checking…" });
        try {
          const text = await version(source, target, request.signal);
          if (active) publish({ status: "ready", text });
        } catch {
          if (active) publish({ status: "error", text: "Version unavailable. Try again later." });
        } finally {
          clearTimeout(timeout);
          request = undefined;
        }
      });
      return () => {
        active = false;
        stop();
        request?.abort();
      };
    },
  };
}
