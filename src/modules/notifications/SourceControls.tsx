import { useEffect, useState } from "react";
import { agentKeyboard } from "../../ipc/agents";
import { TgConfirmButton } from "../../ui/primitives";
import type { NotificationItem } from "../../ipc/notifications";
import { actionsFor, sendReply, type ActionProvider } from "./actions";

export function SourceControls({ item, provider }: { item: NotificationItem; provider: ActionProvider }) {
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const actions = actionsFor(item, now, provider);
  useEffect(() => {
    if (item.expiresAt == null || item.expiresAt <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(item.expiresAt - now, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [item.expiresAt, now]);
  useEffect(() => {
    if (!editing) return;
    agentKeyboard(true).catch(() => {});
    return () => { agentKeyboard(false).catch(() => {}); };
  }, [editing]);

  if (!actions && !draft && !error) return null;
  return <div className="notif-source">
    {!pending && actions?.buttons?.map(({ label }, index) =>
      <TgConfirmButton key={label} label={label} confirmLabel={`Confirm · ${label}`} onConfirm={async () => {
        setPending(true);
        setError("");
        try {
          const action = actionsFor(item, Date.now(), provider)?.buttons?.[index];
          if (!action || action.label !== label) throw new Error();
          await action.run();
        } catch {
          setError("Action unavailable. The alert may have expired.");
        } finally {
          setPending(false);
        }
      }} />)}
    {(actions?.reply || draft) && <>
      <input className="notif-search" aria-label="Reply" placeholder="Reply" value={draft}
        readOnly={pending || !actions?.reply} onChange={(event) => setDraft(event.target.value)}
        onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} />
      {actions?.reply ? <button disabled={pending || !draft.trim()} onClick={async () => {
        setPending(true);
        const result = await sendReply(item, draft, provider);
        setDraft(result.draft);
        setError(result.error);
        setPending(false);
      }}>Send</button> : <span>Reply expired</span>}
    </>}
    {error && <span role="alert">{error}</span>}
  </div>;
}
