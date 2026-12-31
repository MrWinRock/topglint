import { useSyncExternalStore } from "react";
import { getPrivacyActivity, type PrivacyActivity } from "../../ipc/devices";

const unavailable: PrivacyActivity = { microphone: null, camera: null };
let current = unavailable;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

async function poll(ticket: number) {
  const next = await getPrivacyActivity().catch(() => unavailable);
  if (ticket !== generation) return;
  if (current.camera !== next.camera || current.microphone !== next.microphone) {
    current = next;
    listeners.forEach(listener => listener());
  }
  timer = setTimeout(() => void poll(ticket), 2000);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) void poll(++generation);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      generation++;
      clearTimeout(timer);
      current = unavailable;
    }
  };
}

export function describeActivity(activity: PrivacyActivity) {
  const describe = (value: boolean | null) => value === null ? "unavailable" : value ? "in use" : "idle";
  return "Microphone " + describe(activity.microphone) + " · Camera " + describe(activity.camera);
}

export function PrivacyStatus() {
  const activity = useSyncExternalStore(subscribe, () => current);
  return <small role="status" style={{ color: "var(--text-2)", fontSize: "var(--text-xs)" }}>{describeActivity(activity)}</small>;
}

export function PrivacyIndicators() {
  const activity = useSyncExternalStore(subscribe, () => current);
  return (
    <span role="status" aria-label={describeActivity(activity)}
      style={{ position: "absolute", top: 1, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 3, zIndex: 10, pointerEvents: "none" }}>
      {activity.microphone && <span role="img" aria-label="Microphone in use" style={{ width: 6, height: 6, borderRadius: "50%", background: "#ffac40" }} />}
      {activity.camera && <span role="img" aria-label="Camera in use" style={{ width: 6, height: 6, borderRadius: "50%", background: "#53dc85" }} />}
    </span>
  );
}
