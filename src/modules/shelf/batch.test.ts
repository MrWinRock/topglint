import { it, expect } from "vitest";
import { dragPaths } from "./batch";

it("deduplicates staged paths and leaves a canceled batch intact", () => {
  const a = { id: 1, path: "A/file" };
  const b = { id: 2, path: "B/file" };
  const batch = [a, a, b];
  expect(dragPaths(batch, [a])).toBeNull();
  expect(dragPaths(batch, [a, { ...b, path: "moved" }])).toBeNull();
  expect(dragPaths(batch, [b, a])).toEqual([a.path, b.path]);
  expect(batch).toEqual([a, a, b]);
});
