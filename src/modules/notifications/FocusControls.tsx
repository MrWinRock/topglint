import { useEffect, useState } from "react";
import { remaining, setFocus, useFocus } from "../system/focus";

export function FocusControls() {
  const focus = useFocus();
  const [options, setOptions] = useState(focus);
  const [choosing, setChoosing] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const left = remaining(focus.until, now);

  useEffect(() => {
    if (!left) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [!!left]);

  async function change(minutes: number) {
    setFailed(false);
    setPending(true);
    try {
      await setFocus(minutes, minutes ? options : focus);
      setNow(Date.now());
      setChoosing(false);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="notif-focus">
      {left ? <>
        <span>Focus · {left} left</span>
        <button disabled={pending} onClick={() => change(0)}>Stop focus</button>
      </> : <>
        <button aria-expanded={choosing} disabled={pending} onClick={() => {
          setOptions(focus);
          setChoosing(!choosing);
        }}>{choosing ? "Cancel" : "Focus"}</button>
        {choosing ? <>
          {[15, 30, 60, 120].map((minutes) =>
            <button key={minutes} disabled={pending} onClick={() => change(minutes)}>{minutes} min</button>)}
          <div className="notif-exceptions">
            Allow
            {(["battery", "agents", "meetings"] as const).map((key) =>
              <label key={key}><input type="checkbox" disabled={pending} checked={options[key]}
                onChange={() => setOptions({ ...options, [key]: !options[key] })} />
                {{battery: "Low battery", agents: "Agents", meetings: "Meetings"}[key]}
              </label>)}
          </div>
        </> : <span>Pause island previews and sounds</span>}
      </>}
      {failed && <span role="alert">Couldn’t change focus.</span>}
    </div>
  );
}
