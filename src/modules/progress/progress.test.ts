import { expect, it } from "vitest";
import { progressAt, type ProgressItem } from "./ProgressView";

const transfer: ProgressItem = {
  id: "a", label: "Copy", state: "running", bytes: 0, totalBytes: null,
  percent: null, detail: null, result: null, updated: 0, expires: 1020000,
};

it("marks silent transfers interrupted, accepts resumed reports and cleans up", () => {
  expect(progressAt([transfer], 0).next).toBe(120000);
  expect(progressAt([transfer], 120000).lead?.state).toBe("interrupted");
  expect(progressAt([transfer], 128000).lead).toBeNull();
  expect(progressAt([{ ...transfer, updated: 125000 }], 128000).lead?.state).toBe("running");
  expect(progressAt([transfer], transfer.expires).items).toEqual([]);
});

it("keeps other tasks active when a transfer is canceled", () => {
  const build = { ...transfer, id: "b", bytes: null };
  const canceled = { ...transfer, state: "canceled" as const };
  expect(progressAt([canceled, build], 130000).lead).toEqual(build);
  expect(progressAt([canceled], 8000).lead).toBeNull();
});
