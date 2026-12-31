import { expect, it } from "vitest";
import { islandShown, visibility } from "./visibility";

const idle = { fullscreen: false, override: null };
const enter = { fullscreen: true };
const exit = { fullscreen: false };
const toggle = { toggle: true, hide: true } as const;

it("respects the fullscreen setting across entry, switches, and exit", () => {
  const game = visibility(idle, enter);
  expect(islandShown(game, true)).toBe(false);
  expect(islandShown(game, false)).toBe(true);
  expect(visibility(game, enter)).toBe(game);
  expect(islandShown(visibility(game, exit), true)).toBe(true);
});

it("keeps a manual hide across transitions until the next toggle", () => {
  const hidden = visibility(idle, toggle);
  const after = visibility(visibility(hidden, enter), exit);
  expect(islandShown(after, false)).toBe(false);
  expect(visibility(after, toggle)).toEqual(idle);
});

it("keeps a manual reveal during fullscreen and resumes automatic hiding next time", () => {
  const revealed = visibility(visibility(idle, enter), toggle);
  expect(islandShown(visibility(revealed, enter), true)).toBe(true);
  expect(islandShown(visibility(visibility(revealed, exit), enter), true)).toBe(false);
});
