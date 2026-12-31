import { describe, expect, it, vi } from "vitest";
import { switchOutput } from "./store";
import type { Controls } from "../../ipc/controls";

function snapshot(active: boolean): Controls {
  return { radios: [], apps: [], microphoneMuted: null, volume: null,
    outputs: [{ id: "bt", name: "Headphones", form: "headphones", default: active }] };
}

describe("audio switch confirmation", () => {
  it("waits for Windows to report the actual default", async () => {
    const read = vi.fn(async () => snapshot(true)).mockResolvedValueOnce(snapshot(false));
    expect(await switchOutput("bt", async () => {}, read)).toBe(true);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("refreshes after rejection and handles a disappearing endpoint", async () => {
    const read = vi.fn(async () => ({ ...snapshot(false), outputs: [] }));
    expect(await switchOutput("bt", async () => { throw Error(); }, read)).toBe(false);
    expect(await switchOutput("bt", async () => {}, read)).toBe(false);
    expect(read).toHaveBeenCalledTimes(2);
  });
});
