import type { Tab } from "../machine/island-machine";

export interface TabDef {
  id: Tab;
  /** Home is where the island opens: it cannot be hidden. */
  hideable: boolean;
}

/** In their default order. */
export const TABS: readonly TabDef[] = [
  { id: "home", hideable: false },
  { id: "timer", hideable: true },
  { id: "calendar", hideable: true },
  { id: "weather", hideable: true },
  { id: "tools", hideable: true },
  { id: "agents", hideable: true },
  { id: "progress", hideable: true },
  { id: "controls", hideable: true },
  { id: "devices", hideable: true },
  { id: "performance", hideable: true },
  { id: "mirror", hideable: true },
  { id: "notifications", hideable: true },
  { id: "shelf", hideable: true },
  { id: "clipboard", hideable: true },
  { id: "notes", hideable: true },
];

/**
 * The tabs in the order the settings give, the ones they do not name after
 * them in the default order. Home always comes first: the island opens on it.
 */
export function orderTabs(order: readonly string[]): TabDef[] {
  const rank = (def: TabDef) => {
    if (def.id === "home") return -1;
    const at = order.indexOf(def.id);
    return at >= 0 ? at : order.length + TABS.indexOf(def);
  };
  return [...TABS].sort((a, b) => rank(a) - rank(b));
}

/** Activity changes badges, never the order or presence of enabled tools. */
export function visibleTabs(order: readonly string[], hidden: readonly string[], current: Tab = "home") {
  return orderTabs(order).filter(({ id, hideable }) => !hideable || id === current || !hidden.includes(id));
}

/** Reserve the grid, Settings and edge padding even when tools are hidden. */
export const TAB_BAR_WIDTH = 478;
export const TAB_ACTION_WIDTH = 31;
export function tabWidth(count: number) {
  const available = TAB_BAR_WIDTH - 20 - 6 - 2 * TAB_ACTION_WIDTH;
  return Math.min(36, Math.floor(available / Math.max(1, count)));
}

export function tabDestination(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowLeft": return (index + count - 1) % count;
    case "ArrowRight": return (index + 1) % count;
    case "Home": return 0;
    case "End": return count - 1;
    default: return null;
  }
}

/** A high-resolution scroll stream includes inertial events after the fingers lift. */
export function wheelStep(
  gesture: { last: number; distance: number; moved: boolean },
  event: Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "timeStamp">,
): -1 | 0 | 1 {
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (!delta) return 0;
  if (event.timeStamp - gesture.last >= 170) {
    gesture.distance = 0;
    gesture.moved = false;
  }
  gesture.last = event.timeStamp;
  if (gesture.moved) return 0;
  if (gesture.distance * delta < 0) gesture.distance = 0;
  gesture.distance += delta * (event.deltaMode === 0 ? 1 : 24);
  if (Math.abs(gesture.distance) < 22) return 0;
  gesture.moved = true;
  return gesture.distance > 0 ? 1 : -1;
}
