/** Side padding keeps the floating shell inside its native hover region. */
export const SIDE_PAD = 13;

export interface BodyShape {
  width: number;
  height: number;
  topRadius: number;
  bottomRadius: number;
}

/** Full width of the silhouette: the body plus hover padding on each side. */
export function silhouetteWidth(bodyWidth: number): number {
  return bodyWidth + 2 * SIDE_PAD;
}

/** The radii actually drawn, so they always fit the body. */
export function clampRadii(s: BodyShape): { top: number; bottom: number } {
  const top = clamp(s.topRadius, 0, Math.min(s.width / 2, s.height / 2));
  const bottom = clamp(s.bottomRadius, 0, Math.min(s.width / 2, s.height - top));
  return { top, bottom };
}

export function bodyPath(s: BodyShape): string {
  const { top: t, bottom: b } = clampRadii(s);
  const l = SIDE_PAD;
  const r = SIDE_PAD + s.width;
  const h = s.height;
  return [
    `M ${n(l + t)} 0`,
    `L ${n(r - t)} 0`,
    `A ${n(t)} ${n(t)} 0 0 1 ${n(r)} ${n(t)}`,
    `L ${n(r)} ${n(h - b)}`,
    `A ${n(b)} ${n(b)} 0 0 1 ${n(r - b)} ${n(h)}`,
    `L ${n(l + b)} ${n(h)}`,
    `A ${n(b)} ${n(b)} 0 0 1 ${n(l)} ${n(h - b)}`,
    `L ${n(l)} ${n(t)}`,
    `A ${n(t)} ${n(t)} 0 0 1 ${n(l + t)} 0`,
    "Z",
  ].join(" ");
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(v, max));
}

/** Two decimals: enough for subpixel accuracy, short enough to diff. */
function n(v: number): number {
  return Math.round(v * 100) / 100;
}
