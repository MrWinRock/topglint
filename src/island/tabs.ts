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

export const SHORTCUT_COUNT = 4;

/** Keep Home and the first three enabled tools in the quick-access row. */
export function shortcuts(tabs: TabDef[], current: Tab = "home") {
  const row = tabs.slice(0, SHORTCUT_COUNT);
  const selected = tabs.find(t => t.id === current);
  if (selected && !row.includes(selected)) row[row.length - 1] = selected;
  return row;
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
