import { dismissInWindows, type NotificationItem } from "../../ipc/notifications";

// Only trusted adapters supply callbacks. Never infer actions from toast text.
export type ActionProvider = (item: NotificationItem) => {
  reply?: (draft: string) => Promise<void>;
  buttons?: { label: string; run: () => Promise<void> }[];
} | undefined;

export const windowsActions: ActionProvider = (item) => item.canDismissWindows ? {
  buttons: [{ label: "Dismiss in Windows", run: () => dismissInWindows(item.id) }],
} : undefined;

export function actionsFor(item: NotificationItem, now: number, provider?: ActionProvider) {
  if (item.expiresAt != null && item.expiresAt <= now) return;
  return provider?.(item);
}

export async function sendReply(item: NotificationItem, draft: string, provider?: ActionProvider) {
  try {
    const reply = actionsFor(item, Date.now(), provider)?.reply;
    if (!reply || !draft.trim()) return { draft, error: "Reply unavailable. Open the app to continue." };
    await reply(draft);
    return { draft: "", error: "" };
  } catch {
    return { draft, error: "Could not send reply. Try again." };
  }
}
