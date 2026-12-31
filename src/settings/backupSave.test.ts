import { expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { settingsNow, updateSettings } from "./store";
import { previewBackup } from "./backupFormat";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: () => new Promise(() => {}) }));

it("keeps the old settings visible if the backend rejects the restore", async () => {
  const original = settingsNow();
  const { next } = previewBackup('{"version":1,"general":{"theme":"glass"}}', original);
  vi.mocked(invoke).mockRejectedValueOnce(new Error("disk full"));
  const pending = updateSettings(() => next, false);
  expect(settingsNow()).toBe(original);
  await expect(pending).rejects.toThrow("disk full");
  expect(settingsNow()).toBe(original);
});
