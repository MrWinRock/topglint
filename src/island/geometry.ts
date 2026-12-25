/**
 * The shape the shell springs toward for each state.
 */
import type { Surface } from "../machine/island-machine";
import type { ScreenAnchor } from "../ipc/settings";
import { silhouetteWidth } from "./shell";

export interface ShellTarget {
  width: number;
  height: number;
  topRadius: number;
  bottomRadius: number;
  /** Opacity of the shell fill. */
  fill: number;
  /** Vertical offset: negative is above the screen edge (hidden). */
  y: number;
}

/** Opaque fill inside the SVG group; `--theme-opacity` governs translucency. */
const COMPACT_FILL = 1;
const EXPANDED_FILL = 1;

export type Size = [width: number, height: number, radius: number];

/**
 * Maximum body dimensions inside the fixed 680 × 380 island window:
 * 650 + 2 * 13px side padding + 4px antialias margin = 680px; 372px leaves 8px margin.
 */
export const MAX_ISLAND_WIDTH = 650;
export const MAX_ISLAND_HEIGHT = 372;
export const FLOAT_GAP = 6;

const SIZES: Record<Exclude<Surface, "hidden">, Size> = {
  idle: [124, 34, 17],
  activity: [200, 34, 17],
  peek: [340, 46, 22],
  expanded: [600, 196, 28],
  launcher: [640, 58, 28],
};

/** Hovering a compact island grows it slightly: "I see you". */
const HOVER_GROWTH = { width: 10, height: 2, radius: 1 };

/** `size` lets the module on screen ask for its own dimensions. */
export function targetFor(surface: Surface, hovered: boolean, size?: Size): ShellTarget {
  if (surface === "hidden") {
    const [width, height, radius] = SIZES.idle;
    return { width, height, topRadius: radius, bottomRadius: radius, fill: COMPACT_FILL, y: -(height + 4) };
  }
  const [wantedWidth, wantedHeight, radius] = size ?? SIZES[surface];
  const grow = hovered && surface !== "expanded" && surface !== "launcher";
  const width = Math.min(wantedWidth + (grow ? HOVER_GROWTH.width : 0), MAX_ISLAND_WIDTH);
  const height = Math.min(wantedHeight + (grow ? HOVER_GROWTH.height : 0), MAX_ISLAND_HEIGHT);
  return {
    width,
    height,
    topRadius: radius + (grow ? HOVER_GROWTH.radius : 0),
    bottomRadius: radius + (grow ? HOVER_GROWTH.radius : 0),
    fill: surface === "expanded" || surface === "launcher" ? EXPANDED_FILL : COMPACT_FILL,
    y: FLOAT_GAP,
  };
}

/** The birth bubble: a floating circle below the edge, before it settles. */
export const BIRTH: ShellTarget = {
  width: 34,
  height: 34,
  topRadius: 17,
  bottomRadius: 17,
  fill: COMPACT_FILL,
  y: 56,
};

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The window area a target needs, in CSS pixels: from the screen edge down to
 * its bottom (so a shape travelling up from below stays inside), anchored in
 * the window, padded for antialiasing. Null when it is entirely off screen.
 */
export function targetBox(t: ShellTarget, windowWidth: number, pad = 2, anchor: ScreenAnchor = "center"): Box | null {
  const bottom = t.y + t.height;
  if (bottom <= 0) return null;
  const width = silhouetteWidth(t.width) + 2 * pad;
  return {
    x: anchor === "left" ? 0 : Math.floor((windowWidth - width) / (anchor === "center" ? 2 : 1)),
    y: 0,
    width: Math.ceil(width),
    height: Math.ceil(bottom + pad),
  };
}

export function containsPointer(box: Box | null, x: number, y: number): boolean {
  return box !== null && x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
}
