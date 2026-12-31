import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TabBar } from "./TabBar";
import { TABS } from "./tabs";

it("keeps navigation icon-only with four tabs or every tool enabled", () => {
  const four = ["home", "calendar", "weather", "tools"];
  for (const hidden of [TABS.map(t => t.id).filter(id => !four.includes(id)), []]) {
    const html = renderToStaticMarkup(
      <TabBar tab="tools" hasMedia counts={{}} order={four} hidden={hidden}
        gridOpen={false} onToggleGrid={() => {}} onSelect={() => {}} />
    );
    expect(html.match(/role="tab"/g)).toHaveLength(TABS.length - hidden.length);
    expect(html).toContain('aria-label="Tools"');
    expect(html).toContain('title="Tools"');
    expect(html.replace(/<[^>]+>/g, "").trim()).toBe("");
  }
});
