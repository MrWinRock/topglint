import { describe, expect, it } from "vitest";
import { TAB_ACTION_WIDTH, TAB_BAR_WIDTH, tabWidth, orderTabs, visibleTabs, tabDestination, wheelStep, TABS } from "./tabs";

const ids = (order: string[]) => orderTabs(order).map((t) => t.id);

describe("orderTabs", () => {
  it("keeps the default order when the settings give none", () => {
    expect(ids([])).toEqual(["home", "timer", "calendar", "weather", "tools", "agents", "progress", "controls", "devices", "performance", "mirror", "notifications", "shelf", "clipboard", "notes"]);
  });

  it("follows the settings, the tabs they omit after, home always first", () => {
    expect(ids(["clipboard", "home", "controls"])).toEqual(["home", "clipboard", "controls", "timer", "calendar", "weather", "tools", "agents", "progress", "devices", "performance", "mirror", "notifications", "shelf", "notes"]);
  });

  it("ignores ids it does not know (a removed plugin)", () => {
    expect(ids(["plugin:gone", "shelf"])[1]).toBe("shelf");
  });
});

describe("visibleTabs", () => {
  it("offers every enabled tool even before activity arrives", () => {
    expect(visibleTabs([], [])).toEqual(TABS);
  });

  it("keeps Home first and respects order and hidden tools", () => {
    const tabs = visibleTabs(["controls", "tools", "weather"], ["home", "performance", "timer"]);
    expect(tabs.slice(0, 4).map(t => t.id)).toEqual(["home", "controls", "tools", "weather"]);
    expect(tabs.map(t => t.id)).not.toContain("timer");
    expect(tabs.map(t => t.id)).not.toContain("performance");
  });

  it("keeps a hidden active tab reachable until the user leaves it", () => {
    expect(visibleTabs([], ["shelf"], "shelf").some(t => t.id === "shelf")).toBe(true);
    expect(visibleTabs([], ["shelf"], "home").some(t => t.id === "shelf")).toBe(false);
  });
});

it("navigates only visible tabs and wraps at either edge", () => {
  expect(tabDestination("ArrowLeft", 0, 3)).toBe(2);
  expect(tabDestination("ArrowRight", 2, 3)).toBe(0);
  expect(tabDestination("Home", 2, 3)).toBe(0);
  expect(tabDestination("End", 1, 3)).toBe(2);
  expect(tabDestination("ArrowRight", 0, 1)).toBe(0);
  expect(tabDestination("Tab", 0, 3)).toBeNull();
});

describe("tab strip", () => {
  it("fits all 15 tools and both actions at the minimum panel width", () => {
    const width = tabWidth(TABS.length);
    expect(width).toBeGreaterThanOrEqual(26);
    expect(width * TABS.length + TAB_ACTION_WIDTH * 2 + 26).toBeLessThanOrEqual(TAB_BAR_WIDTH);
  });

  it("keeps every tab in the same position when the active tool changes", () => {
    const order = ["clipboard", "timer", "devices"];
    const preview = visibleTabs(order, ["weather"]);
    for (const {id} of preview) expect(visibleTabs(order, ["weather"], id)).toEqual(preview);
  });
});

describe("wheel gestures", () => {
  function gesture() {
    const state = { last: -Infinity, distance: 0, moved: false };
    return (timeStamp: number, deltaY: number, deltaX = 0, deltaMode = 0) =>
      wheelStep(state, { deltaX, deltaY, timeStamp, deltaMode });
  }

  it("accumulates small trackpad deltas and ignores momentum until scrolling stops", () => {
    const move = gesture();
    expect([move(0, 8), move(10, 8), move(20, 8)]).toEqual([0, 0, 1]);
    for (let time = 30; time < 490; time += 10) expect(move(time, 9)).toBe(0);
    expect(move(700, 1, -35)).toBe(-1);
    expect(move(950, 1, 0, 1)).toBe(1);
    expect(move(1200, -1, 0, 2)).toBe(-1);
  });

  it("wraps over enabled tabs in saved order and stays on a single tab", () => {
    const move = gesture();
    const visible = visibleTabs(["notes", "timer", "weather"], TABS.map(t => t.id).filter(id => !["notes", "weather"].includes(id)));
    const step = (index: number, direction: number, count: number) =>
      tabDestination(direction > 0 ? "ArrowRight" : "ArrowLeft", index, count)!;
    expect(visible[step(0, move(0, -80), visible.length)].id).toBe("weather");
    expect(visible[step(2, move(200, 80), visible.length)].id).toBe("home");
    expect(visible[step(0, move(400, 80), visible.length)].id).toBe("notes");
    expect(step(0, move(600, -80), 1)).toBe(0);
  });
});
