import { expect, it, vi } from "vitest";
import { actionsFor, sendReply, windowsActions } from "./actions";
import { groupNotifications } from "./format";
import { focusBlocksPeek, remaining } from "../system/focus";

const item = { id: 1, appId: "a", app: "A", title: "Lee", body: "Hello", arrivedAt: 1, icon: null };

it("offers Windows dismissal only for a current toast and never infers a reply", () => {
  const active = { ...item, canDismissWindows: true, expiresAt: 40 };
  expect(actionsFor(item, 1, windowsActions)).toBeUndefined();
  expect(actionsFor(active, 1, windowsActions)?.buttons?.[0].label).toBe("Dismiss in Windows");
  expect(actionsFor(active, 1, windowsActions)?.reply).toBeUndefined();
  expect(actionsFor(active, 40, windowsActions)).toBeUndefined();
});

it("keeps a stable expansion key through arrivals and single-item dismissals", () => {
  const newer = { ...item, id: 2, arrivedAt: 2 };
  const latest = { ...item, id: 3, arrivedAt: 3 };
  const group = groupNotifications([item, newer])[0];
  expect(groupNotifications([item, newer, latest])).toEqual([{ key: group.key, entries: [latest, newer, item] }]);
  expect(groupNotifications([latest, item])).toEqual([{ key: group.key, entries: [latest, item] }]);
});

it("separates apps, senders and unknown identities and prefers threads", () => {
  const unknown = { ...item, title: "" };
  expect(groupNotifications([item, { ...item, appId: "b" }, { ...item, title: "Kim" },
    unknown, { ...unknown, id: 2 }])).toHaveLength(5);
  const thread = { ...item, conversationId: "1" };
  expect(groupNotifications([thread, { ...thread, title: "Kim" }, { ...thread, conversationId: "2" }])).toHaveLength(2);
});

it("requires a provider and explicit send, preserves drafts on failure or expiry", async () => {
  const reply = vi.fn(async (_draft: string) => {});
  const provider = () => ({ reply });
  expect(actionsFor(item, 1)).toBeUndefined();
  expect(actionsFor(item, 1, provider)?.reply).toBe(reply);
  expect(reply).not.toHaveBeenCalled();
  reply.mockRejectedValueOnce(new Error());
  expect((await sendReply(item, "text", provider)).draft).toBe("text");
  expect(await sendReply(item, "text", provider)).toEqual({ draft: "", error: "" });
  const expired = { ...item, expiresAt: 1000 };
  expect(actionsFor(expired, 999, provider)).toBeDefined();
  expect((await sendReply(expired, "unsent", provider)).draft).toBe("unsent");
  expect(reply).toHaveBeenCalledTimes(2);
});

it("includes sleep in elapsed focus time and allows only chosen previews", () => {
  const focus = { until: 900000, meetings: true, agents: false, battery: false };
  expect(remaining(focus.until, 0)).toBe("15:00");
  expect(focusBlocksPeek("agents", focus, 1)).toBe(true);
  expect(focusBlocksPeek("media:track", focus, 1)).toBe(true);
  expect(focusBlocksPeek("calendar", focus, 1)).toBe(false);
  expect(focusBlocksPeek("agents", focus, 900000)).toBe(false);
  expect(remaining(focus.until, 1900000)).toBe("");
});
