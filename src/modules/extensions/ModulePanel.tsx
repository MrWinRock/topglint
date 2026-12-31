import { useLayoutEffect, useRef, useState } from "react";
import { providers, type Manifest } from "./manifest";
import { createModule, IDLE, type Reading } from "./runtime";
import "./modules.css";

function Card({ item }: { item: Manifest }) {
  // Card is keyed by the full validated manifest.
  const [module] = useState(() => createModule(item));
  const [reading, setReading] = useState<Reading>(IDLE);
  const check = useRef<(() => void) | null>(null);
  useLayoutEffect(() => module.subscribe({
    publish: setReading,
    onCheck(handler) {
      check.current = handler;
      return () => { check.current = null; };
    },
  }), [module]);

  const { source, target } = item.expanded;
  return <section className="module-card" aria-label={item.name}>
    <div className="module-body">
      <strong>{item.name}</strong>
      <small>{providers[source].label} · {target}</small>
      <output className={reading.status === "error" ? "tls-error" : ""}>
        {module.views.expanded.render(reading)}
      </output>
    </div>
    {source !== "clock" && <button className="tg-btn" disabled={reading.status === "loading"}
      aria-label={"Check " + target} onClick={() => check.current?.()}>Check</button>}
  </section>;
}

export function ModulePanel({ items }: { items: Manifest[] }) {
  return <div className="module-list" aria-label="Installed modules">
    {items.map(item => <Card key={JSON.stringify(item)} item={item} />)}
  </div>;
}
