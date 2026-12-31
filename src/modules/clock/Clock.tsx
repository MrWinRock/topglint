import { useSettings } from "../../settings/store";
import { useEffect, useState } from "react";
import type { CalendarEvent } from "../../ipc/calendar";
import type { WeatherSnapshot } from "../../ipc/weather";
import type { TemperatureUnit } from "../../ipc/settings";
import { openLink } from "../../ipc/notifications";
import type { Size } from "../../island/geometry";
import { tabFace } from "../../island/TabBar";
import { Horizon } from "../../ui/Horizon";
import { localeOf, useLang, useT } from "../../i18n";
import { clock } from "../calendar/format";
import { formatCountdown } from "../timer/duration";
import { useTimerNow } from "../timer/TimerViews";
import { leftAt, type Timer } from "../timer/state";
import { describeWmo, formatTemp } from "../weather/format";
import { formatClock, formatDay, msUntilNextMinute } from "./time";
import "./clock.css";

/** Room for the clock and activity shortcuts. */
export const CLOCK_PANEL_SIZE: Size = [528, 192, 26];

/** The current time, re-rendering once a minute, on the minute. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const date = new Date();
      setNow(date);
      timer = setTimeout(tick, msUntilNextMinute(date));
    };
    timer = setTimeout(tick, msUntilNextMinute(new Date()));
    return () => clearTimeout(timer);
  }, []);
  return now;
}

/** The closed pill at rest. */
export function IdleClock() {
  const mode = useSettings().general.displayMode;
  const now = useNow();
  const locale = localeOf(useLang());
  return (
    <div className="clock-idle">
      {mode !== "minimal" && <span className="clock-weekday" style={mode === "expanded" ? {display:"inline"} : undefined}>
        {now.toLocaleDateString(locale, mode === "expanded" ? {weekday:"short", month:"short", day:"numeric"} : {weekday:"short"})}
      </span>}
      <time dateTime={now.toISOString()}>{formatClock(now, locale)}</time>
    </div>
  );
}

interface ClockPanelProps {
  weather?: WeatherSnapshot | null;
  unit?: TemperatureUnit;
  nextEvent?: CalendarEvent | null;
  timer?: Timer | null;
  agentCount?: number;
  agentWaiting?: number;
  onOpenWeather?: () => void;
  onOpenCalendar?: () => void;
  onOpenTimer?: () => void;
  onOpenAgents?: () => void;
}

/** Home shows the local time beside shortcuts to live activities. */
export function ClockPanel({
  weather = null,
  unit = "celsius",
  nextEvent = null,
  timer = null,
  agentCount = 0,
  agentWaiting = 0,
  onOpenWeather,
  onOpenCalendar,
  onOpenTimer,
  onOpenAgents,
}: ClockPanelProps) {
  const now = useNow();
  const t = useT();
  const locale = localeOf(useLang());
  const weatherInfo = weather ? describeWmo(weather.code, weather.isDay) : null;
  const activeCount = (agentCount > 0 ? 1 : 0) + (timer ? 1 : 0) + (nextEvent ? 1 : 0);
  const timerNow = useTimerNow(timer);
  const timerLeft = timer ? formatCountdown(leftAt(timer, timerNow)) : null;

  return (
    <div className="clock-panel" onClick={(e) => e.stopPropagation()}>
      <div className="clock-station">
        <Horizon dial hour={now.getHours() + now.getMinutes() / 60} />
        <time className="clock-panel-time" dateTime={now.toISOString()}>
          {formatClock(now, locale)}
        </time>
        <span className="clock-panel-day">{formatDay(now, locale)}</span>
        {(agentWaiting > 0 || activeCount > 0) && (
          <span className="clock-station-status">
            {agentWaiting > 0 ? `${agentWaiting} waiting` : `${activeCount} active`}
          </span>
        )}
        {weather && weatherInfo && (
          <button type="button" className="clock-weather" onClick={() => onOpenWeather?.()}>
            {tabFace("weather", t.tabs, false).icon}
            <span className="clock-ic-label">{weatherInfo.label} · {weather.location}</span>
            <strong className="clock-ic-val clock-ic-val--active">{formatTemp(weather.tempC, unit)}</strong>
          </button>
        )}
      </div>

      <div className="clock-interchange" aria-label="Active streams">
        <button
          type="button"
          className={`clock-ic-row ${agentWaiting > 0 ? "clock-ic-row--urgent" : ""}`}
          onClick={() => onOpenAgents?.()}
        >
          {tabFace("agents", t.tabs, false).icon}
          <span className="clock-ic-label">{t.tabs.agents}</span>
          <strong className={`clock-ic-val ${agentWaiting > 0 ? "clock-ic-val--scarlet" : ""}`}>
            {agentWaiting > 0 ? `${agentWaiting} waiting` : agentCount > 0 ? `${agentCount} live` : t.agents.ready}
          </strong>
        </button>

        <button type="button" className="clock-ic-row" onClick={() => onOpenTimer?.()}>
          {tabFace("timer", t.tabs, false).icon}
          <span className="clock-ic-label">{t.tabs.timer}</span>
          <strong className={`clock-ic-val ${timer ? "clock-ic-val--active" : ""}`}>
            {timerLeft ?? "Set timer"}
          </strong>
        </button>

        <div className="clock-ic-cal-wrap">
          <button type="button" className="clock-ic-row" onClick={() => onOpenCalendar?.()}>
            {tabFace("calendar", t.tabs, false).icon}
            <span className="clock-ic-label">
              {nextEvent ? nextEvent.title : t.tabs.calendar}
            </span>
            <strong className={`clock-ic-val ${nextEvent ? "clock-ic-val--active" : ""}`}>
              {nextEvent ? (nextEvent.allDay ? t.calendar.allDay : clock(nextEvent.start, locale)) : t.calendar.empty}
            </strong>
          </button>
          {nextEvent?.join && (
            <button
              type="button"
              className="clock-preview-join"
              onClick={(e) => {
                e.stopPropagation();
                openLink(nextEvent.join!).catch(() => {});
              }}
            >
              {t.calendar.join}
            </button>
          )}
        </div>


      </div>
    </div>
  );
}
