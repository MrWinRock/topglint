import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import type { Size } from "../../island/geometry";
import { useT } from "../../i18n";
import { primeChime } from "./chime";
import { formatCountdown } from "./duration";
import { leftAt, progressAt, type Timer } from "./state";
import { durations, labels, nextInterval, saveDurations, type Interval } from "./pomodoro";
import { skipTimer, pauseTimer, restartTimer, resumeTimer, startTimer, stopTimer, useTimer } from "./store";
import "./timer.css";

/** The closed island while a timer runs. */
export const TIMER_ACTIVITY_SIZE: Size = [156, 34, 17];

/** The open panel's content: presets + wheels to pick a duration, or the live countdown. */
export function timerPanelSize(timer: Timer | null): Size {
  return timer ? [400, 108, 26] : [420, 154, 26];
}

export function TimerIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M9.5 3h5M18.5 6.5l1.2-1.2" />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7.5 5.2v13.6c0 .9 1 1.4 1.7.9l10-6.8a1.1 1.1 0 0 0 0-1.8l-10-6.8c-.7-.5-1.7 0-1.7.9Z" />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

function RepeatGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9" />
    </svg>
  );
}

export function useTimerNow(timer: Timer | null): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (timer?.phase !== "running") {
      setNow(Date.now());
      return;
    }
    let handle: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (timer.endsAt > at) handle = setTimeout(tick, ((timer.endsAt - at) % 1000) + 5);
    };
    tick();
    return () => clearTimeout(handle);
  }, [timer]);
  return now;
}

function Ring({ progress, size }: { progress: number; size: number }) {
  const r = size / 2 - 2;
  const length = 2 * Math.PI * r;
  return (
    <svg className="timer-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="timer-ring-track" cx={size / 2} cy={size / 2} r={r} />
      <circle
        className="timer-ring-left"
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeDasharray={length}
        strokeDashoffset={length * progress}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

/** Closed island while a timer runs: source ring left, tabular countdown right. */
export function TimerActivity() {
  const t = useT().timer;
  const timer = useTimer();
  const now = useTimerNow(timer);
  if (!timer) return null;
  if (timer.phase === "ringing") {
    return (
      <div className="timer-activity timer-activity--ringing">
        <span className="timer-bell">
          <TimerIcon size={15} />
        </span>
        <span className="timer-activity-time">{timer.session ? labels[nextInterval(timer.session).interval] : t.done}</span>
      </div>
    );
  }
  return (
    <div className={`timer-activity ${timer.phase === "paused" ? "timer-activity--paused" : ""}`}>
      <Ring progress={progressAt(timer, now)} size={16} />
      <span className="timer-activity-time">{formatCountdown(leftAt(timer, now))}</span>
    </div>
  );
}

const ROW = 28;
const LAST_KEY = "topglint.timer.last";
const GLIDE = { type: "spring", stiffness: 420, damping: 38, mass: 0.75 } as const;
const WHEEL_STEP = 50;

const PRESETS = [
  { label: "5m", ms: 5 * 60_000, pomodoro: false },
  { label: "10m", ms: 10 * 60_000, pomodoro: false },
  { label: "15m", ms: 15 * 60_000, pomodoro: false },
] as const;

function Wheel({ value, max, unit, label, onChange, offset = 0 }: { offset?: number; value: number; max: number; unit: string; label: string; onChange(v: number): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const y = useMotionValue(-value * ROW);
  const target = useRef(value);
  const [shown, setShown] = useState(value);
  const change = useRef(onChange);
  change.current = onChange;

  const go = (row: number) => {
    const next = Math.min(Math.max(row, 0), max);
    animate(y, -next * ROW, GLIDE);
    if (next === target.current) return;
    target.current = next;
    setShown(next);
    change.current(next);
  };
  const goRef = useRef(go);
  goRef.current = go;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let pending = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      pending += e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : Math.sign(e.deltaY) * WHEEL_STEP;
      const rows = Math.trunc(pending / WHEEL_STEP) || (Math.abs(e.deltaY) >= WHEEL_STEP ? Math.sign(e.deltaY) : 0);
      if (!rows) return;
      pending = 0;
      goRef.current(target.current + rows);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const drag = useRef<{ startY: number; from: number; moved: boolean } | null>(null);

  return (
    <div
      ref={ref}
      className="timer-wheel"
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={offset}
      aria-valuemax={max + offset}
      aria-valuenow={shown + offset}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          go(target.current - 1);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          go(target.current + 1);
        }
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        y.stop();
        drag.current = { startY: e.clientY, from: y.get(), moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dy = e.clientY - d.startY;
        if (Math.abs(dy) > 3) d.moved = true;
        const raw = d.from + dy;
        const low = -max * ROW;
        y.set(raw > 0 ? raw / 3 : raw < low ? low + (raw - low) / 3 : raw);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (!d.moved) {
          const box = e.currentTarget.getBoundingClientRect();
          go(target.current + Math.round((e.clientY - (box.top + box.height / 2)) / ROW));
          return;
        }
        const landing = y.get() + y.getVelocity() * 0.12;
        go(Math.round(-landing / ROW));
      }}
      onPointerCancel={() => {
        drag.current = null;
        go(target.current);
      }}
    >
      <motion.div className="timer-wheel-rows" style={{ y }}>
        {Array.from({ length: max + 1 }, (_, i) => (
          <div key={i} className={`timer-wheel-row ${i === shown ? "timer-wheel-row--on" : ""}`}>
            {String(i + offset).padStart(2, "0")}
          </div>
        ))}
      </motion.div>
      <span className="timer-wheel-unit">{unit}</span>
    </div>
  );
}

function readLast(): number {
  try {
    const ms = Number(localStorage.getItem(LAST_KEY));
    return ms >= 1000 && ms < 24 * 3_600_000 ? ms : 5 * 60_000;
  } catch {
    return 5 * 60_000;
  }
}

function launchTimer(ms: number, pomodoro: boolean) {
  if (!ms) return;
  try {
    localStorage.setItem(LAST_KEY, String(ms));
  } catch {
    // ignore storage errors
  }
  primeChime();
  startTimer(ms, pomodoro);
}

/** Precision picker with tactile wheels plus 1-click quick presets. */
function TimerPicker() {
  const t = useT().timer;
  const [config, setConfig] = useState(durations);
  const [editing, setEditing] = useState(false);
  const [initial] = useState(readLast);
  const [h, setH] = useState(Math.floor(initial / 3_600_000));
  const [m, setM] = useState(Math.floor((initial % 3_600_000) / 60_000));
  const [s, setS] = useState(Math.floor((initial % 60_000) / 1000));
  const ms = ((h * 60 + m) * 60 + s) * 1000;

  if (editing) return (
    <div className="timer-picker" onClick={(e) => e.stopPropagation()}>
      <div className="timer-picker-main">
        {(Object.keys(labels) as Interval[]).map((key) => (
          <div className="timer-duration" key={key}>
            <span>{labels[key]}</span>
            <Wheel value={config[key] - 1} max={119} unit="m" label={labels[key]} offset={1}
              onChange={(n) => {
                const next = { ...config, [key]: n + 1 };
                saveDurations(next);
                setConfig(next);
              }} />
          </div>
        ))}
      </div>
      <div className="timer-presets">
        <button className="timer-preset" onClick={() => setEditing(false)}>Back</button>
        <button className="timer-preset" onClick={() => launchTimer(config.work * 60_000, true)}>Start Pomodoro</button>
      </div>
    </div>
  );

  return (
    <div className="timer-picker" onClick={(e) => e.stopPropagation()}>
      <div className="timer-picker-main">
        <div className="timer-wheels">
          <span className="timer-wheels-band" aria-hidden="true" />
          <Wheel value={h} max={23} unit="h" label={t.hours} onChange={setH} />
          <Wheel value={m} max={59} unit="m" label={t.minutes} onChange={setM} />
          <Wheel value={s} max={59} unit="s" label={t.seconds} onChange={setS} />
        </div>
        <button
          type="button"
          className="timer-start-btn"
          disabled={!ms}
          onClick={(e) => {
            e.stopPropagation();
            launchTimer(ms, false);
          }}
        >
          <PlayGlyph />
          <span>{t.start}</span>
        </button>
      </div>
      <div className="timer-presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="timer-preset"
            onClick={(e) => {
              e.stopPropagation();
              launchTimer(p.ms, p.pomodoro);
            }}
          >
            {p.label}
          </button>
        ))}
        <button className="timer-preset" onClick={() => launchTimer(config.work * 60_000, true)}>Pomodoro {config.work}m</button>
        <button className="timer-preset" onClick={() => setEditing(true)}>Edit</button>
      </div>
    </div>
  );
}

/** Live countdown view: tabular display time, hairline progress bar, and crisp actions. */
export function TimerPanel() {
  const t = useT().timer;
  const timer = useTimer();
  const now = useTimerNow(timer);
  if (!timer) return <TimerPicker />;
  const press = (action: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    action();
  };
  const ringing = timer.phase === "ringing";
  const paused = timer.phase === "paused";
  const session = timer.session;
  const next = session && labels[nextInterval(session).interval];
  const name = session ? `${labels[session.interval]} · ${session.cycle}/4` : t.title;
  const progress = Math.min(1, Math.max(0, progressAt(timer, now)));
  const [mainLabel, mainAction, mainGlyph] = ringing
    ? next ? [`Start ${next}`, skipTimer, <PlayGlyph />] as const : [t.restart, restartTimer, <RepeatGlyph />] as const
    : paused
      ? [t.resume, resumeTimer, <PlayGlyph />]
      : [t.pause, pauseTimer, <PauseGlyph />];

  return (
    <div className={`timer-live ${ringing ? "timer-live--ringing" : ""} ${paused ? "timer-live--paused" : ""}`} onClick={(e) => e.stopPropagation()}>
      <div className="timer-live-top">
        <div className="timer-live-text">
          <span className="timer-live-name">{paused ? `${name} · ${t.paused}` : name}</span>
          <span className="timer-live-time">{ringing ? next ?? t.done : formatCountdown(leftAt(timer, now))}</span>
        </div>
        <div className="timer-live-buttons">
          {session && !ringing && <button type="button" className="timer-action timer-action--ghost" aria-label={`Skip to ${next}`} title={`Skip to ${next}`} onClick={press(skipTimer)}>Skip</button>}
          <button type="button" className="timer-action timer-action--ghost" aria-label={t.stop} title={t.stop} onClick={press(stopTimer)}>
            <CloseGlyph />
          </button>
          <button type="button" className="timer-action timer-action--primary" aria-label={mainLabel} title={mainLabel} onClick={press(mainAction)}>
            {mainGlyph}
          </button>
        </div>
      </div>
      <div className="timer-progress-track" aria-hidden="true">
        <div className="timer-progress-fill" style={{ width: `${((1 - progress) * 100).toFixed(1)}%` }} />
      </div>
    </div>
  );
}
