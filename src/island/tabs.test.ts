import { describe, expect, it } from "vitest";
import { shortcuts, orderTabs, visibleTabs, tabDestination, TABS } from "./tabs";

const ids = (order: string[]) => orderTabs(order).map((t) => t.id);

describe("orderTabs", () => {
  it("keeps the default order when the settings give none", () => {
    expect(ids([])).toEqual(["home", "timer", "calendar", "weather", "tools", "agents", "progress", "controls", "devices", "performance", "mirror", "notifications", "shelf", "clipboard"]);
  });

  it("follows the settings, the tabs they omit after, home always first", () => {
    expect(ids(["clipboard", "home", "controls"])).toEqual(["home", "clipboard", "controls", "timer", "calendar", "weather", "tools", "agents", "progress", "devices", "performance", "mirror", "notifications", "shelf"]);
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

describe("shortcuts", () => {
  it("respects order and hidden tools, keeping Home pinned", () => {
    expect(shortcuts(visibleTabs(["agents", "shelf"], ["timer"])).map(t => t.id))
      .toEqual(["home", "agents", "shelf", "calendar"]);
  });

  it("shows a selected grid tool in the last position without changing preferences", () => {
    const tabs = visibleTabs([], []);
    expect(shortcuts(tabs, "clipboard").map(t => t.id)).toEqual(["home", "timer", "calendar", "clipboard"]);
    expect(shortcuts(tabs)[3].id).toBe("weather");
  });
});
