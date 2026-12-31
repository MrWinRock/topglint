/**
 * The shape the shell uses for each state.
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

/** `size` lets the module on screen ask for its own dimensions. */
export function targetFor(surface: Surface, size?: Size): ShellTarget {
  if (surface === "hidden") {
    const [width, height, radius] = SIZES.idle;
    return { width, height, topRadius: radius, bottomRadius: radius, fill: COMPACT_FILL, y: -(height + 4) };
  }
  const [wantedWidth, wantedHeight, radius] = size ?? SIZES[surface];
  const width = Math.min(wantedWidth, MAX_ISLAND_WIDTH);
  const height = Math.min(wantedHeight, MAX_ISLAND_HEIGHT);
  return {
    width,
    height,
    topRadius: radius,
    bottomRadius: radius,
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

/** Estimate a single-line activity title in CSS pixels, including wide scripts. */
export function activityWidth(title: string, chrome: number, min: number, max: number) {
  let width = chrome;
  for (const char of title) {
    width += /[ilI.,' ]/.test(char) ? 4 : /[MW@]/.test(char) ? 12 : char.codePointAt(0)! > 0x2ff ? 14 : 8;
    if (width >= max) return max;
  }
  return Math.max(min, width);
}

/** Fit fixed-layout tools without clipping controls. Native dimensions are
 * already converted to CSS pixels by the WebView at the monitor's DPI. */
export function fitViewport(view: ShellTarget, width: number, height: number, stripWidth = 0, stripHeight = 0) {
  const available = Math.max(1, width - silhouetteWidth(0) - 4);
  const room = Math.max(1, height - FLOAT_GAP - 2);
  const stripZoom = Math.min(1, available / Math.max(1, stripWidth), room / MAX_ISLAND_HEIGHT);
  const contentHeight = view.height - stripHeight;
  const zoom = Math.min(1, available / view.width, (room - stripHeight * stripZoom) / contentHeight);
  const target = {
    ...view,
    width: Math.max(Math.floor(view.width * zoom), Math.floor(stripWidth * stripZoom)),
    height: Math.floor(contentHeight * zoom + stripHeight * stripZoom),
    topRadius: view.topRadius * zoom,
    bottomRadius: view.bottomRadius * zoom,
  };
  return { target, zoom, stripZoom };
}
