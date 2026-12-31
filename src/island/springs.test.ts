import { describe, expect, it } from "vitest";
import { shellTransition } from "./springs";

describe("shell motion", () => {
  it.each([60, 90, 120, 144, 240])("reverses continuously at %i Hz", hz => {
    let width = 124;
    for (const target of [520, 124, 360, 600, 124]) {
      const start = width;
      const transition = shellTransition(target < start, false, 1, Math.abs(target - start));
      for (let frame = 0; frame <= 4; frame++) {
        const fraction = transition.ease(Math.min(1, frame / hz / transition.duration));
        const current = start + (target - start) * fraction;
        if (frame === 0) expect(current).toBe(width);
        expect(Math.abs(current - target)).toBeLessThanOrEqual(Math.abs(width - target));
        width = current;
      }
    }
    expect(shellTransition(true, false, 1, 20).duration).toBeLessThan(shellTransition(true, false, 1, 280).duration);
  });
  it.each([true, false])("never reverses or overshoots (closing = %s)", closing => {
    const transition = shellTransition(closing, false, 1);
    expect(transition.type).toBe("tween");
    const frames = Array.from({ length: 101 }, (_, i) => transition.ease(i / 100));
    expect(frames[0]).toBe(0);
    expect(frames[100]).toBe(1);
    expect(frames.every((frame, i) => i === 0 || frame >= frames[i - 1])).toBe(true);
  });

  it("closes faster and respects reduced motion and debug playback speed", () => {
    const open = shellTransition(false, false, 1).duration;
    const close = shellTransition(true, false, 1).duration;
    expect(close).toBeLessThan(open);
    expect(shellTransition(true, true, 1).duration).toBeLessThan(close);
    expect(shellTransition(false, false, 4).duration).toBe(open * 4);
  });
});
