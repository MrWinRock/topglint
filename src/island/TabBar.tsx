import { useRef, type CSSProperties, type ReactNode } from "react";
import type { Tab } from "../machine/island-machine";
import { NotesIcon } from "../modules/notes/NotesView";
import { NoteIcon } from "../modules/media/icons";
import { ClipboardIcon } from "../modules/clipboard/icons";
import { BellIcon } from "../modules/notifications/icons";
import { SlidersIcon } from "../modules/controls/icons";
import { BatteryTabIcon } from "../modules/devices/icons";
import { TrayIcon } from "../modules/shelf/icons";
import { TimerIcon } from "../modules/timer/TimerViews";
import { CalendarIcon } from "../modules/calendar/CalendarViews";
import { WeatherTabIcon } from "../modules/weather/icons";
import { ToolsTabIcon } from "../modules/tools/ToolsView";
import { MirrorIcon } from "../modules/mirror/MirrorView";
import { AgentsIcon } from "../modules/agents/AgentsViews";
import { ProgressIcon } from "../modules/progress/ProgressView";
import { useT, type Messages } from "../i18n";
import { TAB_ACTION_WIDTH, wheelStep, tabWidth, visibleTabs, tabDestination } from "./tabs";
import { useIslandSettings } from "./settingsAction";

import "./tabs.css";

/** Height the tab bar adds on top of the open panel. */
export const TAB_BAR_HEIGHT = 32;
/** Keep the navigation anchored independently of each tool's content width. */
export { TAB_BAR_WIDTH } from "./tabs";

export function ClockIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function SettingsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}

/** Each tab's name and icon; home switches icon during playback while keeping a stable Home label. */
export function tabFace(id: Tab, labels: Messages["tabs"], hasMedia: boolean, size = 15): { label: string; icon: ReactNode } {
  switch (id) {
    case "home":
      return hasMedia
        ? { label: labels.home, icon: <NoteIcon size={size} /> }
        : { label: labels.home, icon: <ClockIcon size={size} /> };
    case "timer":
      return { label: labels.timer, icon: <TimerIcon size={size} /> };
    case "calendar":
      return { label: labels.calendar, icon: <CalendarIcon size={size} /> };
    case "weather":
      return { label: labels.weather, icon: <WeatherTabIcon size={size} /> };
    case "tools":
      return { label: labels.tools, icon: <ToolsTabIcon size={size} /> };
    case "agents":
      return { label: labels.agents, icon: <AgentsIcon size={size} /> };
    case "progress":
      return { label: labels.progress, icon: <ProgressIcon size={size} /> };
    case "controls":
      return { label: labels.controls, icon: <SlidersIcon size={size} /> };
    case "devices":
      return { label: labels.devices, icon: <BatteryTabIcon size={size} /> };
    case "performance":
      return {
        label: labels.performance,
        icon: (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 13h5l3-8 4 14 3-8 2 2h3" />
          </svg>
        ),
      };
    case "mirror":
      return { label: labels.mirror, icon: <MirrorIcon size={size} /> };
    case "notes":
      return { label: labels.notes, icon: <NotesIcon size={size} /> };
    case "notifications":
      return { label: labels.notifications, icon: <BellIcon size={size} /> };
    case "shelf":
      return { label: labels.shelf, icon: <TrayIcon size={size} /> };
    case "clipboard":
      return { label: labels.clipboard, icon: <ClipboardIcon size={size} /> };
  }
}

function formatBadge(n: number): string {
  return n > 99 ? "99+" : String(n);
}

interface TabBarProps {
  tab: Tab;
  hasMedia: boolean;
  mediaTitle?: string | null;
  counts: Partial<Record<Tab, number>>;
  badges?: Partial<Record<Tab, number>>;
  order: readonly string[];
  hidden: readonly string[];
  gridOpen: boolean;
  onToggleGrid(): void;
  onSelect(tab: Tab, focusEditor?: boolean): void;
}

export function TabBar({
  tab,
  hasMedia,
  mediaTitle,
  counts,
  badges,
  order,
  hidden,
  gridOpen,
  onToggleGrid,
  onSelect,
}: TabBarProps) {
  const openSettings = useIslandSettings();
  const labels = useT().tabs;
  const tabs = visibleTabs(order, hidden, tab);
  const width = tabWidth(tabs.length);
  const gesture = useRef({ last: -Infinity, distance: 0, moved: false });

  return (
    <div className="tabs" style={{ "--tab-width": `${width}px`, "--tab-action-width": `${TAB_ACTION_WIDTH}px` } as CSSProperties}>
      <div className="tab-list" role="tablist" aria-label="Island navigation"
        onWheel={event => {
          if (event.ctrlKey || event.metaKey) return;
          const direction = wheelStep(gesture.current, event);
          if (!direction || tabs.length < 2) return;
          const index = tabs.findIndex(t => t.id === tab);
          const next = tabDestination(direction > 0 ? "ArrowRight" : "ArrowLeft", index, tabs.length)!;
          if (event.currentTarget.contains(document.activeElement)) {
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
          }
          onSelect(tabs[next].id, false);
        }}>
        {tabs.map(({ id }, index) => {
          const { label, icon } = tabFace(id, labels, hasMedia, 16);
          const badge = id === "calendar" ? 0 : (badges?.[id] ?? counts[id] ?? 0);
          const selected = tab === id;
          const isHome = id === "home";
          const ariaLabel = isHome
            ? hasMedia
              ? mediaTitle
                ? `${label} — ${labels.playing}: ${mediaTitle}`
                : `${label} — ${labels.playing}`
              : `${label} — ${labels.clock}`
            : badge > 0
              ? `${label} (${formatBadge(badge)})`
              : label;

          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              aria-label={ariaLabel}
              title={ariaLabel}
              onKeyDown={(event) => {
                const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                if (!buttons?.length) return;
                const target = tabDestination(event.key, index, tabs.length);
                if (target === null) return;
                event.preventDefault();
                buttons[target]?.focus();
                onSelect(tabs[target].id, false);
              }}
              className={`tab ${selected ? "tab--active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(id);
              }}
            >
              <span className="tab-icon">{icon}</span>
              {badge > 0 && (
                <span aria-hidden="true" className={id === "agents" || id === "devices" ? "tab-dot tab-dot--urgent" : "tab-dot"} />
              )}
              {selected && <span className="tab-stroke" />}
            </button>
          );
        })}
      </div>

      <div className="tabs-trailing">
        <button type="button" className="tab tab--grid" title="All tools" aria-label="All tools"
          aria-expanded={gridOpen} onClick={e => { e.stopPropagation(); onToggleGrid(); }}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
            <rect x="1" y="1" width="7" height="7" rx="2"/><rect x="12" y="1" width="7" height="7" rx="2"/>
            <rect x="1" y="12" width="7" height="7" rx="2"/><rect x="12" y="12" width="7" height="7" rx="2"/>
          </svg>
        </button>
        <button
          type="button"
          className="tab tab--settings"
          aria-label={labels.settings}
          title={labels.settings}
          onClick={(e) => {
            e.stopPropagation();
            openSettings().catch(() => {});
          }}
        >
          <span className="tab-icon">
            <SettingsIcon size={16} />
          </span>
        </button>
      </div>
    </div>
  );
}

export function ToolGrid({ tab, hasMedia, order, hidden, counts, badges, onSelect }:
  Pick<TabBarProps, "tab" | "hasMedia" | "order" | "hidden" | "counts" | "badges" | "onSelect">) {
  const openSettings = useIslandSettings();
  const labels = useT().tabs;
  return (
    <div className="tool-grid" role="group" aria-label="All tools">
      {visibleTabs(order, hidden, tab).map(({id}) => {
        const { label, icon } = tabFace(id, labels, hasMedia, 21);
        const count = badges?.[id] ?? counts[id] ?? 0;
        return <button key={id} type="button" aria-current={id === tab ? "page" : undefined}
          onClick={e => { e.stopPropagation(); onSelect(id); }}>
          {icon}
          <span>{label}</span>
          {count > 0 && <b data-urgent={!!badges?.[id]}>{formatBadge(count)}</b>}
        </button>;
      })}
      <button type="button" onClick={e => { e.stopPropagation(); openSettings().catch(() => {}); }}>
        <SettingsIcon size={21} />
        <span>Settings</span>
      </button>
    </div>
  );
}
