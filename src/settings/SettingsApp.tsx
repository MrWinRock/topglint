import { TgSegmented, TgSwitch } from "../ui/primitives";
import { shellOpacity, themes, themeStyle } from "./theme";
import { ModuleManager } from "../modules/extensions/ModuleManager";
import { SettingsBackup } from "./backup";
import { Vista } from "./Vista";
import { DEFAULT_SETTINGS, type Theme } from "../ipc/settings";
import { matchesSection } from "./search";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, Reorder, useDragControls, useReducedMotion } from "motion/react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openLink } from "../ipc/notifications";
import { checkForUpdates, getUpdateStatus, installUpdate, onUpdateStatus, type UpdateStatus } from "../ipc/updates";
import { checkCalendarLink } from "../ipc/calendar";
import { searchWeatherCity, type CityHit } from "../ipc/weather";
import { connectAgent, getAgentsStatus, startAgentsPhone, stopAgentsPhone, type AgentsStatus, type ConnectedAgent, type HookStatus } from "../ipc/agents";
import type { PhoneLink } from "../ipc/shelf";
import { islandShortcutHeld, setShortcutRecording } from "../ipc/island";
import { better, hotkeyLabel, isSingleKey, pressed } from "./hotkey";
import { getHeldShortcut, getMonitors, SHORTCUTS, type Hotkey, type Monitor, type SavedEntry, type Settings, type Shortcut } from "../ipc/settings";
import { updateSettings, useSettings } from "./store";
import { localeOf, useLang, useT } from "../i18n";
import type { Tab } from "../machine/island-machine";
import { orderTabs, visibleTabs } from "../island/tabs";
import { useCapabilities } from "../ipc/capabilities";
import { tabFace } from "../island/TabBar";
import { NoteIcon, PauseIcon, SkipIcon } from "../modules/media/icons";

const ignore = () => {};
const REPO = "https://github.com/MrWinRock/topglint";

type Section = "appearance" | "general" | "tabs" | "calendar" | "weather" | "agents" | "launcher" | "media" | "notifications" | "clipboard" | "peeks" | "about";
type NavGroup = "desktop" | "tools" | "alerts" | "about";


interface SectionDef {
  id: Section;
  group: NavGroup;
  icon: ReactNode;
}

const SECTIONS: SectionDef[] = [
  { id: "general", group: "desktop", icon: <Icon d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 12h2m12 0h2M12 4v2m0 12v2M6.3 6.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4m-8.6 8.6-1.4 1.4" /> },
  { id: "appearance", group: "desktop", icon: <Icon d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H18c4.8 0 4-11.6-6-11.6ZM7 12h.3M10 8h.3M15 8h.3M18 11h.3" /> },
  { id: "tabs", group: "desktop", icon: <Icon d="M3 9.5h18M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2.5 2.2h3m2 0h3" /> },
  { id: "calendar", group: "tools", icon: <Icon d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5Zm-1.5 5h17M8 3.5v4m8-4v4" /> },
  { id: "weather", group: "tools", icon: <Icon d="M12 4v2M5.6 6.6l1.3 1.3M18.4 6.6l-1.3 1.3M8.5 19h8.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.9-1A3.4 3.4 0 0 0 8.5 19Z" /> },
  { id: "agents", group: "tools", icon: <Icon d="M12 3c.6 4.6 3.4 7.4 8 8-4.6.6-7.4 3.4-8 8-.6-4.6-3.4-7.4-8-8 4.6-.6 7.4-3.4 8-8Z" /> },
  { id: "launcher", group: "tools", icon: <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5" /> },
  { id: "media", group: "tools", icon: <Icon d="M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /> },
  { id: "clipboard", group: "tools", icon: <Icon d="M8.5 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1.5M9 4h6v3H9V4Z" /> },
  { id: "notifications", group: "alerts", icon: <Icon d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 20.5a2.2 2.2 0 0 0 4 0" /> },
  { id: "peeks", group: "alerts", icon: <Icon d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Zm9 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /> },
  { id: "about", group: "about", icon: <Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-5m0-3h.01" /> },
];

const NAV_GROUPS: readonly NavGroup[] = ["desktop", "tools", "alerts", "about"];

function Icon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Row({
  icon,
  title,
  description,
  children,
  disabled = false,
  stacked = false,
}: {
  icon?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  disabled?: boolean;
  stacked?: boolean;
}) {
  return (
    <div className={`row ${disabled ? "row--off" : ""} ${stacked ? "row--stacked" : ""}`}>
      {icon && <span className="row-icon"><Icon d={icon} /></span>}
      <div className="row-text">
        <div className="row-title">{title}</div>
        {description && <div className="row-desc">{description}</div>}
      </div>
      <div className="row-control">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange, label, disabled = false }: { on: boolean; onChange(on: boolean): void; label: string; disabled?: boolean }) {
  return <TgSwitch checked={on} onChange={onChange} label={label} disabled={disabled} />;
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="group">
      {title && <h2 className="group-title">{title}</h2>}
      <div className="group-body">{children}</div>
    </section>
  );
}

function useSave() {
  const [error, setError] = useState<string | null>(null);
  const save = (change: (s: Settings) => Settings) => {
    setError(null);
    updateSettings(change).catch((e) => setError(String(e)));
  };
  return { save, error, clearError: () => setError(null) };
}

const NO_HOTKEY: Hotkey = { ctrl: false, alt: false, shift: false, win: false, key: 0, label: "", double: false };

function ShortcutRecorder({ value, onChange, action = false }: { action?: boolean; value: Hotkey; onChange(hotkey: Hotkey): void }) {
  const messages = useT();
  const t = messages.settings.general;
  const names = { shift: "Shift", space: "Space", none: t.noShortcut, twice: t.twice };
  const [recording, setRecording] = useState(false);
  const [pending, setPending] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (!recording) return;
    if (!action) setShortcutRecording(true);
    let best: Hotkey | null = null;
    let alone = false;
    const down = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        setRecording(false);
        return;
      }
      if (e.repeat) return;
      const recorded = pressed(e, names);
      if (recorded.kind === "candidate") {
        best = better(best, recorded.hotkey);
        setPending(hotkeyLabel({ ...best, double: false }, names));
        setWarning(null);
      } else if (recorded.kind === "pending") {
        setPending(recorded.label);
      } else {
        alone = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      if (best) {
        if (action && isSingleKey(best)) setWarning(t.shortcutModifiers);
        else change.current(best);
        setRecording(false);
      } else {
        setWarning(alone ? t.shortcutAlone : t.shortcutModifiers);
        setPending("");
      }
      best = null;
      alone = false;
    };
    const leave = () => setRecording(false);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", leave);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", leave);
      if (!action) setShortcutRecording(false);
      setPending("");
    };
  }, [recording]);

  const key = `${value.ctrl}${value.alt}${value.shift}${value.win}${value.key}${value.double}`;
  useEffect(() => {
    if (action || !value.key) return;
    const timer = setTimeout(() => {
      islandShortcutHeld()
        .then((held) => setWarning(held ? null : t.shortcutTaken))
        .catch(ignore);
    }, 400);
    return () => clearTimeout(timer);
  }, [key]);

  return (
    <div className="hotkey-field">
      <div className="hotkey-row">
        <button
          type="button"
          className={`hotkey ${recording ? "hotkey--recording" : ""} ${value.key ? "" : "hotkey--none"}`}
          onClick={() => {
            setWarning(null);
            setRecording((r) => !r);
          }}
        >
          {recording ? pending || t.pressKeys : hotkeyLabel(value, names)}
        </button>
        {value.key !== 0 && !recording && (
          <button type="button" className="hotkey-clear" aria-label={t.clearShortcut} title={t.clearShortcut} onClick={() => onChange(NO_HOTKEY)}>
            ×
          </button>
        )}
      </div>
      {!action && isSingleKey(value) && !recording && (
        <div className="hotkey-double">
          <span>{t.pressTwice}</span>
          <Toggle label={t.pressTwice} on={value.double} onChange={(double) => onChange({ ...value, double })} />
        </div>
      )}
      {warning && <div className="hotkey-warning">{warning}</div>}
    </div>
  );
}

function IslandPreview({
  settings,
  liveOpacity,
}: {
  settings: Settings;
  liveOpacity: number;
}) {
  const messages = useT();
  const t = messages.settings.appearance;
  const g = settings.general;
  const [mode, setMode] = useState<"media" | "idle" | "agent" | "alert">("idle");
  const palette = themes[g.theme] ?? themes.midnight;
  const previewStyle = {
    ...themeStyle(g),
    "--preview-shell": palette.shell,
    // Match the 64% backing used by .island-clip at low opacity.
    "--preview-opacity": g.theme !== "glass" && liveOpacity < 70
      ? 0.64 + 0.36 * liveOpacity / 100
      : shellOpacity(g.theme, liveOpacity),
  } as React.CSSProperties;

  return (
    <section className="preview-stage" data-theme={g.theme} style={previewStyle}>
      <div className="preview-head">
        <div className="preview-caption">{palette.name}</div>
        <div className="preview-modes" role="group" aria-label={t.preview}>
          <button type="button" className={mode === "alert" ? "preview-mode-btn preview-mode-btn--on" : "preview-mode-btn"} aria-pressed={mode === "alert"} onClick={() => setMode("alert")}>Notification</button>
          <button
            type="button"
            aria-pressed={mode === "idle"}
            className={`preview-mode-btn ${mode === "idle" ? "preview-mode-btn--on" : ""}`}
            onClick={() => setMode("idle")}
          >
            {t.previewIdle}
          </button>
          <button
            type="button"
            aria-pressed={mode === "media"}
            className={`preview-mode-btn ${mode === "media" ? "preview-mode-btn--on" : ""}`}
            onClick={() => setMode("media")}
          >
            {messages.settings.sections.media}
          </button>
          <button
            type="button"
            aria-pressed={mode === "agent"}
            className={`preview-mode-btn ${mode === "agent" ? "preview-mode-btn--on" : ""}`}
            onClick={() => setMode("agent")}
          >
            {messages.settings.sections.agents}
          </button>
        </div>
      </div>

      <div className="preview-desktop-bar">
        <Vista />
        <div className={`preview-island ${mode === "idle" ? "preview-island--idle" : "preview-island--media"}`}>
          <div className="preview-island-bg" aria-hidden="true" />
          {mode === "idle" ? (
            <div className="preview-idle-body" style={{width:{minimal:88, compact:124, expanded:236}[g.displayMode]}}>
              {g.displayMode !== "minimal" && <span className="clock-weekday">{g.displayMode === "expanded" ? "Fri, Jan 1" : "Fri"}</span>}
              <span className="preview-clock">16:30</span>

            </div>
          ) : mode === "alert" ? (
            <div className="preview-agent-body"><strong style={{color:"var(--theme-color)"}}>Calendar</strong><div>Team meeting in 5 minutes</div></div>
          ) : mode === "agent" ? (
            <div className="preview-agent-body">
              <div className="preview-agent-top">
                <span className="preview-agent-name">Claude Code</span>
                <span className="preview-agent-pill">Needs approval</span>
              </div>
              <div className="preview-agent-cmd">npm test -- --run</div>
              <div className="preview-agent-actions" aria-hidden="true">
                <span className="preview-act preview-act--deny">Deny</span>
                <span className="preview-act preview-act--allow">Allow</span>
              </div>
            </div>
          ) : (
            <div className="preview-media-body">
              <div className="preview-player">
                <span className="preview-art" aria-hidden="true">
                  <NoteIcon size={15} />
                </span>
                <div className="preview-meta">
                  <span className="preview-track">Night Train</span>
                  <span className="preview-artist">June Park</span>
                </div>
                <div className="preview-controls" aria-hidden="true">
                  <SkipIcon size={12} back />
                  <span className="preview-play">
                    <PauseIcon size={11} />
                  </span>
                  <SkipIcon size={12} />
                </div>
              </div>
              <div className="preview-progress" aria-hidden="true">
                <span className="preview-time">1:42</span>
                <span className="preview-track-bar">
                  <span className="preview-track-fill" />
                </span>
                <span className="preview-time">3:58</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Appearance({
  navigate,
  settings,
  save,
}: {
  settings: Settings;
  save: ReturnType<typeof useSave>["save"];
  navigate(section: Section): void;
}) {
  const messages = useT();
  const t = messages.settings.appearance;
  const [draft, setDraft] = useState<Partial<Settings["general"]>>({});
  const g = {...settings.general, ...draft};
  const liveOpacity = g.opacity;
  const set = (patch: Partial<Settings["general"]>) => setDraft(old => ({...old, ...patch}));
  const defaults = DEFAULT_SETTINGS.general;
  const accent = g.accent || themes[g.theme].accent;

  return (
    <>
      <IslandPreview settings={{...settings, general:g}} liveOpacity={liveOpacity} />
      <div className="finish-controls">
        <h1 className="page-title">{messages.settings.sections.appearance}</h1>
        <Group>
          <Row title="Display mode" description={{minimal:"Clock only between alerts and activities.",compact:"Show the clock with your idle widgets.",expanded:"Show the date alongside the clock and idle widgets."}[g.displayMode]}>
            <TgSegmented radio label="Display mode" value={g.displayMode} onChange={displayMode => set({displayMode})}
              options={[{value:"minimal",label:"Minimal"},{value:"compact",label:"Compact"},{value:"expanded",label:"Expanded"}]} />
          </Row>
        </Group>
        <h2 className="group-title">{t.theme}</h2>
        <section className="theme-presets" aria-label={t.theme}>
          {(Object.keys(themes) as Theme[]).map((id) => (
            <button key={id} type="button" aria-pressed={id === g.theme} onClick={() => set({ theme: id })}>
              <span className="theme-swatch" data-theme={id} style={{ backgroundColor: themes[id].shell, color: themes[id].accent }}>
                <svg viewBox="0 0 80 34" width="100%" height="100%" aria-hidden="true">
                  <circle cx="54" cy="13" r="7" fill="currentColor"/>
                  <path d="M0 28 23 9 45 24 65 14 80 24V34H0Z" fill="currentColor" opacity=".42"/>
                  <path d="M0 17 25 26 38 22 56 29 80 18V34H0Z" fill="currentColor" opacity=".78"/>
                </svg>
              </span>
              <span className="theme-swatch-name">{themes[id].name}</span>
              {id === g.theme && <span className="theme-check"><Icon d="m5 12 5 5L20 7" /></span>}
            </button>
          ))}
        </section>

        <Group>
          <Row title={t.accent}>
            <div className="accent-control">
              {g.accent && (
                <button type="button" className="link" onClick={() => set({ accent: "" })}>
                  {t.accentReset}
                </button>
              )}
              <label className="accent-picker">
                <input
                  type="color"
                  aria-label={t.accent}
                  defaultValue={accent}
                  key={accent}
                  ref={(input) => {
                    if (input) input.onchange = () => set({ accent: input.value });
                  }}
                />
                <span>{accent.toUpperCase()}</span>
              </label>
            </div>
          </Row>
          <Row title={t.opacity} description={g.theme === "glass" ? t.glassOpacityHint : liveOpacity < 40 ? t.opacityLowHint : undefined}>
            <div className="island-opacity">
              <input
                className="range"
                type="range"
                aria-label={t.opacity}
                aria-valuetext={liveOpacity + "%"}
                min={0}
                max={100}
                step={1}
                value={liveOpacity}
                style={{ "--fill": liveOpacity + "%" } as React.CSSProperties}
                onChange={(e) => set({opacity:e.target.valueAsNumber})}
              />
              <output>{liveOpacity}%</output>
            </div>
          </Row>
          <Row title={t.fps} description={t.fpsHint}>
            <TgSegmented radio label={t.fps} value={String(g.mediaFps)}
              options={[30, 60, 120].map((n) => ({ value: String(n), label: n + " FPS" }))}
              onChange={(v) => set({ mediaFps: Number(v) as typeof g.mediaFps })}
            />
          </Row>
        </Group>

        <button
          type="button"
          className="tg-btn"
          onClick={() => {
            set({
              displayMode: defaults.displayMode,
              theme: defaults.theme,
              accent: defaults.accent,
              opacity: defaults.opacity,
              mediaFps: defaults.mediaFps,
            });
          }}
        >
          <Icon d="M4 10a8 8 0 1 1 1 7M4 4v6h6" /> {t.reset}
        </button>
        <button className="tg-btn tg-btn--primary" disabled={!Object.keys(draft).length} onClick={() => {
          save(s => ({...s, general:{...s.general,...draft}}));
          setDraft({});
        }}>Apply</button>
        <button className="tg-btn" disabled={!Object.keys(draft).length} onClick={() => setDraft({})}>Discard</button>
        <details className="settings-summary">
          <summary>Configuration summary</summary>
          {([
            ["media", g.mediaFps + " FPS"],
            ["agents", settings.agents.approve ? "Approve" : "Watch"],
            ["tabs", messages.tabs.timer + (settings.tabs.hidden.includes("timer") ? " off" : " on")],
            ["calendar", String(settings.calendar.links.length) + " feeds"],
            ["general", messages.settings.general.motions[g.motion]],
          ] as const).map(([id, value]) => (
            <button type="button" key={id} onClick={() => navigate(id)}>
              {messages.settings.sections[id]}<span>{value}</span>
            </button>
          ))}
        </details>
      </div>
    </>
  );
}

function General({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const [warning, setWarning] = useState<number | null>(null);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  useEffect(() => {
    const refresh = () => getMonitors().then(setMonitors).catch(ignore);
    const stop = listen("system://monitors", refresh);
    void refresh();
    return () => { void stop.then(fn => fn()).catch(ignore); };
  }, []);
  const messages = useT();
  const t = messages.settings.general;
  const w = messages.workflow;
  const g = settings.general;
  const set = (patch: Partial<Settings["general"]>) => save((s) => ({ ...s, general: { ...s.general, ...patch } }));
  return (
    <>
      <Group>
        <Row icon="M12 2v10M6 5a9 9 0 1 0 12 0" title={t.startup} description={t.startupHint}>
          <Toggle label={t.startupLabel} on={g.startWithWindows} onChange={(on) => set({ startWithWindows: on })} />
        </Row>
        <Row icon="M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3m-4 0h8" title={t.screen} description={t.screenHint}>
          <select aria-label={t.screen} className="tg-select" value={monitors.find(m => m.name === g.screen)?.id ?? g.screen ?? ""} onChange={(e) => set({ screen: e.target.value || null })}>
            <option value="">{t.primaryScreen}</option>
            {g.screen && !monitors.some(m => m.name === g.screen || m.id === g.screen) && <option value={g.screen}>Disconnected (using primary)</option>}
            {monitors.map((m) => (
              <option key={m.id ?? m.name} value={m.id ?? m.name}>
                {m.primary ? t.primary : ""}
                {m.width} × {m.height} ({m.name.replace(/^\\\\\.\\/, "")})
              </option>
            ))}
          </select>
        </Row>
        <Row icon="M14 4H3v11h5M9 9h12v10H9zM4 20l2 2m-2-2 2-2" title={w.followScreen} description={w.followScreenHint}>
          <Toggle label={w.followScreen} on={g.followActiveWindow} onChange={(on) => set({ followActiveWindow: on })} />
        </Row>
      </Group>
      {monitors.length > 0 && (
        <Group title={w.screenAnchor}>
          {monitors.map((m) => (
            <Row key={m.name} title={`${m.primary ? t.primary : ""}${m.width} × ${m.height}`}>
              <div className="anchor-choices" role="group" aria-label={w.screenAnchor + " " + m.name}>
                {(["left", "center", "right"] as const).map(anchor => (
                  <button type="button" key={anchor} title={w[anchor]} aria-label={w[anchor]}
                    aria-pressed={(g.screenAnchors[m.id ?? m.name] ?? g.screenAnchors[m.name] ?? "center") === anchor}
                    onClick={() => save(s => ({ ...s, general: { ...s.general,
                      screenAnchors: { ...s.general.screenAnchors, [m.id ?? m.name]: anchor },
                    } }))}>
                    <span data-position={anchor} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </Row>
          ))}
        </Group>
      )}
      <Group title={t.behaviour}>
        <Row icon="M4 3l16 8-7 2-3 7Z" title={t.hover} description={t.hoverHint}>
          <Toggle label={t.hover} on={g.openOnHover} onChange={(on) => set({ openOnHover: on })} />
        </Row>
        <Row icon="M4 4l13 6-6 2-2 6ZM16 16l5 5M4 12v8h8" title={t.passThrough} description={t.passThroughHint}>
          <Toggle label={t.passThrough} on={g.passThrough} onChange={(on) => set({ passThrough: on })} />
        </Row>
        <Row icon="M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M7 15h10" title={t.islandShortcut} description={t.islandShortcutHint}>
          <ShortcutRecorder value={g.islandShortcut} onChange={(islandShortcut) => set({ islandShortcut })} />
        </Row>
        <Row title="Open notes"><ShortcutRecorder action value={g.notesShortcut} onChange={notesShortcut => set({ notesShortcut })} /></Row>
        <Row title="Start Pomodoro"><ShortcutRecorder action value={g.pomodoroShortcut} onChange={pomodoroShortcut => set({ pomodoroShortcut })} /></Row>
        <Row title="Global shortcuts" description={`Launcher ${settings.launcher.enabled ? settings.launcher.shortcut : "off"} · Mute Ctrl+Alt+M · Agent review Ctrl+Alt+Shift+A`}>
          <button className="tg-btn" onClick={() => set({ islandShortcut: DEFAULT_SETTINGS.general.islandShortcut, notesShortcut: NO_HOTKEY, pomodoroShortcut: NO_HOTKEY })}>Reset bindings</button>
        </Row>
        <Row title="Battery saver" description="Reduce motion and background sampling. Auto follows battery power.">
          <TgSegmented radio label="Battery saver" value={g.powerSaver} onChange={powerSaver => set({powerSaver})}
            options={[{value:"auto", label:"Auto"}, {value:"on", label:"On"}, {value:"off", label:"Off"}]} />
        </Row>
        <Row title="Device battery warning" description="Set to zero to disable warnings.">
          <input aria-label="Device battery warning" className="range" type="range" min={0} max={100}
            value={warning ?? g.batteryWarning}
            style={{"--fill": (warning ?? g.batteryWarning) + "%"} as React.CSSProperties}
            onChange={e => setWarning(e.target.valueAsNumber)}
            ref={input => {
              if (input) input.onchange = () => {
                set({batteryWarning: input.valueAsNumber});
                setWarning(null);
              };
            }}
          /> {warning ?? g.batteryWarning}%
        </Row>
        <Row icon="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" title={t.fullscreen} description={t.fullscreenHint}>
          <Toggle label={t.fullscreen} on={g.hideInFullscreen} onChange={(on) => set({ hideInFullscreen: on })} />
        </Row>
        <Row icon="M3 7h10M6 12h13M3 17h8M16 16l5-4-5-4" title={t.motion} description={t.motionHint}>
          <TgSegmented radio label={t.motion} value={g.motion}
            onChange={(motion) => set({ motion })}
            options={[
              { value: "system", label: t.motions.system },
              { value: "reduced", label: t.motions.reduced },
              { value: "full", label: t.motions.full },
            ]}
          />
        </Row>
      </Group>
    </>
  );
}

function Grip() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {[6, 12, 18].map((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
    </svg>
  );
}

function SortableTab({
  id,
  on,
  onToggle,
  onStart,
  onEnd,
}: {
  id: Tab;
  on: boolean;
  onToggle(next: boolean): void;
  onStart(): void;
  onEnd(): void;
}) {
  const controls = useDragControls();
  const messages = useT();
  const t = messages.settings.tabs;
  const { label, icon } = tabFace(id, messages.tabs, false, 15);
  return (
    <Reorder.Item
      value={id}
      className="tab-row"
      id={`tab-row-${id}`}
      aria-label={label}
      aria-describedby="tab-order-hint"
      dragListener={false}
      dragControls={controls}
      onDragStart={onStart}
      onDragEnd={onEnd}
      whileDrag={{ backgroundColor: "var(--theme-active)", boxShadow: "0 8px 20px rgba(0, 0, 0, 0.45)", zIndex: 1 }}
    >
      <span className="tab-row-grip" title={t.drag} onPointerDown={(event) => controls.start(event)}>
        <Grip />
      </span>
      <span className={on ? "tab-row-icon" : "tab-row-icon tab-row-icon--off"}>{icon}</span>
      <div className="row-text">
        <div className="row-title">{label}</div>
      </div>
      <span className={on ? "tab-placement tab-placement--primary" : "tab-placement tab-placement--hidden"}>{on ? t.inBar : t.hidden}</span>
      <Toggle label={t.show(label)} on={on} onChange={onToggle} />
    </Reorder.Item>
  );
}

function Tabs({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const messages = useT();
  const t = messages.settings.tabs;
  const { performance } = useCapabilities();
  const saved = settings.tabs.order.join();
  const arrange = () => orderTabs(settings.tabs.order)
    .map((def) => def.id)
    .filter((id) => id !== "home" && (id !== "performance" || performance));
  const [order, setOrder] = useState<Tab[]>(arrange);
  const dragging = useRef(false);
  const pending = useRef<Tab[] | null>(null);
  useEffect(() => setOrder(arrange()), [saved, performance]);
  const hidden = settings.tabs.hidden;
  const effectiveHidden = performance ? hidden : [...hidden, "performance"];
  const preview = visibleTabs(order, effectiveHidden);

  const commit = (next: Tab[]) =>
    save((s) => {
      const nextOrder = ["home", ...next];
      const unavailable = s.tabs.order.filter((id) => !nextOrder.includes(id));
      return { ...s, tabs: { ...s.tabs, order: [...nextOrder, ...unavailable] } };
    });
  const reorder = (next: Tab[]) => {
    setOrder(next);
    if (dragging.current) pending.current = next;
    else commit(next);
  };
  const finish = () => {
    dragging.current = false;
    if (pending.current) commit(pending.current);
    pending.current = null;
  };
  const show = (id: Tab, on: boolean) =>
    save((s) => {
      const others = s.tabs.hidden.filter((h) => h !== id);
      return { ...s, tabs: { ...s.tabs, hidden: on ? others : [...others, id] } };
    });

  return (
    <>
      <div className="tab-bar-preview" aria-label={t.previewBar}>
        <div className="tab-bar-preview-caption">{t.previewBar}</div>
        <div className="tab-bar-preview-strip">
          {preview.map(({ id }, idx) => {
            const { label, icon } = tabFace(id, messages.tabs, false, 16);
            return (
              <button type="button" key={id} title={label} aria-label={label}
                className={idx === 0 ? "tab-bar-preview-item tab-bar-preview-item--on" : "tab-bar-preview-item"}
                onClick={() => {
                  const row = document.getElementById("tab-row-" + id);
                  row?.scrollIntoView({ block: "nearest" });
                  (row?.querySelector<HTMLElement>('[role="switch"]') ?? row)?.focus({ preventScroll: true });
                }}>
                {icon}
              </button>
            );
          })}
        </div>
      </div>

      <p className="tab-hint" id="tab-order-hint">{t.hint}</p>

      <Group>
        <div className="tab-row tab-row--fixed" id="tab-row-home" tabIndex={-1}>
          <span className="tab-row-grip" />
          <span className="tab-row-icon">{tabFace("home", messages.tabs, false, 15).icon}</span>
          <div className="row-text">
            <div className="row-title">{t.home}</div>
            <div className="row-desc">{t.homeHint}</div>
          </div>
          <span className="tab-placement tab-placement--primary">{t.inBar}</span>
        </div>
        <Reorder.Group axis="y" values={order} onReorder={reorder} className="settings-tab-list">
          {order.map((id) => (
            <SortableTab
              key={id}
              id={id}
              on={!hidden.includes(id)}
              onToggle={(next) => show(id, next)}
              onStart={() => { dragging.current = true; }}
              onEnd={finish}
            />
          ))}
        </Reorder.Group>
      </Group>
      <ModuleManager hidden={hidden.includes("tools")} enable={() => show("tools", true)} />
      {performance && settings.performance.pin && (
        <div className="tab-pin-clear">
          <button type="button" className="tg-btn" onClick={() => save((s) => ({ ...s, performance: { pin: null } }))}>
            {messages.performance.clearPin}
          </button>
        </div>
      )}
    </>
  );
}

function linkLabel(link: string): string {
  let host = "";
  try {
    host = new URL(link.replace(/^webcal:/i, "https:")).hostname;
  } catch {
    return "…";
  }
  const name = host.includes("google.") ? "Google" : host.includes("outlook.") || host.includes("office365.") ? "Outlook" : host.includes("icloud.") ? "iCloud" : host;
  const end = link.replace(/\.ics$/i, "").slice(-4);
  return `${name} · …${end}`;
}

function CalendarLinkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

function Calendar({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const t = useT().settings.calendar;
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const links = settings.calendar.links;
  const add = () => {
    const value = link.trim();
    if (!value || busy) return;
    if (links.includes(value)) {
      setMessage({ ok: false, text: t.already });
      return;
    }
    setBusy(true);
    setMessage(null);
    checkCalendarLink(value)
      .then((check) => {
        save((s) => ({ ...s, calendar: { ...s.calendar, links: [...s.calendar.links, value] } }));
        setLink("");
        setMessage({ ok: true, text: t.added(check.name, check.upcoming) });
      })
      .catch((e) => setMessage({ ok: false, text: t.failed(String(e)) }))
      .finally(() => setBusy(false));
  };
  const remove = (gone: string) => save((s) => ({ ...s, calendar: { ...s.calendar, links: s.calendar.links.filter((l) => l !== gone) } }));
  return (
    <>
      <Group>
        <Row title={t.links} description={t.linksHint} stacked>
          <div className="cal-add">
            <input
              className="input"
              aria-label={t.links}
              value={link}
              placeholder={t.placeholder}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") add();
              }}
            />
            <button type="button" className="tg-btn tg-btn--primary" disabled={busy || !link.trim()} onClick={add}>
              {busy ? t.checking : t.add}
            </button>
          </div>
          {message && <div className={`cal-message ${message.ok ? "" : "cal-message--error"}`} role="status">{message.text}</div>}
          {links.length > 0 && (
            <div className="cal-links">
              {links.map((l) => (
                <div key={l} className="cal-link">
                  <span className="cal-link-name">
                    <CalendarLinkIcon />
                    <span>{linkLabel(l)}</span>
                  </span>
                  <button type="button" className="cal-link-remove" onClick={() => remove(l)}>
                    {t.remove}
                  </button>
                </div>
              ))}
            </div>
          )}
        </Row>
        <Row title={t.remind} description={t.remindHint}>
          <TgSegmented radio label={t.remind} value={String(settings.calendar.remindMinutes)}
            onChange={(v) => save((s) => ({ ...s, calendar: { ...s.calendar, remindMinutes: Number(v) } }))}
            options={["5", "10", "15", "30"].map((v) => ({ value: v, label: t.minutes(Number(v)) }))}
          />
        </Row>
        <Row title={t.weekStart} description={t.weekStartHint}>
          <TgSegmented radio label={t.weekStart} value={settings.calendar.weekStart}
            onChange={(weekStart) => save((s) => ({ ...s, calendar: { ...s.calendar, weekStart } }))}
            options={[
              { value: "monday", label: t.monday },
              { value: "sunday", label: t.sunday },
            ]}
          />
        </Row>
        <Row title={t.showWeekNumbers} description={t.showWeekNumbersHint}>
          <Toggle
            label={t.showWeekNumbers}
            on={settings.calendar.showWeekNumbers}
            onChange={(showWeekNumbers) => save((s) => ({ ...s, calendar: { ...s.calendar, showWeekNumbers } }))}
          />
        </Row>
      </Group>
      <Group title={t.how}>
        <div className="cal-help">
          <p>{t.google}</p>
          <p>{t.outlook}</p>
          <p>{t.icloud}</p>
          <p className="cal-help-secret">{t.secret}</p>
        </div>
      </Group>
    </>
  );
}

function Weather({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const messages = useT();
  const t = messages.settings.weather;
  const saveLabel = messages.workflow.save;
  const w = settings.weather;
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<CityHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      return;
    }
    let live = true;
    setSearching(true);
    const timer = setTimeout(() => {
      searchWeatherCity(trimmed)
        .then((res) => live && setHits(res))
        .catch(() => live && setHits([]))
        .finally(() => live && setSearching(false));
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);

  const pick = (city: CityHit | null) => {
    setQuery("");
    setHits([]);
    save((s) => ({
      ...s,
      weather: {
        ...s.weather,
        location: city ? city.name : "",
        latitude: city ? city.latitude : null,
        longitude: city ? city.longitude : null,
      },
    }));
  };

  return (
    <Group>
      <Row title={t.location} description={`${w.location || t.currentAuto} — ${t.locationHint}`} stacked>
        <div className="cal-add">
          <input
            className="input"
            aria-label={t.location}
            value={query}
            placeholder={t.searchPlaceholder}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
          />
          {w.location && (
            <button type="button" className="tg-btn" onClick={() => pick(null)}>
              {t.auto}
            </button>
          )}
        </div>
        {searching && <div className="cal-message">…</div>}
        {hits.length > 0 && (
          <div className="cal-links">
            {hits.map((city) => (
              <div key={`${city.latitude}-${city.longitude}-${city.name}`} className="cal-link">
                <span className="cal-link-name">
                  {city.name}
                  {[city.region, city.country].filter(Boolean).length > 0
                    ? ` · ${[city.region, city.country].filter(Boolean).join(", ")}`
                    : ""}
                </span>
                <button type="button" className="link" onClick={() => pick(city)}>
                  {saveLabel}
                </button>
              </div>
            ))}
          </div>
        )}
      </Row>
      <Row title={t.unit} description={t.unitHint}>
        <TgSegmented radio label={t.unit} value={w.unit}
          onChange={(unit) => save((s) => ({ ...s, weather: { ...s.weather, unit } }))}
          options={[
            { value: "celsius", label: t.celsius },
            { value: "fahrenheit", label: t.fahrenheit },
          ]}
        />
      </Row>
      <Row title={t.showInIdle} description={t.showInIdleHint}>
        <Toggle
          label={t.showInIdleLabel}
          on={w.showInIdle}
          onChange={(showInIdle) => save((s) => ({ ...s, weather: { ...s.weather, showInIdle } }))}
        />
      </Row>
    </Group>
  );
}

function Agents({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const messages = useT();
  const t = messages.settings.agents;
  const w = messages.workflow;
  const [status, setStatus] = useState<AgentsStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getAgentsStatus().then(setStatus).catch(ignore);
  }, []);
  const claude = status?.claude;
  const codex = status?.codex;
  const antigravity = status?.antigravity;
  const opencode = status?.opencode;
  const change = (agent: ConnectedAgent, on: boolean) => {
    setBusy(true);
    setError(null);
    if (agent === "claude" && !settings.agents.claudeAsked) save((s) => ({ ...s, agents: { ...s.agents, claudeAsked: true } }));
    connectAgent(agent, on)
      .then(setStatus)
      .catch((e) => setError(String(e)))
      .finally(() => setBusy(false));
  };
  const unusable = (s: HookStatus | undefined) => !s || s === "missing" || s === "unreadable";
  const claudeNote = claude === "missing" ? t.missing : claude === "unreadable" ? t.unreadable : claude === "on" ? t.restart : null;
  const codexNote = codex === "missing" ? t.codexMissing : codex === "unreadable" ? t.unreadable : null;
  const antigravityNote = antigravity === "missing" ? t.antigravityMissing : antigravity === "unreadable" ? t.unreadable : null;
  const phoneAvailable = claude === "on" || codex === "on" || antigravity === "on";
  const any = phoneAvailable || opencode === "on";
  return (
    <>
      <Group>
        <Row
          title={t.claude}
          description={
            <>
              {t.claudeHint}
              {claudeNote && <span className="agents-note">{claudeNote}</span>}
            </>
          }
          disabled={unusable(claude)}
        >
          <Toggle on={claude === "on"} onChange={(on) => change("claude", on)} label={t.claude} disabled={busy || unusable(claude)} />
        </Row>
        <Row
          title={t.codex}
          description={
            <>
              {t.codexHint}
              {codexNote && <span className="agents-note">{codexNote}</span>}
            </>
          }
          disabled={unusable(codex)}
        >
          <Toggle on={codex === "on"} onChange={(on) => change("codex", on)} label={t.codex} disabled={busy || unusable(codex)} />
        </Row>
        <Row
          title={t.antigravity}
          description={
            <>
              {t.antigravityHint}
              {antigravityNote && <span className="agents-note">{antigravityNote}</span>}
            </>
          }
          disabled={unusable(antigravity)}
        >
          <Toggle on={antigravity === "on"} onChange={(on) => change("antigravity", on)} label={t.antigravity} disabled={busy || unusable(antigravity)} />
        </Row>
        <Row
          title="OpenCode"
          description={
            <>
              {w.opencodeHint}
              {unusable(opencode) && opencode && <span className="agents-note">{opencode === "missing" ? w.opencodeMissing : t.unreadable}</span>}
            </>
          }
          disabled={unusable(opencode)}
        >
          <Toggle on={opencode === "on"} onChange={(on) => change("opencode", on)} label="OpenCode" disabled={busy || unusable(opencode)} />
        </Row>
        <Row title={t.orca} description={t.orcaHint}>
          <Toggle on={settings.agents.orca} onChange={(orca) => save((s) => ({ ...s, agents: { ...s.agents, orca } }))} label={t.orca} />
        </Row>
        {error && <div className="agents-note agents-note--error agents-error" role="alert">{t.failed(error)}</div>}
      </Group>
      <Group>
        <Row title={t.approve} description={t.approveHint} disabled={!any}>
          <Toggle
            on={settings.agents.approve}
            onChange={(approve) => save((s) => ({ ...s, agents: { ...s.agents, approve } }))}
            label={t.approve}
            disabled={!any}
          />
        </Row>
        <Row title={t.sound} description={t.soundHint}>
          <Toggle on={settings.agents.sound} onChange={(sound) => save((s) => ({ ...s, agents: { ...s.agents, sound } }))} label={t.sound} />
        </Row>
        <Row title={t.usage} description={t.usageHint}>
          <Toggle on={settings.agents.usage} onChange={(usage) => save((s) => ({ ...s, agents: { ...s.agents, usage } }))} label={t.usage} />
        </Row>
      </Group>
      <Group>
        <Row title={t.phone} description={t.phoneHint} stacked disabled={!phoneAvailable}>
          <PhonePairing disabled={!phoneAvailable} />
        </Row>
      </Group>
      <Group>
        <div className="cal-help">
          <p>{t.open}</p>
          <p>{w.reviewShortcut}</p>
          <p>{t.launchHow}</p>
          <p>{t.privacy}</p>
        </div>
      </Group>
    </>
  );
}

function PhonePairing({ disabled }: { disabled: boolean }) {
  const t = useT().settings.agents;
  const [link, setLink] = useState<PhoneLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const show = () => {
    setError(null);
    startAgentsPhone()
      .then(setLink)
      .catch((e) => setError(String(e)));
  };
  const stop = () => {
    stopAgentsPhone().catch(ignore);
    setLink(null);
  };
  if (!link)
    return (
      <div className="phone-pair">
        <button type="button" className="tg-btn tg-btn--primary" disabled={disabled} onClick={show}>
          {t.phoneShow}
        </button>
        {error && <div className="agents-note agents-note--error" role="alert">{error}</div>}
      </div>
    );
  return (
    <div className="phone-pair">
      <svg className="phone-qr" viewBox={`-2 -2 ${link.qrSize + 4} ${link.qrSize + 4}`} role="img" aria-label="QR code">
        <rect x="-2" y="-2" width={link.qrSize + 4} height={link.qrSize + 4} fill="#fff" />
        <path d={link.qrPath} fill="#000" />
      </svg>
      <div className="phone-side">
        <code className="phone-url">{link.url}</code>
        <p>{t.phoneOpen}</p>
        <button type="button" className="tg-btn" onClick={stop}>
          {t.phoneStop}
        </button>
      </div>
    </div>
  );
}

function SavedEntries({ entries, onChange, snippets = false }: { entries: SavedEntry[]; onChange(entries: SavedEntry[]): void; snippets?: boolean }) {
  const t = useT().workflow;
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [invalid, setInvalid] = useState(false);
  const reset = () => {
    setName("");
    setValue("");
    setEditing(null);
    setInvalid(false);
  };
  return (
    <Group title={snippets ? t.snippets : t.quicklinks}>
      <Row title={snippets ? t.snippetText : t.destination} description={snippets ? t.snippetsHint : t.quicklinksHint} stacked>
        <form
          className="saved-entry-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim() || !value.trim()) return;
            if (!snippets && !/^(https?:\/\/[^\s]+|[a-z]:[\\/].*|\\\\[^\\]+\\.+)$/i.test(value.trim())) {
              setInvalid(true);
              return;
            }
            const entry = { name: name.trim(), value: snippets ? value : value.trim() };
            onChange(editing === null ? [...entries, entry] : entries.map((saved, i) => (i === editing ? entry : saved)));
            reset();
          }}
        >
          <input className="input" aria-label={t.name} placeholder={t.name} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          {snippets ? (
            <textarea className="input" aria-label={t.snippetText} placeholder={t.snippetText} value={value} maxLength={16384} rows={3} required onChange={(e) => setValue(e.target.value)} />
          ) : (
            <input className="input" aria-label={t.destination} placeholder={t.destination} value={value} maxLength={4096} required onChange={(e) => { setValue(e.target.value); setInvalid(false); }} />
          )}
          {invalid && <span className="warn" role="alert">{t.invalidTarget}</span>}
          <div className="saved-entry-actions">
            <button className="tg-btn" type="submit">{editing === null ? t.add : t.save}</button>
            {editing !== null && <button className="link" type="button" onClick={reset}>{t.cancel}</button>}
          </div>
        </form>
      </Row>
      {entries.map((entry, i) => (
        <Row key={`${entry.name}:${entry.value}:${i}`} title={entry.name} description={snippets ? undefined : <span className="saved-destination">{entry.value}</span>}>
          <div className="saved-entry-actions">
            <button type="button" className="link" onClick={() => { setEditing(i); setName(entry.name); setValue(entry.value); setInvalid(false); }}>{t.edit}</button>
            <button type="button" className="cal-link-remove" onClick={() => { onChange(entries.filter((_, index) => index !== i)); reset(); }}>{t.remove}</button>
          </div>
        </Row>
      ))}
    </Group>
  );
}

function Launcher({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const messages = useT();
  const t = messages.settings.launcher;
  const label = messages.shortcut;
  const l = settings.launcher;
  const [held, setHeld] = useState<Shortcut | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => getHeldShortcut().then(setHeld).catch(ignore), 250);
    return () => clearTimeout(timer);
  }, [l.enabled, l.shortcut]);
  const set = (patch: Partial<Settings["launcher"]>) => save((s) => ({ ...s, launcher: { ...s.launcher, ...patch } }));
  const taken = l.enabled && held !== l.shortcut;
  return (
    <>
      <Group>
        <Row title={t.launcher} description={t.launcherHint}>
          <Toggle label={t.launcher} on={l.enabled} onChange={(on) => set({ enabled: on })} />
        </Row>
        <Row
          title={t.shortcut}
          stacked
          disabled={!l.enabled}
          description={
            taken ? (
              <span className="warn">
                {t.taken(label(l.shortcut))}
                {held ? t.takenUsing(label(held)) : t.takenNone}
              </span>
            ) : (
              t.shortcutHint
            )
          }
        >
          <TgSegmented radio label={t.shortcut} value={l.shortcut} disabled={!l.enabled} onChange={(shortcut) => set({ shortcut })} options={SHORTCUTS.map((s) => ({ value: s, label: label(s) }))} />
        </Row>
      </Group>
      <Group title={t.files}>
        <Row title={t.indexFiles} disabled={!l.enabled} description={t.indexFilesHint}>
          <Toggle label={t.indexFiles} on={l.indexFiles} disabled={!l.enabled} onChange={(on) => set({ indexFiles: on })} />
        </Row>
      </Group>
      <SavedEntries entries={l.quicklinks} onChange={(quicklinks) => set({ quicklinks })} />
    </>
  );
}

function Media({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const t = useT().settings.media;
  const lang = useLang();
  const m = settings.media;
  const set = (patch: Partial<Settings["media"]>) => save((s) => ({ ...s, media: { ...s.media, ...patch } }));
  const seconds = (m.lyricsOffsetMs / 1000).toLocaleString(localeOf(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });
  return (
    <Group>
      <Row title={t.lyrics} description={t.lyricsHint}>
        <Toggle label={t.lyrics} on={m.lyrics} onChange={(on) => set({ lyrics: on })} />
      </Row>
      <Row title={t.netease} disabled={!m.lyrics} description={t.neteaseHint}>
        <Toggle label={t.neteaseLabel} on={m.netease} disabled={!m.lyrics} onChange={(on) => set({ netease: on })} />
      </Row>
      <Row title={t.offset} disabled={!m.lyrics} description={t.offsetHint}>
        <div className="offset">
          <input
            className="range"
            type="range"
            aria-label={t.offset}
            aria-valuetext={m.lyricsOffsetMs === 0 ? "0 s" : `${seconds} s`}
            min={-2000}
            max={2000}
            step={100}
            value={m.lyricsOffsetMs}
            disabled={!m.lyrics}
            style={{ "--fill": `${((m.lyricsOffsetMs + 2000) / 4000) * 100}%` } as React.CSSProperties}
            onChange={(e) => set({ lyricsOffsetMs: Number(e.target.value) })}
          />
          <span className="offset-value">{m.lyricsOffsetMs === 0 ? "0 s" : `${seconds} s`}</span>
          {m.lyricsOffsetMs !== 0 && (
            <button type="button" className="link" onClick={() => set({ lyricsOffsetMs: 0 })}>
              {t.reset}
            </button>
          )}
        </div>
      </Row>
    </Group>
  );
}

function Notifications({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const messages = useT();
  const t = messages.settings.notifications;
  const w = messages.workflow;
  const n = settings.notifications;
  const set = (patch: Partial<Settings["notifications"]>) => save((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }));
  return (
    <Group>
      <Row title={t.enabled} description={t.enabledHint}>
        <Toggle label={t.enabled} on={n.enabled} onChange={(on) => set({ enabled: on })} />
      </Row>
      <Row title={t.peek} disabled={!n.enabled} description={t.peekHint}>
        <Toggle label={t.peekLabel} on={n.peek} disabled={!n.enabled} onChange={(on) => set({ peek: on })} />
      </Row>
      <Row title={t.foreground} disabled={!n.enabled || !n.peek} description={t.foregroundHint}>
        <Toggle label={t.foreground} on={n.suppressForeground} disabled={!n.enabled || !n.peek} onChange={(on) => set({ suppressForeground: on })} />
      </Row>
      <Row title={w.quietApps} description={w.quietAppsHint} stacked>
        <div className="saved-entry-actions">
          {n.quietApps.length === 0 ? (
            <span className="row-desc">—</span>
          ) : (
            n.quietApps.map((app) => (
              <button
                type="button"
                className="tg-btn"
                key={app.value}
                title={w.unquiet(app.name)}
                aria-label={w.unquiet(app.name)}
                onClick={() => set({ quietApps: n.quietApps.filter((entry) => entry.value !== app.value) })}
              >
                {app.name} ×
              </button>
            ))
          )}
        </div>
      </Row>
    </Group>
  );
}

function Clipboard({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const t = useT().settings.clipboard;
  return (
    <>
      <Group title={t.clipboard}>
        <Row title={t.history} description={t.historyHint}>
          <Toggle label={t.history} on={settings.clipboard.enabled} onChange={(on) => save((s) => ({ ...s, clipboard: { ...s.clipboard, enabled: on } }))} />
        </Row>
      </Group>
      <SavedEntries entries={settings.clipboard.snippets} snippets onChange={(snippets) => save((s) => ({ ...s, clipboard: { ...s.clipboard, snippets } }))} />
      <Group title={t.shelf}>
        <Row title={t.keep} description={t.keepHint}>
          <Toggle label={t.keepLabel} on={settings.shelf.keep} onChange={(on) => save((s) => ({ ...s, shelf: { keep: on } }))} />
        </Row>
      </Group>
    </>
  );
}

function Peeks({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const t = useT().settings.peeks;
  const p = settings.peeks;
  const set = (patch: Partial<Settings["peeks"]>) => save((s) => ({ ...s, peeks: { ...s.peeks, ...patch } }));
  return (
    <Group>
      <Row title={t.power} description={t.powerHint}>
        <Toggle label={t.powerLabel} on={p.power} onChange={(on) => set({ power: on })} />
      </Row>
      <Row title={t.audio} description={t.audioHint}>
        <Toggle label={t.audioLabel} on={p.audioDevice} onChange={(on) => set({ audioDevice: on })} />
      </Row>
      <Row title={t.bluetooth} description={t.bluetoothHint}>
        <Toggle label={t.bluetoothLabel} on={p.bluetooth} onChange={(on) => set({ bluetooth: on })} />
      </Row>
      <Row title={t.caps} description={t.capsHint}>
        <Toggle label={t.capsLabel} on={p.capsLock} onChange={(on) => set({ capsLock: on })} />
      </Row>
      <Row title={t.volume} description={t.volumeHint}>
        <Toggle label={t.volumeLabel} on={p.volume} onChange={(on) => set({ volume: on })} />
      </Row>
    </Group>
  );
}

function useUpdateStatus(): UpdateStatus | null {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    onUpdateStatus(setStatus)
      .then((unlisten) => {
        stop = unlisten;
        return getUpdateStatus();
      })
      .then(setStatus)
      .catch(ignore);
    return () => stop?.();
  }, []);
  return status;
}

function Updates({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const labels = useT().settings;
  const t = labels.updates;
  const status = useUpdateStatus();
  const [installError, setInstallError] = useState<string | null>(null);
  if (!status) return null;
  if (status.manualOnly) {
    return (
      <Group title={t.title}>
        <Row title={labels.manual}>
          <button type="button" className="tg-btn tg-btn--primary" onClick={() => openLink(REPO + "/releases/latest").catch(ignore)}>{labels.releases}</button>
        </Row>
      </Group>
    );
  }
  const busy = status.checking || status.installing;
  const text = status.installing
    ? t.installing
    : status.checking
      ? t.checking
      : status.available
        ? t.available(status.available)
        : status.checked ? t.upToDate : t.unchecked;
  return (
    <Group title={t.title}>
      <Row title={text} description={installError ?? status.error ?? t.signed}>
        {status.available ? (
          <button
            type="button"
            className="tg-btn tg-btn--primary"
            disabled={busy}
            onClick={() => {
              setInstallError(null);
              installUpdate().catch(() => setInstallError(t.installFailed));
            }}
          >
            {t.install}
          </button>
        ) : (
          <button type="button" className="tg-btn" disabled={busy} onClick={() => checkForUpdates().catch(ignore)}>
            {t.check}
          </button>
        )}
      </Row>
      <Row title={t.auto} description={t.autoHint}>
        <Toggle
          label={t.auto}
          on={settings.general.checkUpdates}
          onChange={(on) => save((s) => ({ ...s, general: { ...s.general, checkUpdates: on } }))}
        />
      </Row>
    </Group>
  );
}

const logo = new URL("../../src-tauri/icons/source.svg", import.meta.url).href;

function About({ settings, save }: { settings: Settings; save: ReturnType<typeof useSave>["save"] }) {
  const t = useT().settings.about;
  const status = useUpdateStatus();
  return (
    <div className="about">
      <SettingsBackup />
      <div className="about-card">
        <div className="about-card-head">
          <img className="about-mark" src={logo} alt="" />
          <div>
            <div className="about-name">Topglint</div>
            <div className="about-version">{t.version(status?.current ?? "")}</div>
          </div>
        </div>
        <p className="about-text">{t.text}</p>
        <div className="about-links">
          <button type="button" className="tg-btn tg-btn--primary" onClick={() => openLink(REPO).catch(ignore)}>
            {t.source}
          </button>
          <button type="button" className="tg-btn" onClick={() => openLink(`${REPO}/issues`).catch(ignore)}>
            {t.report}
          </button>
        </div>
      </div>
      <div className="about-updates">
        <Updates settings={settings} save={save} />
      </div>
    </div>
  );
}

const isSection = (s: string): s is Section => SECTIONS.some((x) => x.id === s);

function TitleBar({ title }: { title: string }) {
  const t = useT().settings;
  const minimize = () => {
    try {
      getCurrentWindow().minimize().catch(ignore);
    } catch {
      // Browser preview outside Tauri runtime.
    }
  };
  const close = () => {
    try {
      getCurrentWindow().close().catch(ignore);
    } catch {
      // Browser preview outside Tauri runtime.
    }
  };
  return (
    <header className="titlebar" data-tauri-drag-region>
      <span className="titlebar-logo" data-tauri-drag-region aria-hidden="true">
        <img src={logo} width="16" height="16" draggable={false} alt="" data-tauri-drag-region />
      </span>
      <span className="titlebar-title" data-tauri-drag-region>
        {title}
      </span>
      <button type="button" className="titlebar-button" aria-label={t.minimize} title={t.minimize} onClick={minimize}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1 5h8" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <button type="button" className="titlebar-button titlebar-button--close" aria-label={t.close} title={t.close} onClick={close}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="m1.5 1.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
    </header>
  );
}

export function SettingsApp() {
  const settings = useSettings();
  const { save, error, clearError } = useSave();
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const messages = useT();
  const systemReduced = useReducedMotion() ?? false;
  const motionSetting = settings.general.motion;
  const reducedMotion = motionSetting === "reduced" || (motionSetting === "system" && systemReduced);
  const matches = SECTIONS.filter(({ id }) => matchesSection(messages, id, query));

  const [section, setSection] = useState<Section>(() => {
    const asked = location.hash.slice(1);
    return isSection(asked) ? asked : "appearance";
  });


  function navigate(id: Section) {
    setPicking(false);
    setSection(id);
    setQuery("");
    clearError();
    main.current?.scrollTo(0, 0);
  }

  function closePicker() {
    setPicking(false);
    setQuery("");
  }

  useEffect(() => {
    if (!picking) return;
    function outside(event: PointerEvent) {
      if (!nav.current?.contains(event.target as Node)) closePicker();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [picking]);

  useEffect(() => {
    function find(event: KeyboardEvent) {
      if (event.ctrlKey && event.key.toLowerCase() === "f" && !event.defaultPrevented) {
        event.preventDefault();
        setPicking(true);
        search.current?.select();
      }
    }
    window.addEventListener("keydown", find);
    return () => window.removeEventListener("keydown", find);
  }, []);

  useEffect(() => {
    const stop = listen<string>("settings://section", (e) => isSection(e.payload) && navigate(e.payload));
    return () => {
      stop.then((unlisten) => unlisten()).catch(ignore);
    };
  }, []);

  const t = useT().settings;
  useEffect(() => {
    document.title = t.windowTitle;
  }, [t.windowTitle]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      <div
        className="window"
        style={themeStyle(settings.general)}
        data-motion={reducedMotion ? "reduced" : motionSetting}
      >
        <TitleBar title="Topglint" />

        <div className="shell-body">
          <nav className="settings-nav" aria-label={t.windowTitle} ref={nav}
            onKeyDown={(e) => {
              if (e.key === "Escape" && picking) {
                e.preventDefault();
                closePicker();
                nav.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus();
              }
            }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) closePicker(); }}
          >
            {SECTIONS.map(s => (
              <button key={s.id} type="button" title={t.sections[s.id]} aria-label={t.sections[s.id]}
                aria-current={section === s.id ? "page" : undefined}
                onClick={() => navigate(s.id)}>
                {s.icon}
                {s.group === "desktop" && <span>{t.sections[s.id]}</span>}
              </button>
            ))}
            <label className="settings-find">
              <Icon d="M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm5-2 6 6" />
              <input ref={search} type="search" aria-label={t.search} placeholder={t.search}
                value={query} onFocus={() => setPicking(true)} onClick={() => setPicking(true)}
                onChange={(e) => { setQuery(e.target.value); setPicking(true); }}
                onKeyDown={(e) => {
                  if (!e.nativeEvent.isComposing && e.key === "Enter" && matches.length) {
                    navigate(matches[0].id);
                    e.currentTarget.blur();
                  }
                }} />
              {!query && <kbd className="tg-kbd">Ctrl F</kbd>}
            </label>
            {picking && (
              <div id="page-picker" className="page-picker">
                {!matches.length && <div role="status">{t.noResults}</div>}
                {NAV_GROUPS.map(group => {
                  const items = matches.filter(s => s.group === group);
                  if (!items.length) return null;
                  return <section key={group}>
                    <h2>{t.groups[group]}</h2>
                    {items.map(s => <button key={s.id} type="button"
                      aria-current={section === s.id ? "page" : undefined}
                      onClick={() => { navigate(s.id); nav.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus(); }}>
                      {s.icon}{t.sections[s.id]}
                    </button>)}
                  </section>;
                })}
              </div>
            )}
          </nav>
          <div className="workspace">
            <motion.main layoutScroll className="main" ref={main} role="tabpanel" aria-label={t.sections[section]}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={section}
                  className="page" data-page={section}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                  transition={{ duration: reducedMotion ? 0.06 : 0.15, ease: [0.22, 1, 0.36, 1] }}
                >
                  {section !== "about" && section !== "appearance" && (
                    <div className="page-head">
                      {SECTIONS.find(item => item.id === section)?.icon}
                      <h1 className="page-title">{t.sections[section]}</h1>
                    </div>
                  )}
                  {error && (
                    <div className="error" role="alert">
                      <span>{t.saveError(error)}</span>
                      <button type="button" className="error-close" aria-label={t.close} onClick={clearError}>
                        ×
                      </button>
                    </div>
                  )}
                  {section === "general" && <General settings={settings} save={save} />}
                  {section === "appearance" && (
                    <Appearance
                      navigate={navigate}
                      settings={settings}
                      save={save}
                    />
                  )}
                  {section === "tabs" && <Tabs settings={settings} save={save} />}
                  {section === "calendar" && <Calendar settings={settings} save={save} />}
                  {section === "weather" && <Weather settings={settings} save={save} />}
                  {section === "agents" && <Agents settings={settings} save={save} />}
                  {section === "launcher" && <Launcher settings={settings} save={save} />}
                  {section === "media" && <Media settings={settings} save={save} />}
                  {section === "notifications" && <Notifications settings={settings} save={save} />}
                  {section === "clipboard" && <Clipboard settings={settings} save={save} />}
                  {section === "peeks" && <Peeks settings={settings} save={save} />}
                  {section === "about" && <About settings={settings} save={save} />}
                </motion.div>
              </AnimatePresence>
            </motion.main>


          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
