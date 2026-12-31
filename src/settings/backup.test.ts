import { expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../ipc/settings";
import { exportBackup, MAX_BACKUP_SIZE, previewBackup } from "./backupFormat";

it("excludes secrets, identifiers and session content, including unexpected fields", () => {
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.calendar.links = ["secret"];
  settings.weather.location = "secret";
  settings.general.screen = "secret";
  settings.general.screenAnchors.secret = "left";
  settings.general.islandShortcut.label = "secret";
  settings.tabs.order = ["home", "timer", "secret"];
  settings.clipboard.snippets = settings.launcher.quicklinks = settings.notifications.quietApps = [{ name: "secret", value: "secret" }];
  Object.assign(settings.general, { history: "secret" });
  const text = exportBackup(settings);
  expect(text).not.toContain("secret");
  expect(JSON.parse(text).tabs.order).toEqual(["home", "timer"]);
  expect(JSON.parse(text).clipboard).toBeUndefined();
});

it("previews portable changes and keeps destination secrets untouched", () => {
  const source = structuredClone(DEFAULT_SETTINGS);
  source.general.theme = "forest";
  source.tabs.hidden = ["notes"];
  source.general.screen = "display";
  const destination = structuredClone(DEFAULT_SETTINGS);
  destination.calendar.links = ["private"];
  destination.general.screen = "here";
  const result = previewBackup(exportBackup(source), destination);
  expect(result.changes).toHaveLength(2);
  expect(result.next.general.theme).toBe("forest");
  expect(result.next.general.screen).toBe("here");
  expect(result.next.calendar.links).toEqual(["private"]);
  expect(destination.general.theme).toBe("midnight");
  expect(previewBackup(exportBackup(result.next), result.next).changes).toEqual([]);
});

it("merges partial older preferences into the latest version", () => {
  const { next } = previewBackup('{"version":0,"general":{"opacity":85}}', DEFAULT_SETTINGS);
  expect(next.version).toBe(DEFAULT_SETTINGS.version);
  expect(next.general.opacity).toBe(85);
  expect(next.general.islandShortcut).toEqual(DEFAULT_SETTINGS.general.islandShortcut);
});

it.each([
  "not json", "[]", "null", "{}", '{"version":1}', '{"version":2,"general":{"opacity":22}}',
  '{"version":1,"general":{"theme":"glass","opacity":101}}',
  '{"version":1,"general":{"accent":"url(data:)"}}',
  '{"version":1,"tabs":{"hidden":["home"]}}',
  '{"version":1,"tabs":{"hidden":["timer","timer"]}}',
  '{"version":1,"calendar":{"links":[]}}',
  '{"version":1,"notifications":{"peek":"yes"}}',
  '{"version":1,"general":{"__proto__":{"theme":"forest"}}}',
  '{"version":1,"constructor":{"prototype":{}}}',
  '{"version":1,"media":{"lyricsOffsetMs":0.1}}',
])("rejects invalid data without partial writes (%s)", text => {
  const before = structuredClone(DEFAULT_SETTINGS);
  expect(() => previewBackup(text, DEFAULT_SETTINGS)).toThrow();
  expect(DEFAULT_SETTINGS).toEqual(before);
});

it("bounds oversized input", () => {
  expect(() => previewBackup(" ".repeat(MAX_BACKUP_SIZE) + exportBackup(DEFAULT_SETTINGS), DEFAULT_SETTINGS)).toThrow();
});
