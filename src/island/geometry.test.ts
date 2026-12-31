import { describe, expect, it } from "vitest";
import { activityWidth, fitViewport, BIRTH, containsPointer, targetBox, targetFor } from "./geometry";

describe("targetFor", () => {
  it("grows from idle to activity to peek to expanded", () => {
    const widths = (["idle", "activity", "peek", "expanded"] as const).map((s) => targetFor(s).width);
    expect(widths).toEqual([124, 200, 340, 600]);
  });

  it("floats clear of the edge with matching corners and room for the native padding", () => {
    for (const surface of ["idle", "activity", "peek", "expanded", "launcher"] as const) {
      const target = targetFor(surface);
      expect(target).toMatchObject({ y: 6, topRadius: target.bottomRadius });
    }
    expect(targetBox(targetFor("expanded", [650, 372, 28]), 680)?.height).toBe(380);
  });

  it("leaves opacity to the theme in every visible state", () => {
    for (const s of ["idle", "activity", "peek", "expanded"] as const) {
      expect(targetFor(s).fill).toBe(1);
    }
  });

  it("lets the module choose its size and clamps to the 680px window ceiling", () => {
    expect(targetFor("expanded", [620, 176, 30])).toMatchObject({ width: 620, height: 176, bottomRadius: 30 });
    expect(targetFor("expanded", [720, 420, 30])).toMatchObject({ width: 650, height: 372, bottomRadius: 30 });
  });

  it("hides above the screen edge", () => {
    const t = targetFor("hidden");
    expect(t.y + t.height).toBeLessThan(0);
  });
});

describe("targetBox", () => {
  it("covers the idle silhouette centered in the window", () => {
    expect(targetBox(targetFor("idle"), 680)).toEqual({ x: 263, y: 0, width: 154, height: 42 });
  });

  it("keeps the hit region at the selected edge as the island expands", () => {
    expect(targetBox(targetFor("idle"), 680, 2, "left")?.x).toBe(0);
    const open = targetBox(targetFor("expanded"), 680, 2, "right")!;
    expect(open.x + open.width).toBe(680);
  });

  it("reaches from the edge down to the birth bubble", () => {
    const box = targetBox(BIRTH, 680)!;
    expect(box.y).toBe(0);
    expect(box.height).toBe(BIRTH.y + BIRTH.height + 2);
  });

  it("is null when hidden", () => {
    expect(targetBox(targetFor("hidden"), 680)).toBeNull();
  });
});

it("ignores the outgoing panel until the pointer reaches the compact notch", () => {
  const panel = targetBox(targetFor("expanded"), 800);
  const notch = targetBox(targetFor("idle"), 800);
  expect(containsPointer(panel, 400, 80)).toBe(true);
  expect(containsPointer(notch, 400, 80)).toBe(false);
  expect(containsPointer(notch, 400, 10)).toBe(true);
});

it("gives long activity titles more room within limits", () => {
  const measure = (title: string) => activityWidth(title, 92, 148, 398);
  expect(measure("Hi")).toBe(148);
  expect(measure("Morning briefing")).toBeGreaterThan(148);
  expect(measure("会議".repeat(100))).toBe(398);
  expect(measure("W".repeat(1000))).toBe(398);
});

it("fits narrow monitors with stable navigation during rapid tool switches", () => {
  for (const scale of [1, 1.25, 1.5, 1.75, 2]) {
    const width = Math.min(680, 800 / scale);
    const height = Math.min(380, 640 / scale);
    const zooms = new Set<number>();
    for (const w of [478, 650, 534, 478, 558, 650]) {
      const view = targetFor("expanded", [w, 348, 26]);
      const fitted = fitViewport(view, width, height, 478, 32);
      zooms.add(fitted.stripZoom);
      expect(fitted.target.width).toBeGreaterThanOrEqual(Math.floor(478 * fitted.stripZoom));
      for (const anchor of ["left", "center", "right"] as const) {
        const box = targetBox(fitted.target, width, 2, anchor)!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.height).toBeLessThanOrEqual(height);
      }
    }
    expect(zooms.size).toBe(1);
  }
});
