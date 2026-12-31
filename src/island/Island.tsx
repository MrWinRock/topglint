import { themeStyle } from "../settings/theme";
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode, lazy, Suspense } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { createIslandController } from "../machine/controller";
import { AGENTS_ACTIVITY, AGENTS_PEEK, CALENDAR_ACTIVITY, CALENDAR_PEEK, initialState, PROGRESS_ACTIVITY, reduce, shownActivity, surfaceOf, TIMER_ACTIVITY, type Surface, type Tab } from "../machine/island-machine";
import { benchRequested, runBench } from "../dev/bench";
// Development only: loaded on demand, so neither it nor its CSS ships.
const DebugPanel = import.meta.env.DEV ? lazy(() => import("../dev/DebugPanel").then((m) => ({ default: m.DebugPanel }))) : null;
import { getFullscreen, onFullscreen } from "../ipc/system";
import { visibility, islandShown } from "./visibility";
import { activityWidth, fitViewport, BIRTH, FLOAT_GAP, MAX_ISLAND_HEIGHT, MAX_ISLAND_WIDTH, targetBox, targetFor, type ShellTarget, type Size } from "./geometry";
import { IslandShell } from "./IslandShell";
import { useMedia } from "../modules/media/store";
import { useMediaActivity } from "../modules/media/useMediaActivity";
import { lyricsKind, useLyrics } from "../modules/media/lyrics";
import { MediaActivity, MediaExpanded, MediaPeek, mediaSize } from "../modules/media/views";
import { CLOCK_PANEL_SIZE, ClockPanel, IdleClock } from "../modules/clock/Clock";
import { IDLE_WEATHER_SIZE, WEATHER_PANEL_SIZE } from "../modules/weather/format";
import { startWeather, useWeather } from "../modules/weather/store";
import { IdleWeatherPin, WeatherView } from "../modules/weather/WeatherView";
import { TOOLS_PANEL_SIZE, ToolsView } from "../modules/tools/ToolsView";
import type { WeatherSnapshot } from "../ipc/weather";
import type { TemperatureUnit } from "../ipc/settings";
import { shelfContentSize } from "../modules/shelf/format";
import { ShelfView } from "../modules/shelf/ShelfView";
import { startShelf, useShelf } from "../modules/shelf/store";
import { useFileDrop } from "../modules/shelf/useFileDrop";
import { TAB_BAR_HEIGHT, TAB_BAR_WIDTH, TabBar, ToolGrid } from "./TabBar";
import { clipboardContentSize } from "../modules/clipboard/format";
import { ClipboardView } from "../modules/clipboard/ClipboardView";
import { startClipboard, useClipboard } from "../modules/clipboard/store";
import { notificationsContentSize } from "../modules/notifications/format";
import { NotificationsView } from "../modules/notifications/NotificationsView";
import { startNotifications, useNotificationCount } from "../modules/notifications/store";
import { ControlsView } from "../modules/controls/ControlsView";
import { DevicesView } from "../modules/devices/DevicesView";
import { devicesContentSize, lowBatteryCount } from "../modules/devices/format";
import { startDevices, useDevices } from "../modules/devices/store";
import { idlePinSize, PerformancePin, PerformanceView } from "../modules/performance/PerformanceView";
import { monitor as performanceMonitor } from "../modules/performance/store";
import type { Metric } from "../ipc/performance";
import { useCapabilities } from "../ipc/capabilities";
import { controlsContentSize } from "../modules/controls/format";
import { useBrightness, useControls, useControlsRefresh, useOutputsOpen } from "../modules/controls/store";
import { NotesView } from "../modules/notes/NotesView";
import { Launcher } from "../modules/launcher/Launcher";
import { launcherSize } from "../modules/launcher/search";
import { closeLauncher, onLauncher } from "../ipc/launcher";
import { SYSTEM_PEEK_PREFIX, useSystemPeek, useSystemPeeks } from "../modules/system/store";
import { SystemPeekView, systemPeekSize } from "../modules/system/SystemPeekView";
import { getIslandAnchor, onIslandAnchor, onIslandRest, onIslandToggle, setIslandMemory, setIslandPassThrough, type RegionRect } from "../ipc/island";
import type { ScreenAnchor } from "../ipc/settings";
import { DismissIsland } from "./settingsAction";
import { useIslandRegion } from "./region";
import { useSettings } from "../settings/store";
import { startWelcome, useWelcome } from "../modules/welcome/store";
import { WELCOME_PILL_SIZE, WELCOME_SIZE, WelcomePill, WelcomeTour } from "../modules/welcome/WelcomeViews";
import { TIMER_ACTIVITY_SIZE, TimerActivity, TimerPanel, timerPanelSize } from "../modules/timer/TimerViews";
import { useTimer } from "../modules/timer/store";
import type { Timer } from "../modules/timer/state";
import { CALENDAR_ACTIVITY_SIZE, CALENDAR_PEEK_SIZE, CalendarActivity, CalendarPanel, CalendarPeek } from "../modules/calendar/CalendarViews";
import { agenda, CALENDAR_PANEL_SIZE, fitAgenda } from "../modules/calendar/format";
import { startCalendar, useCalendarEvents, useNextMeeting } from "../modules/calendar/store";
import type { CalendarEvent } from "../ipc/calendar";
import { MIRROR_SIZE, MirrorView } from "../modules/mirror/MirrorView";
import {
  AGENTS_ACTIVITY_SIZE,
  AGENTS_OFFER_SIZE,
  AGENTS_PEEK_SIZE,
  AGENTS_REQUEST_SIZE,
  AgentsActivity,
  AgentsOffer,
  AgentsPanel,
  AgentsPeek,
  AgentsQuestion,
  AgentsRequest,
} from "../modules/agents/AgentsViews";
import { PLAN_CARD_SIZE, agentNews, agentsLayout, diffCardSize, leadSession, needsYou, questionCardSize, requestDetail } from "../modules/agents/format";
import { startAgents, useAgentSessions, useAgentsUsage } from "../modules/agents/store";
import { PROGRESS_SIZE, ProgressPanel, ProgressPill, useProgress, type ProgressItem } from "../modules/progress/ProgressView";
import { usePowerSaver } from "../ipc/power";
import { PrivacyIndicators } from "../modules/devices/PrivacyIndicators";
import { startPomodoro } from "../modules/timer/store";
import { listen } from "@tauri-apps/api/event";
import { agentKeyboard, agentSound, connectClaude, onAgentsOffer, type AgentSession, type AgentUsage } from "../ipc/agents";
import { updateSettings } from "../settings/store";
import { BIRTH_IMPACT_MS, DURATIONS, REGION_HOLD_MS } from "./springs";
import "./island.css";

/** The welcome's activity: above music, so a first launch is greeted. */
const WELCOME = "welcome";
/** The welcome pill appears once the island has settled after its birth. */
const WELCOME_DELAY_MS = 1500;
/** A running timer shows over the music; ringing, over almost everything. */
const TIMER_PRIORITY = 20;
const TIMER_RINGING_PRIORITY = 50;
/** A meeting coming shows over the music, below the timer. */
const CALENDAR_PRIORITY = 15;
const CALENDAR_PEEK_MS = 6000;
/** An agent at work shows over the music; one waiting for its user, over the timer. */
const AGENTS_WORKING_PRIORITY = 12;
const AGENTS_WAITING_PRIORITY = 40;
const AGENTS_DONE_PEEK_MS = 5000;
const AGENTS_WAITING_PEEK_MS = 8000;
/** Claude Code found running: the offer to follow it, and its answer. */
const AGENTS_OFFER_PEEK = "agents:offer";
const AGENTS_OFFER_MS = 15_000;
const AGENTS_OFFER_DONE_MS = 4000;
/** Hovering a session row this long shows its steps. */
const AGENT_FOCUS_DELAY_MS = 120;

/** What the agents give the island to show. */
interface AgentsView {
  lead: { session: AgentSession; more: number } | null;
  shown: boolean;
  peek: AgentSession | null;
  /** The open panel: its rows, the session in focus and how many of its steps. */
  layout: ReturnType<typeof agentsLayout>;
  /** Each AI's usage limits. */
  usage: readonly AgentUsage[];
  totalCount: number;
  waitingCount: number;
  onFocus(id: string): void;
  onShow(id: string): void;
  onBack?: () => void;
  offer: { state: "ask" | "done" | "failed"; onConnect(): void; onLater(): void } | null;
}

/** A permission or a question asked on the island: the card's size. */
function requestSize(session: AgentSession): Size {
  const request = session.request!;
  if (request.questions) return questionCardSize(request.questions);
  if (request.tool === "ExitPlanMode" && request.detail) return PLAN_CARD_SIZE;
  if (request.diff) return diffCardSize(request.diff);
  if (requestDetail(request)) return [500, 198, 28];
  return AGENTS_REQUEST_SIZE;
}

/** The bubble at the end of its rise, just before it meets the edge. */
const RISEN: ShellTarget = { ...BIRTH, y: FLOAT_GAP };
/** The bubble as it appears: below the edge, not yet painted. */
const UNBORN: ShellTarget = { ...BIRTH, fill: 0 };

/**
 * What a surface shows. The open panel shows the current tab: at home the
 * player, or the clock without music; or any module.
 */
function viewFor(
  surface: Surface,
  state: { tab: Tab; dragging: boolean; peekId: string | null; welcome: boolean; timer: boolean; timerSet: boolean; liveTimer: Timer | null },
  calendar: { meeting: CalendarEvent | null; shown: boolean; coming: readonly CalendarEvent[]; all: readonly CalendarEvent[] },
  weather: { data: WeatherSnapshot | null; unit: TemperatureUnit; showInIdle: boolean },
  agents: AgentsView,
  progress: { active: ProgressItem | null; items: ProgressItem[]; open(): void },
  pin: Metric | null,
  hasMedia: boolean,
  onLauncherRows: (rows: number) => void,
  onNotes: () => void,
  focusNotes: boolean,
  onSelectTab: (tab: Tab) => void,
): { key: string; content: ReactNode } {
  const { tab, dragging, peekId, welcome, timer, timerSet } = state;
  switch (surface) {
    case "launcher":
      return { key: "launcher", content: <Launcher onRows={onLauncherRows} onNotes={onNotes} /> };
    case "hidden":
      return { key: surface, content: null };
    case "idle":
      return {
        key: surface,
        content: pin ? (
          <div className="clock-with-pin">
            <IdleClock />
            <PerformancePin metric={pin} />
          </div>
        ) : weather.showInIdle && weather.data ? (
          <div className="clock-with-pin">
            <IdleClock />
            <IdleWeatherPin />
          </div>
        ) : <IdleClock />,
      };
    case "activity":
      if (welcome) return { key: "activity:welcome", content: <WelcomePill /> };
      if (timer) return { key: "activity:timer", content: <TimerActivity /> };
      if (calendar.shown && calendar.meeting) return { key: "activity:calendar", content: <CalendarActivity event={calendar.meeting} /> };
      if (agents.shown && agents.lead) {
        const { session, more } = agents.lead;
        // A permission asked: the question itself, not just the pill.
        if (session.request) {
          const key = `activity:agents-request:${session.request.id}`;
          return { key, content: session.request.questions ? <AgentsQuestion session={session} onBack={agents.onBack} /> : <AgentsRequest session={session} onBack={agents.onBack} /> };
        }
        const usage = agents.usage.find((u) => u.agent === session.agent);
        return { key: "activity:agents", content: <AgentsActivity session={session} more={more} usage={usage} /> };
      }
      if (progress.active) return { key: "activity:progress", content: <ProgressPill item={progress.active} onOpen={progress.open} /> };
      return { key: surface, content: <MediaActivity /> };
    case "peek":
      // Peeks of different kinds crossfade; a peek updated in place does not.
      if (peekId?.startsWith(SYSTEM_PEEK_PREFIX)) return { key: `peek:${peekId}`, content: <SystemPeekView /> };
      if (peekId === CALENDAR_PEEK) return { key: "peek:calendar", content: calendar.meeting ? <CalendarPeek event={calendar.meeting} /> : null };
      if (peekId === AGENTS_PEEK) return { key: "peek:agents", content: agents.peek ? <AgentsPeek session={agents.peek} /> : null };
      if (peekId === AGENTS_OFFER_PEEK) return { key: "peek:agents-offer", content: agents.offer ? <AgentsOffer {...agents.offer} /> : null };
      return { key: "peek:media", content: <MediaPeek /> };
    case "expanded":
      // The wheels and the countdown crossfade.
      if (tab === "notes") return { key: "expanded:notes", content: <NotesView focusOnOpen={focusNotes} /> };
      if (tab === "timer") return { key: timerSet ? "expanded:timer" : "expanded:timer-pick", content: <TimerPanel /> };
      if (tab === "mirror") return { key: "expanded:mirror", content: <MirrorView /> };
      if (tab === "calendar") return { key: "expanded:calendar", content: <CalendarPanel events={calendar.all} /> };
      if (tab === "weather") return { key: "expanded:weather", content: <WeatherView /> };
      if (tab === "tools") return { key: "expanded:tools", content: <ToolsView /> };
      if (tab === "agents") {
        const { rows, focus, steps } = agents.layout;
        return {
          key: "expanded:agents",
          content: <AgentsPanel rows={rows} focusId={focus} steps={steps} usage={agents.usage} onFocus={agents.onFocus} onShow={agents.onShow} />,
        };
      }
      if (tab === "shelf") return { key: "expanded:shelf", content: <ShelfView dragging={dragging} /> };
      if (tab === "clipboard") return { key: "expanded:clipboard", content: <ClipboardView /> };
      if (tab === "notifications") return { key: "expanded:notifications", content: <NotificationsView /> };
      if (tab === "controls") return { key: "expanded:controls", content: <ControlsView /> };
      if (tab === "devices") return { key: "expanded:devices", content: <DevicesView /> };
      if (tab === "performance") return { key: "expanded:performance", content: <PerformanceView /> };
      if (tab === "progress") return { key: "expanded:progress", content: <ProgressPanel items={progress.items} /> };
      if (welcome) return { key: "expanded:welcome", content: <WelcomeTour /> };
      return hasMedia
        ? { key: "expanded:media", content: <MediaExpanded /> }
        : {
            key: "expanded:clock",
            content: (
              <ClockPanel
                weather={weather.data}
                unit={weather.unit}
                nextEvent={calendar.coming[0] ?? null}
                timer={state.liveTimer}
                agentCount={agents.totalCount}
                agentWaiting={agents.waitingCount}
                onOpenWeather={() => onSelectTab("weather")}
                onOpenCalendar={() => onSelectTab("calendar")}
                onOpenTimer={() => onSelectTab("timer")}
                onOpenAgents={() => onSelectTab("agents")}
              />
            ),
          };
  }
}

/** A closed island this long asks for low memory. */
const LOW_MEMORY_AFTER_MS = 4000;

export function Island() {
  const [state, dispatch] = useReducer(reduce, initialState);
  const controller = useMemo(() => createIslandController(dispatch), []);
  useEffect(() => () => controller.dispose(), [controller]);

  const settings = useSettings();
  const saving = usePowerSaver();
  const mode = settings.general.displayMode;
  useEffect(() => performanceMonitor.setPowerSaver(saving), [saving]);
  const caps = useCapabilities();
  const hiddenTabs = caps.performance ? settings.tabs.hidden : [...settings.tabs.hidden, "performance"];
  const performanceEnabled = !hiddenTabs.includes("performance");
  const pin = mode !== "minimal" && performanceEnabled ? settings.performance.pin : null;
  useEffect(() => {
    if (!performanceEnabled && state.tab === "performance") dispatch({ type: "tab.select", tab: "home" });
  }, [performanceEnabled, state.tab]);
  const systemReduced = useReducedMotion() ?? false;
  const motionSetting = settings.general.motion;
  const reducedMotion = saving || motionSetting === "reduced" || (motionSetting === "system" && systemReduced);
  const [timeScale, setTimeScale] = useState(1);
  const [birth, setBirth] = useState(0);
  const [risen, setRisen] = useState(reducedMotion);
  const [debugRects, setDebugRects] = useState<RegionRect[]>([]);

  // Birth: the bubble rises, then meets the edge and becomes the island.
  useEffect(() => {
    if (reducedMotion) {
      setRisen(true);
      return;
    }
    setRisen(false);
    const t = setTimeout(() => setRisen(true), BIRTH_IMPACT_MS * timeScale);
    return () => clearTimeout(t);
  }, [birth, reducedMotion]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let live = true;
    benchRequested().then((yes) => {
      if (yes && live) void runBench(controller, dispatch);
    });
    return () => {
      live = false;
    };
  }, [controller]);

  const hideInFullscreen = settings.general.hideInFullscreen;
  const [display, updateDisplay] = useReducer(visibility, { fullscreen: false, override: null });
  useEffect(() => {
    let live = true;
    let unlisten: (() => void) | undefined;
    let heard = false;
    onFullscreen(fullscreen => {
      heard = true;
      if (live) updateDisplay({ fullscreen });
    })
      .then((stop) => {
        if (live) unlisten = stop;
        else stop();
        return getFullscreen();
      })
      .then(fullscreen => { if (live && !heard) updateDisplay({ fullscreen }); })
      .catch(() => {});
    return () => {
      live = false;
      unlisten?.();
    };
  }, []);
  const shown = islandShown(display, hideInFullscreen);
  useEffect(() => dispatch({ type: "visibility", visible: shown }), [shown]);
  const hideRef = useRef(hideInFullscreen);
  hideRef.current = hideInFullscreen;

  useEffect(() => {
    if (!state.visible) controller.resetPointer();
  }, [state.visible, controller]);

  const [launcherRows, setLauncherRows] = useState(0);
  useEffect(() => {
    let live = true;
    let unlisten: (() => void) | undefined;
    onLauncher(
      () => {
        setLauncherRows(0);
        dispatch({ type: "launcher.open" });
      },
      () => dispatch({ type: "launcher.close" }),
    )
      .then((stop) => {
        if (live) unlisten = stop;
        else stop();
      })
      .catch(() => {});
    return () => {
      live = false;
      unlisten?.();
    };
  }, []);

  useFileDrop(controller);
  useMediaActivity(controller, dispatch);
  useSystemPeeks(controller);
  const systemPeek = useSystemPeek();
  const media = useMedia();
  useEffect(() => startShelf(), []);
  const shelfItems = useShelf();
  useEffect(() => startClipboard(), []);
  const clipItems = useClipboard();
  useEffect(() => startNotifications(), []);
  const notificationCount = useNotificationCount();
  const controls = useControls();
  const outputsOpen = useOutputsOpen();
  useEffect(() => startDevices(), []);
  const { devices } = useDevices();
  useEffect(() => startWeather(), []);
  const weather = useWeather();
  const weatherInIdle = mode !== "minimal" && settings.weather.showInIdle && !hiddenTabs.includes("weather") && weather.data !== null;

  useEffect(() => startWelcome(), []);
  const welcome = useWelcome();
  useEffect(() => {
    if (!welcome) {
      dispatch({ type: "activity.clear", id: WELCOME });
      return;
    }
    const timer = setTimeout(() => dispatch({ type: "activity.set", activity: { id: WELCOME, priority: 100 } }), WELCOME_DELAY_MS);
    return () => clearTimeout(timer);
  }, [welcome]);
  const currentActivity = shownActivity(state.activities, state.pinnedTab);
  const progress = useProgress();
  const progressLive = progress.lead !== null && !hiddenTabs.includes("progress");
  useEffect(() => {
    dispatch(progressLive ? { type: "activity.set", activity: { id: PROGRESS_ACTIVITY, priority: 17 } } : { type: "activity.clear", id: PROGRESS_ACTIVITY });
  }, [progressLive]);
  const activeProgress = currentActivity?.id === PROGRESS_ACTIVITY ? progress.lead : null;
  const welcoming = welcome && currentActivity?.id === WELCOME;

  const timer = useTimer();
  const hasTimer = timer !== null;
  const timerRinging = timer?.phase === "ringing";
  useEffect(() => {
    if (!hasTimer) {
      dispatch({ type: "activity.clear", id: TIMER_ACTIVITY });
      return;
    }
    dispatch({ type: "activity.set", activity: { id: TIMER_ACTIVITY, priority: timerRinging ? TIMER_RINGING_PRIORITY : TIMER_PRIORITY } });
  }, [hasTimer, timerRinging]);
  const timing = hasTimer && currentActivity?.id === TIMER_ACTIVITY;

  useEffect(() => startCalendar(), []);
  const calendarEvents = useCalendarEvents();
  const meeting = useNextMeeting(settings.calendar.remindMinutes * 60_000);
  const meetingId = meeting?.id ?? null;
  const announced = useRef(new Set<string>());
  useEffect(() => {
    if (!meeting) {
      dispatch({ type: "activity.clear", id: CALENDAR_ACTIVITY });
      return;
    }
    dispatch({ type: "activity.set", activity: { id: CALENDAR_ACTIVITY, priority: CALENDAR_PRIORITY } });
    if (!announced.current.has(meeting.id) && meeting.start > Date.now()) {
      announced.current.add(meeting.id);
      controller.showPeek(CALENDAR_PEEK, CALENDAR_PEEK_MS);
    }
  }, [meetingId, controller]);
  const meetingShown = Boolean(meeting) && currentActivity?.id === CALENDAR_ACTIVITY;
  const coming = fitAgenda(agenda(calendarEvents, Date.now()), Date.now(), MAX_ISLAND_HEIGHT - TAB_BAR_HEIGHT);

  useEffect(() => startAgents(), []);
  const agentSessions = useAgentSessions();
  const [review, setReview] = useState<{ id: string; keyboard: boolean } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reviewed = review ? agentSessions.find((session) => session.id === review.id && session.request) : undefined;
  const reviewWithKeyboard = review?.keyboard === true;
  const agentLead = reviewed ? { session: reviewed, more: 0 } : leadSession(agentSessions);
  const agentActive = agentLead !== null;
  const agentWaiting = agentLead ? needsYou(agentLead.session) : false;
  useEffect(() => {
    if (!agentActive) {
      dispatch({ type: "activity.clear", id: AGENTS_ACTIVITY });
      return;
    }
    dispatch({ type: "activity.set", activity: { id: AGENTS_ACTIVITY, priority: agentWaiting ? AGENTS_WAITING_PRIORITY : AGENTS_WORKING_PRIORITY } });
  }, [agentActive, agentWaiting]);
  const agentsShown = agentActive && (Boolean(reviewed) || currentActivity?.id === AGENTS_ACTIVITY);
  useEffect(() => {
    let live = true;
    let unlisten: (() => void) | undefined;
    listen<string>("agents://review", (event) => {
      dispatch({ type: "launcher.close" });
      setReview({ id: event.payload, keyboard: true });
    }).then((stop) => { if (live) unlisten = stop; else stop(); }).catch(() => {});
    return () => { live = false; unlisten?.(); };
  }, []);
  useEffect(() => {
    if (!review || reviewed) return;
    const timer = setTimeout(() => setReview(null), 150);
    return () => clearTimeout(timer);
  }, [review, reviewed]);
  useEffect(() => {
    if (!reviewWithKeyboard) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setReview(null);
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      agentKeyboard(false).catch(() => {});
    };
  }, [reviewWithKeyboard]);
  const reviewedId = reviewed?.request?.id;
  useEffect(() => {
    if (reviewedId === undefined || !reviewWithKeyboard) return;
    const focus = () => {
      const card = stageRef.current?.querySelector<HTMLElement>(`[data-agent-review="${reviewedId}"]`);
      if (card?.isConnected && !card.contains(document.activeElement)) {
        card.focus({ preventScroll: true });
      }
    };
    const frame = requestAnimationFrame(focus);
    const retry = setTimeout(focus, 80);
    window.addEventListener("focus", focus);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(retry);
      window.removeEventListener("focus", focus);
    };
  }, [review, reviewedId, reviewWithKeyboard]);

  const [agentFocus, setAgentFocus] = useState<string | null>(null);
  const focusTimer = useRef<number | undefined>(undefined);
  const focusAgentRow = (id: string) => {
    clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => setAgentFocus(id), AGENT_FOCUS_DELAY_MS);
  };
  useEffect(() => () => clearTimeout(focusTimer.current), []);
  const agentsUsage = useAgentsUsage();
  const [agentPeek, setAgentPeek] = useState<AgentSession | null>(null);
  const agentsBefore = useRef(agentSessions);
  useEffect(() => {
    const news = agentNews(agentsBefore.current, agentSessions);
    agentsBefore.current = agentSessions;
    if (!news) return;
    agentSound(news.kind).catch(() => {});
    if (news.session.request) return;
    setAgentPeek(news.session);
    controller.showPeek(AGENTS_PEEK, news.kind === "done" ? AGENTS_DONE_PEEK_MS : AGENTS_WAITING_PEEK_MS);
  }, [agentSessions, controller]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let live = true;
    let unlisten: (() => void) | undefined;
    listen<string>("island://dev-open", (e) => {
      if (e.payload === "close") {
        dispatch({ type: "close" });
        return;
      }
      dispatch({ type: "press" });
      dispatch({ type: "tab.select", tab: e.payload as Tab });
    })
      .then((stop) => {
        if (live) unlisten = stop;
        else stop();
      })
      .catch(() => {});
    return () => {
      live = false;
      unlisten?.();
    };
  }, []);

  const requestId = agentLead?.session.request?.id ?? null;
  const peekId = state.peek?.id;
  useEffect(() => {
    if (requestId !== null && peekId === AGENTS_PEEK) dispatch({ type: "peek.expire", id: AGENTS_PEEK });
  }, [requestId, peekId]);

  const [offer, setOffer] = useState<"ask" | "done" | "failed" | null>(null);
  useEffect(() => {
    let live = true;
    let unlisten: (() => void) | undefined;
    onAgentsOffer(() => {
      setOffer("ask");
      controller.showPeek(AGENTS_OFFER_PEEK, AGENTS_OFFER_MS);
    })
      .then((stop) => {
        if (live) unlisten = stop;
        else stop();
      })
      .catch(() => {});
    return () => {
      live = false;
      unlisten?.();
    };
  }, [controller]);
  const answerOffer = (connect: boolean) => {
    updateSettings((s) => ({ ...s, agents: { ...s.agents, claudeAsked: true } })).catch(() => {});
    if (!connect) {
      dispatch({ type: "peek.expire", id: AGENTS_OFFER_PEEK });
      return;
    }
    connectClaude(true)
      .then((status) => setOffer(status.claude === "on" ? "done" : "failed"))
      .catch(() => setOffer("failed"))
      .finally(() => controller.showPeek(AGENTS_OFFER_PEEK, AGENTS_OFFER_DONE_MS));
  };

  const surface = reviewed && !state.launcher ? "activity" : surfaceOf(state);
  // A visible pin owns its single-metric subscription. Only warm the other
  // graphs while the user is browsing the open island.
  const warmGraphs = !saving && performanceEnabled && surface === "expanded";
  useEffect(() => {
    performanceMonitor.setBackground(warmGraphs);
    return () => performanceMonitor.setBackground(false);
  }, [warmGraphs]);

  const [gridOpen, setGridOpen] = useState(false);
  useEffect(() => { setGridOpen(false); }, [surface, state.tab, state.dragging]);
  const showingGrid = gridOpen && surface === "expanded" && !state.dragging;
  useEffect(() => {
    if (surface !== "expanded") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (showingGrid) { setGridOpen(false); return; }
      const active = document.activeElement;
      if (active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) {
        active.blur();
        return;
      }
      dispatch({ type: "close" });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [surface, showingGrid]);

  const tabCounts: Partial<Record<Tab, number>> = {
    shelf: shelfItems.length,
    clipboard: clipItems.length,
    notifications: notificationCount,
    calendar: coming.length,
    agents: agentSessions.length + agentsUsage.length,
    progress: progress.items.length,
  };
  const tabBadges: Partial<Record<Tab, number>> = {
    agents: agentSessions.filter(needsYou).length,
    devices: lowBatteryCount(devices, settings.general.batteryWarning),
  };
  // Leave room for the connection row until Claude reports a session or limits.
  const connectionRoom = agentSessions.some(s => s.agent === "claude") || agentsUsage.some(u => u.agent === "claude") ? 0 : 44;
  const agentsPanel = agentsLayout(agentSessions, agentFocus, MAX_ISLAND_HEIGHT - TAB_BAR_HEIGHT - connectionRoom, agentsUsage);
  const [agentsWidth, agentsHeight, agentsRadius] = agentsPanel.size;

  const agentsButtons =
    (surface === "activity" && agentsShown && Boolean(agentLead?.session.request)) ||
    (surface === "peek" && (state.peek?.id === AGENTS_PEEK || state.peek?.id === AGENTS_OFFER_PEEK));
  const openOnHover = settings.general.openOnHover && !agentsButtons;
  useEffect(() => controller.setOpenOnHover(openOnHover), [controller, openOnHover]);

  const closed = surface === "idle" || surface === "activity" || surface === "peek" || surface === "hidden";
  const passThrough = settings.general.passThrough && shown && closed && !state.hovered && !state.dragging && !reviewed;
  useEffect(() => setIslandPassThrough(passThrough), [passThrough]);
  useEffect(() => {
    let live = true;
    const stops: (() => void)[] = [];
    const keep = (stop: () => void) => (live ? stops.push(stop) : stop());
    onIslandRest(() => controller.pointerRest()).then(keep).catch(() => {});
    onIslandToggle(() => updateDisplay({ toggle: true, hide: hideRef.current })).then(keep).catch(() => {});
    return () => {
      live = false;
      stops.forEach((stop) => stop());
    };
  }, [controller]);

  const roomy = surface === "expanded" || surface === "launcher";
  useEffect(() => {
    if (roomy) {
      setIslandMemory(false);
      return;
    }
    const timer = setTimeout(() => setIslandMemory(true), LOW_MEMORY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [roomy]);

  const mediaOpenSize = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const lyrics = useLyrics(media.state);
  const hasMedia = Boolean(media.state);
  const showTabs = surface === "expanded";
  const brightness = useBrightness();
  useControlsRefresh(surface === "expanded", surface === "expanded" && state.tab === "controls");
  let size = mediaSize(surface, media.state, lyricsKind(lyrics));
  if (surface !== "expanded" || state.tab !== "home" || welcoming) {
    mediaOpenSize.current = { w: 0, h: 0 };
  } else if (size) {
    mediaOpenSize.current = {
      w: Math.max(mediaOpenSize.current.w, size[0]),
      h: Math.max(mediaOpenSize.current.h, size[1]),
    };
    size = [mediaOpenSize.current.w, mediaOpenSize.current.h, size[2]];
  } else if (mediaOpenSize.current.w > 0 && mediaOpenSize.current.h > 0) {
    size = [mediaOpenSize.current.w, Math.max(CLOCK_PANEL_SIZE[1], mediaOpenSize.current.h), 28];
  }
  if (surface === "idle" && pin) size = idlePinSize(pin);
  else if (surface === "idle" && weatherInIdle) size = IDLE_WEATHER_SIZE;
  if (surface === "idle" && mode === "minimal") size = [88, 34, 17];
  if (surface === "idle" && mode === "expanded") size = [(size?.[0] ?? 136) + 100, 38, 19];
  if (surface === "peek" && state.peek?.id.startsWith(SYSTEM_PEEK_PREFIX)) size = systemPeekSize(systemPeek);
  if (surface === "launcher") size = launcherSize(launcherRows);
  if (surface === "activity" && welcoming) size = WELCOME_PILL_SIZE;
  if (surface === "activity" && timing) size = TIMER_ACTIVITY_SIZE;
  if (surface === "activity" && meetingShown && meeting) {
    size = [activityWidth(meeting.title, 126, 186, 420), CALENDAR_ACTIVITY_SIZE[1], CALENDAR_ACTIVITY_SIZE[2]];
  }
  if (surface === "peek" && state.peek?.id === CALENDAR_PEEK) size = CALENDAR_PEEK_SIZE;
  if (surface === "activity" && agentsShown && agentLead) size = agentLead.session.request ? requestSize(agentLead.session) : AGENTS_ACTIVITY_SIZE;
  if (surface === "activity" && activeProgress && !reviewed) {
    size = [activityWidth(activeProgress.label, 172, 228, 440), PROGRESS_SIZE[1], PROGRESS_SIZE[2]];
  }
  if (surface === "peek" && state.peek?.id === AGENTS_PEEK) size = AGENTS_PEEK_SIZE;
  if (surface === "peek" && state.peek?.id === AGENTS_OFFER_PEEK) size = AGENTS_OFFER_SIZE;

  if (surface === "expanded") {
    const [w, h, r]: Size = state.tab === "notes" ? [534, 248, 26] : state.tab === "performance"
      ? [650, 316, 28]
      : state.tab === "progress"
        ? [460, Math.min(290, 20 + Math.max(1, progress.items.length) * 62), 28]
        : state.tab === "mirror"
          ? MIRROR_SIZE
          : state.tab === "calendar"
            ? CALENDAR_PANEL_SIZE
            : state.tab === "weather"
              ? WEATHER_PANEL_SIZE
              : state.tab === "tools"
                ? TOOLS_PANEL_SIZE
                : state.tab === "agents"
                  ? [agentsWidth, Math.max(134, agentsHeight + connectionRoom), agentsRadius]
                  : state.tab === "timer"
                    ? timerPanelSize(timer)
                    : state.tab === "shelf"
                      ? [...shelfContentSize(shelfItems.length), 26]
                      : state.tab === "clipboard"
                        ? [...clipboardContentSize(clipItems.length), 26]
                        : state.tab === "notifications"
                          ? [...notificationsContentSize(notificationCount), 26]
                          : state.tab === "controls"
                            ? [...controlsContentSize(controls?.apps.length ?? 0, outputsOpen, brightness != null, controls?.outputs.length ?? 3), 26]
                            : state.tab === "devices"
                              ? [...devicesContentSize(devices.length), 26]
                              : welcoming
                                ? WELCOME_SIZE
                                : hasMedia
                                  ? (size ?? CLOCK_PANEL_SIZE)
                                  : CLOCK_PANEL_SIZE;
    const totalW = Math.min(MAX_ISLAND_WIDTH, Math.max(w, TAB_BAR_WIDTH));
    const totalH = Math.min(MAX_ISLAND_HEIGHT, h + TAB_BAR_HEIGHT);
    size = [totalW, totalH, r];
  }

  if (showingGrid) size = [558, 320, 26];
  const viewSize = targetFor(surface, size);
  const [viewport, setViewport] = useState(() => [window.innerWidth, window.innerHeight]);
  useEffect(() => {
    const resize = () => setViewport([window.innerWidth, window.innerHeight]);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const { target: fitted, zoom, stripZoom } = fitViewport(viewSize, viewport[0], viewport[1],
    showTabs ? TAB_BAR_WIDTH : 0, showTabs ? TAB_BAR_HEIGHT : 0);
  const target = risen ? fitted : RISEN;
  const tabOffset = showTabs ? TAB_BAR_HEIGHT : 0;

  const [anchor, setAnchor] = useState<ScreenAnchor>("center");
  useEffect(() => {
    let live = true;
    let heard = false;
    let stop: (() => void) | undefined;
    onIslandAnchor((next) => { if (live) { heard = true; setAnchor(next); } }).then((unlisten) => {
      if (!live) { unlisten(); return; }
      stop = unlisten;
      return getIslandAnchor().then((initial) => { if (live && !heard) setAnchor(initial); });
    }).catch(() => {});
    return () => { live = false; stop?.(); };
  }, []);
  const islandBox = targetBox(risen ? target : BIRTH, viewport[0], 2, anchor);
  useIslandRegion(islandBox ? [islandBox, ...debugRects] : debugRects, REGION_HOLD_MS);

  const focusNotes = useRef(false);
  useEffect(() => {
    const stop = listen<string>("island://action", ({ payload }) => {
      if (payload === "notes") {
        void closeLauncher(false).catch(() => {});
        focusNotes.current = true;
        setGridOpen(false);
        dispatch({type:"launcher.notes"});
      } else if (payload === "pomodoro") startPomodoro();
    });
    return () => { void stop.then(fn => fn()).catch(() => {}); };
  }, []);
  useEffect(() => {
    if (surface !== "expanded" || state.tab !== "notes") focusNotes.current = false;
  }, [surface, state.tab]);
  const selectTab = (next: Tab, focusEditor = true) => {
    focusNotes.current = next === "notes" && focusEditor;
    setGridOpen(false);
    dispatch({ type: "tab.select", tab: next });
  };

  const view = viewFor(
        surface,
        { tab: state.tab, dragging: state.dragging, peekId: state.peek?.id ?? null, welcome: welcoming && !reviewed, timer: timing && !reviewed, timerSet: hasTimer, liveTimer: timer },
        { meeting, shown: meetingShown && !reviewed, coming, all: calendarEvents },
        { data: hiddenTabs.includes("weather") ? null : weather.data, unit: settings.weather.unit, showInIdle: weatherInIdle },
        {
          lead: agentLead,
          shown: agentsShown,
          peek: agentPeek,
          layout: agentsPanel,
          usage: agentsUsage,
          totalCount: agentSessions.length,
          waitingCount: agentSessions.filter(needsYou).length,
          onFocus: focusAgentRow,
          onShow: (id) => {
            dispatch({ type: "close" });
            setReview({ id, keyboard: false });
          },
          onBack: reviewed ? () => {
            setReview(null);
            dispatch({ type: "press" });
            dispatch({ type: "tab.select", tab: "agents" });
          } : undefined,
          offer: offer && { state: offer, onConnect: () => answerOffer(true), onLater: () => answerOffer(false) },
        },
        {
          active: reviewed ? null : activeProgress,
          items: progress.items,
          open: () => {
            dispatch({ type: "press" });
            dispatch({ type: "tab.select", tab: "progress" });
          },
        },
        pin,
        hasMedia,
        setLauncherRows,
        () => {
          focusNotes.current = true;
          dispatch({ type: "launcher.notes" });
        },
        focusNotes.current,
        selectTab,
      );
  const content = !risen ? null : showingGrid
    ? <ToolGrid tab={state.tab} hasMedia={hasMedia} order={settings.tabs.order} hidden={hiddenTabs}
        counts={tabCounts} badges={tabBadges} onSelect={selectTab} />
    : view.content;
  const ease = [0.22, 1, 0.36, 1] as const;

  // Keep interactive forms (Tools, Calendar iCal input, Weather search) from collapsing
  // when a native <select> popup or momentary cursor slip occurs while typing.
  const handlePointerLeave = () => {
    const active = document.activeElement;
    if (
      surface === "expanded" &&
      active instanceof HTMLElement &&
      stageRef.current?.contains(active) &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")
    ) {
      return;
    }
    controller.pointerLeave();
  };

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      <div
        className="island-stage"
        data-theme={settings.general.theme}
        style={themeStyle(settings.general)}
        data-anchor={anchor}
        data-motion={reducedMotion ? "reduced" : motionSetting}
        data-low-opacity={settings.general.theme !== "glass" && settings.general.opacity < 70 ? "true" : undefined}
        ref={stageRef}
      >
      <DismissIsland.Provider value={controller.dismiss}>
      <IslandShell
        key={birth}
        target={target}
        initial={reducedMotion ? target : UNBORN}
        timeScale={timeScale}
        reducedMotion={reducedMotion}
        hoverBox={closed ? islandBox : undefined}
        onPointerEnter={controller.pointerEnter}
        onPointerLeave={handlePointerLeave}
        onPress={controller.press}
      >
        <PrivacyIndicators />
        <AnimatePresence initial={false}>
          {showTabs && (
            <motion.div
              key="tabs"
              className="island-view island-tab-strip"
              style={{ width: TAB_BAR_WIDTH, height: TAB_BAR_HEIGHT, zoom: stripZoom }}
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: {
                  duration: (reducedMotion ? 0.06 : DURATIONS.contentIn) * timeScale,
                  delay: (reducedMotion ? 0 : DURATIONS.contentInDelay) * timeScale,
                },
              }}
              exit={{ opacity: 0, transition: { duration: (reducedMotion ? 0.04 : DURATIONS.contentOut) * timeScale } }}
            >
              <TabBar
                gridOpen={showingGrid}
                onToggleGrid={() => setGridOpen(open => !open)}
                tab={state.tab}
                hasMedia={hasMedia}
                mediaTitle={media.state?.title}
                counts={tabCounts}
                badges={tabBadges}
                order={settings.tabs.order}
                hidden={hiddenTabs}
                onSelect={selectTab}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {content && (
            <motion.div
              key={showingGrid ? "tool-grid" : view.key}
              data-agent-review={reviewedId}
              tabIndex={reviewed ? -1 : undefined}
              className="island-view"
              style={{ zoom, top: tabOffset * stripZoom / zoom, width: viewSize.width, height: viewSize.height - tabOffset, x: "-50%" }}
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: {
                  duration: (reducedMotion ? 0.06 : DURATIONS.contentIn) * timeScale,
                  delay: (reducedMotion ? 0 : DURATIONS.contentInDelay) * timeScale,
                  ease,
                },
              }}
              exit={{
                opacity: 0,
                transition: { duration: (reducedMotion ? 0.04 : DURATIONS.contentOut) * timeScale },
              }}
            >
              {content}
            </motion.div>
          )}
        </AnimatePresence>
      </IslandShell>
      </DismissIsland.Provider>

      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel
            state={state}
            surface={surface}
            controller={controller}
            dispatch={dispatch}
            timeScale={timeScale}
            onTimeScale={setTimeScale}
            onRebirth={() => setBirth((b) => b + 1)}
            islandBox={islandBox}
            onRects={setDebugRects}
          />
        </Suspense>
      )}
      </div>
    </MotionConfig>
  );
}
