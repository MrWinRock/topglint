import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import * as notif from "../../ipc/notifications";
import type { NotificationItem } from "../../ipc/notifications";
import { CloseIcon } from "../shelf/icons";
import { BellIcon } from "./icons";
import { agentKeyboard } from "../../ipc/agents";
import { FocusControls } from "./FocusControls";
import { windowsActions, type ActionProvider } from "./actions";
import { SourceControls } from "./SourceControls";
import { groupNotifications, arrivedLabel, matchesNotification, splitLinks } from "./format";
import { useNotifications } from "./store";
import { localeOf, useLang, useT } from "../../i18n";
import { updateSettings, useSettings } from "../../settings/store";
import { TgConfirmButton, TgEmptyState } from "../../ui/primitives";
import "./notifications.css";

const ignore = () => {};

export function Linked({ text }: { text: string }) {
  return (
    <>
      {splitLinks(text).map((part, i) =>
        part.url ? (
          <a
            key={i}
            className="notif-link"
            href={part.url}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              notif.openLink(part.url!).catch(ignore);
            }}
          >
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

export function AppIcon({ item, size }: { item: Pick<NotificationItem, "app" | "icon">; size: number }) {
  const [failed, setFailed] = useState(false);
  return item.icon && !failed ? (
    <img className="notif-icon" src={item.icon} alt="" width={size} height={size} draggable={false} onError={() => setFailed(true)} />
  ) : (
    <span className="notif-icon notif-icon--letter" style={{ width: size, height: size }}>
      {item.app.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Row({ item, now }: { item: NotificationItem; now: number }) {
  const messages = useT();
  const locale = localeOf(useLang());
  const quiet = useSettings().notifications.quietApps.some((entry) => entry.value === item.appId);
  const quietLabel = (quiet ? messages.workflow.unquiet : messages.workflow.quiet)(item.app);
  const [error, setError] = useState("");
  const open = () => notif.openNotification(item.id).catch(() => setError("Could not open app."));

  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      aria-label={`${item.app}: ${item.title || item.body}`}
      className="notif-row"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 18 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      title={messages.notifications.open(item.app)}
      onClick={(e) => {
        e.stopPropagation();
        open();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          open();
        }
      }}
    >
      <AppIcon item={item} size={30} />
      <div className="notif-content">
        {error && <span role="alert">{error}</span>}
        <div className="notif-meta">
          <span className="notif-app">{item.app}</span>
          <span className="notif-time">{arrivedLabel(item.arrivedAt, now, locale, messages.time.yesterdayAt)}</span>
        </div>
        {item.title && <div className="notif-title">{item.title}</div>}
        {item.body && (
          <div className="notif-body">
            <Linked text={item.body} />
          </div>
        )}
      </div>
      <div className="notif-actions">
        {item.appId && (
          <button
            type="button"
            className="notif-dismiss notif-quiet"
            title={quietLabel}
            aria-label={quietLabel}
            aria-pressed={quiet}
            onClick={(event) => {
              event.stopPropagation();
              updateSettings((settings) => {
                const current = settings.notifications.quietApps;
                const remaining = current.filter((entry) => entry.value !== item.appId);
                const quietApps = remaining.length === current.length ? [...current, { name: item.app, value: item.appId }] : remaining;
                return { ...settings, notifications: { ...settings.notifications, quietApps } };
              }).catch(ignore);
            }}
          >
            <BellIcon size={12} />
          </button>
        )}
        <button
          type="button"
          className="notif-dismiss"
          aria-label={messages.notifications.dismiss}
          title={messages.notifications.dismiss}
          onClick={(e) => {
            e.stopPropagation();
            notif.dismissNotification(item.id).catch(() => setError("Could not dismiss alert."));
          }}
        >
          <CloseIcon size={9} />
        </button>
      </div>
    </motion.div>
  );
}

function Group({ entries, now, provider }: {
  entries: NotificationItem[];
  now: number;
  provider?: ActionProvider;
}) {
  const [expanded, setExpanded] = useState(false);
  return <section className="notif-group">
    {entries.length > 1 && (
      <button className="notif-fold" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "▾" : "▸"} {entries.length} alerts · {entries[0].app}
      </button>
    )}
    <AnimatePresence initial={false}>
      {(expanded ? entries : entries.slice(0, 1)).map((item) => (
        <div key={item.id}>
          <Row item={item} now={now} />
          {provider && <SourceControls item={item} provider={provider} />}
        </div>
      ))}
    </AnimatePresence>
  </section>;
}

/** The Notifications tab: session alerts with clear source identity and keyboard actions. */
export function NotificationsView({ provider = windowsActions }: { provider?: ActionProvider } = {}) {
  const t = useT().notifications;
  const items = useNotifications();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const empty = items.length === 0;
  useEffect(() => {
    if (empty) {
      setEditing(false);
      setQuery("");
    }
  }, [empty]);
  const visible = items.filter((item) => matchesNotification(item, query));
  useEffect(() => {
    if (!editing) return;
    agentKeyboard(true).catch(ignore);
    return () => { agentKeyboard(false).catch(ignore); };
  }, [editing]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (empty) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [empty]);

  if (empty) {
    return <div className="notif" onClick={(e) => e.stopPropagation()}>
      <FocusControls />
      <TgEmptyState icon={<BellIcon size={20} />} title={t.empty} hint={t.emptyHint} />
    </div>;
  }

  return (
    <div className="notif" onClick={(e) => e.stopPropagation()}>
      <FocusControls />
      <div className="notif-head">
        <input type="search" className="notif-search" aria-label={t.search} placeholder={t.search}
          value={query} onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} />
        <span className="notif-count">{t.count(visible.length)}</span>
        <TgConfirmButton
          className="notif-clear"
          label={t.clearAll}
          confirmLabel={t.clearConfirm}
          onConfirm={() => {
            notif.clearNotifications().catch(ignore);
          }}
        />
      </div>
      <div className="notif-list">
        {!visible.length && <span className="notif-count">{t.noMatches}</span>}
        {groupNotifications(visible).map(({ key, entries }) => (
          <Group key={key} entries={entries} now={now} provider={provider} />
        ))}
      </div>
    </div>
  );
}
