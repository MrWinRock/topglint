import { useRef, useState } from "react";
import clock from "../../../examples/modules/clock.json";
import github from "../../../examples/modules/github.json";
import npm from "../../../examples/modules/npm.json";
import { install, MAX_BYTES, parseManifest, providers, validate, type Manifest } from "./manifest";
import { resetLibrary, saveModules, useModules } from "./library";
import "./modules.css";

const examples = [clock, github, npm].map(validate);

function Details({ item }: { item: Manifest }) {
  const { source, target } = item.expanded;
  return <div className="module-body">
    <strong>{item.name}</strong>
    <small>{item.id} · {providers[source].label} · <bdi>{target}</bdi></small>
    <span>{providers[source].access}{source !== "clock" && " when you select Check"}.</span>
  </div>;
}

export function ModuleManager({ hidden, enable }: { hidden: boolean; enable(): void }) {
  const items = useModules();
  const picker = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Manifest | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  async function review(file: File) {
    setReading(true);
    setPending(null);
    setMessage("");
    try {
      if (file.size > MAX_BYTES) throw new Error();
      setPending(parseManifest(await file.text()));
    } catch {
      setMessage("Choose a valid version 1 module JSON file up to 8 KB. Check its permissions and target.");
    } finally {
      setReading(false);
    }
  }
  function change(operation: () => void, success: string) {
    try {
      operation();
      setPending(null);
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof DOMException) ? error.message : "Could not save modules on this device.");
    }
  }

  return <section className="group" aria-label="Island modules">
    <h2 className="group-title">Island modules</h2>
    <div className="group-body">
      <div className="module-card">
        <div className="module-body">
          <strong>Tools → Modules</strong>
          <span>Try an example or import a JSON file. Review its access before installing on this device.</span>
          {hidden && <button type="button" className="tg-btn" onClick={enable}>Show Tools on the island</button>}
          {items === null ? <>
            <span role="alert">Saved modules could not be read. Reset removes all installed modules.</span>
            <button type="button" className="tg-btn" onClick={() => change(resetLibrary, "Modules reset.")}>Reset modules</button>
          </> : <div className="module-actions">
            <button type="button" className="tg-btn tg-btn--primary" disabled={reading} onClick={() => picker.current?.click()}>Import JSON</button>
            <input type="file" hidden ref={picker} accept=".json,application/json" onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void review(file);
            }} />
            {examples.filter(example => !items.some(item => item.id === example.id)).map(example =>
              <button type="button" key={example.id} className="tg-btn" disabled={reading}
                onClick={() => { setPending(example); setMessage(""); }}>{providers[example.expanded.source].label}</button>)}
          </div>}
          {pending && items && <div className="module-review">
            <Details item={pending} />
            <div className="module-actions">
              <button type="button" className="tg-btn tg-btn--primary" onClick={() =>
                change(() => saveModules(current => install(current, pending)), "Installed. Open Tools → Modules on the island.")}>Allow and install</button>
              <button type="button" className="tg-btn" onClick={() => { setPending(null); setMessage(""); }}>Cancel</button>
            </div>
          </div>}
          {message && <span role="status">{message}</span>}
        </div>
      </div>
      {items?.map(item => <div className="module-card" key={item.id}>
        <Details item={item} />
        <button type="button" className="tg-btn" aria-label={"Remove " + item.name} onClick={() =>
          change(() => saveModules(current => current.filter(saved => saved.id !== item.id)), "Module removed.")}>Remove</button>
      </div>)}
    </div>
  </section>;
}
