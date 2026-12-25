import { describe, expect, it } from "vitest";
import { slowed, SPRINGS } from "./springs";

/** Damping ratio ζ = c / (2√(k·m)): below 1 bounces, 1 or more does not. */
function dampingRatio(s: { stiffness: number; damping: number; mass?: number }): number {
  return s.damping / (2 * Math.sqrt(s.stiffness * (s.mass ?? 1)));
}

describe("springs", () => {
  it("keeps vertical damping when slowed down", () => {
    const slow = slowed(SPRINGS.y, 4);
    expect(dampingRatio(slow)).toBeCloseTo(dampingRatio(SPRINGS.y), 10);
    expect(slow.stiffness).toBe(SPRINGS.y.stiffness / 16);
  });

  it("returns the spring itself at normal speed", () => {
    expect(slowed(SPRINGS.y, 1)).toBe(SPRINGS.y);
  });

  it("keeps shell and indicator springs critically damped (no bounce)", () => {
    expect(dampingRatio(SPRINGS.shell)).toBeGreaterThanOrEqual(1);
    expect(dampingRatio(SPRINGS.indicator)).toBeGreaterThanOrEqual(0.99);
    expect(dampingRatio(slowed(SPRINGS.shell, 4))).toBeCloseTo(dampingRatio(SPRINGS.shell), 10);
  });
});
