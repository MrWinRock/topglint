import { describe, expect, it } from "vitest";
import { bodyPath, clampRadii, SIDE_PAD, silhouetteWidth } from "./shell";

const IDLE = { width: 190, height: 30, topRadius: 0, bottomRadius: 15 };

describe("silhouetteWidth", () => {
  it("leaves hover padding on each side", () => {
    expect(silhouetteWidth(190)).toBe(190 + 2 * SIDE_PAD);
  });
});

describe("clampRadii", () => {
  it("keeps radii that fit", () => {
    expect(clampRadii(IDLE)).toEqual({ top: 0, bottom: 15 });
  });

  it("makes a circle of a square with large radii (the birth bubble)", () => {
    expect(clampRadii({ width: 34, height: 34, topRadius: 17, bottomRadius: 17 })).toEqual({ top: 17, bottom: 17 });
    expect(clampRadii({ width: 34, height: 34, topRadius: 40, bottomRadius: 40 })).toEqual({ top: 17, bottom: 17 });
  });

  it("never lets the corners overlap vertically", () => {
    expect(clampRadii({ width: 200, height: 30, topRadius: 20, bottomRadius: 20 })).toEqual({ top: 15, bottom: 15 });
  });

  it("never goes negative", () => {
    expect(clampRadii({ width: 10, height: 10, topRadius: -3, bottomRadius: -1 })).toEqual({ top: 0, bottom: 0 });
  });
});

describe("bodyPath", () => {
  it("rounds the floating pill symmetrically inside the hover padding", () => {
    expect(bodyPath({ width: 124, height: 34, topRadius: 17, bottomRadius: 17 })).toBe(
      "M 30 0 L 120 0 A 17 17 0 0 1 137 17 L 137 17 A 17 17 0 0 1 120 34 L 30 34 A 17 17 0 0 1 13 17 L 13 17 A 17 17 0 0 1 30 0 Z",
    );
  });

  it("draws the attached idle body: flat top, rounded bottom", () => {
    expect(bodyPath(IDLE)).toBe(
      "M 13 0 L 203 0 A 0 0 0 0 1 203 0 L 203 15 A 15 15 0 0 1 188 30 L 28 30 A 15 15 0 0 1 13 15 L 13 0 A 0 0 0 0 1 13 0 Z",
    );
  });
});
