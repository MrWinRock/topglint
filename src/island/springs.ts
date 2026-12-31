/** One interpolation clock for the entire shell, including interrupted resizes. */
export const DURATIONS = {
  resize: 0.22,
  collapse: 0.17,
  contentIn: 0.16,
  contentInDelay: 0.04,
  contentOut: 0.08,
} as const;

export const BIRTH_IMPACT_MS = 240;
export const REGION_HOLD_MS = 700;

export function shellTransition(closing: boolean, reducedMotion: boolean, timeScale: number, distance = 240) {
  const seconds = closing ? DURATIONS.collapse : DURATIONS.resize;
  return {
    type: "tween" as const,
    duration: (reducedMotion ? 0.08 : seconds * Math.min(1, Math.max(0.32, distance / 240))) * timeScale,
    // A monotonic ease-out comes to rest exactly at the requested size.
    ease: (progress: number) => 1 - (1 - progress) ** 3,
  };
}
