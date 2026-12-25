/** Timing for the shell. Critically damped springs avoid rubbery bounce. */

export interface Spring {
  type: "spring";
  stiffness: number;
  damping: number;
  mass?: number;
  restDelta?: number;
}

const spring = (stiffness: number, damping: number, mass?: number, restDelta = 0.01): Spring => ({
  type: "spring",
  stiffness,
  damping,
  ...(mass === undefined ? {} : { mass }),
  restDelta,
});

export const SPRINGS = {
  /** Vertical birth/hide entrance. */
  y: spring(550, 45, 0.8),
  /** Continuous silhouette morph (width, height, corner radii). Critically damped (ζ ≈ 1.01). */
  shell: spring(520, 46, 1, 0.15),
  /** Navigation stroke and active pill glide (ζ ≈ 1.00). */
  indicator: spring(580, 48, 1, 0.05),
} as const;

/** Durations in seconds. Exit runs faster than entrance. */
export const DURATIONS = {
  resize: 0.22,
  fill: 0.24,
  contentIn: 0.18,
  contentInDelay: 0.04,
  contentOut: 0.08,
} as const;

/** The birth bubble meets the screen edge this long after it starts rising. */
export const BIRTH_IMPACT_MS = 240;

/** How long a shrunk-away region is kept so the animation is not clipped. */
export const REGION_HOLD_MS = 700;

/**
 * The same spring played `factor` times slower: stiffness scales with the
 * square of time, damping linearly (mass unchanged).
 */
export function slowed(s: Spring, factor: number): Spring {
  if (factor === 1) return s;
  return { ...s, stiffness: s.stiffness / (factor * factor), damping: s.damping / factor };
}
