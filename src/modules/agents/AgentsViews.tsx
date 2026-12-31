import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  agentKeyboard,
  connectAgent,
  decideAgent,
  focusAgent,
  getAgentsStatus,
  openAgentStep,
  type AgentAction,
  type AgentDecision,
  type AgentPick,
  type AgentSession,
  type AgentsStatus,
  type AgentUsage,
  type AgentUsageWindow,
  type ConnectedAgent,
} from "../../ipc/agents";
import { useIslandSettings } from "../../island/settingsAction";
import type { Size } from "../../island/geometry";
import { localeOf, useLang, useT, type Lang } from "../../i18n";
import { updateSettings, useSettings } from "../../settings/store";
import { TgEmptyState, TgSwitch } from "../../ui/primitives";
import { showClaudeConnection, RING_IN_PILL_FROM, describe, fullest, groupProjects, minutesSince, needsYou, requestDetail, requestLine, span, stepKind, stepText, usageTone } from "./format";
import { useAgentsNow, useRefreshState, reloadUsage } from "./store";
import "./agents.css";

const ignore = () => {};

/** The closed island while an agent works, or waits. */
export const AGENTS_ACTIVITY_SIZE: Size = [320, 34, 17];
/** The peek when one finishes, or starts to wait. */
export const AGENTS_PEEK_SIZE: Size = [380, 52, 24];
/** A permission asked: room for unobstructed command preview and clear actions. */
export const AGENTS_REQUEST_SIZE: Size = [480, 148, 28];
/** Claude Code found running: listen to it? */
export const AGENTS_OFFER_SIZE: Size = [430, 56, 26];
/** How long "Allow" is held for a risky command. */
const HOLD_MS = 900;

type T = ReturnType<typeof useT>["agents"];

export function AgentsIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c.6 4.6 3.4 7.4 8 8-4.6.6-7.4 3.4-8 8-.6-4.6-3.4-7.4-8-8 4.6-.6 7.4-3.4 8-8Z" />
    </svg>
  );
}

const glyph = (d: ReactNode, size = 14) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const TerminalIcon = () => glyph(<path d="m5 7 5 5-5 5M12 17h7" />);
const OpenIcon = () => glyph(<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" />, 13);
const KeyboardIcon = () => glyph(<path d="M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8" />);

const STEP_ICONS: Record<ReturnType<typeof stepKind>, ReactNode> = {
  file: glyph(
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
    </>,
  ),
  page: glyph(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.6 3.5 5.4 3.5 8.5s-1.1 5.9-3.5 8.5c-2.4-2.6-3.5-5.4-3.5-8.5s1.1-5.9 3.5-8.5Z" />
    </>,
  ),
  search: glyph(
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>,
  ),
  command: glyph(<path d="m5 7 5 5-5 5M12 17h7" />),
  other: glyph(<path d="M12 4c.5 3.8 2.6 5.9 6.5 6.5-3.9.6-6 2.7-6.5 6.5-.5-3.8-2.6-5.9-6.5-6.5 3.9-.6 6-2.7 6.5-6.5Z" />),
};

const tone = (s: AgentSession) => `agent--${needsYou(s) ? "waiting" : s.state}`;

const focus = (s: AgentSession) => {
  if (s.canFocus) focusAgent(s.id).catch(ignore);
};

const press = (run: () => void) => (e: React.MouseEvent) => {
  e.stopPropagation();
  run();
};

export function UsageRing({ used, size = 18 }: { used: number; size?: number }) {
  const stroke = size >= 18 ? 2.4 : 2;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const filled = Math.min(100, Math.max(0, used)) / 100;
  return (
    <svg className={`usage-ring usage-ring--${usageTone(used)}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="usage-ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
      <circle
        className="usage-ring-fill"
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${length * filled} ${length}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

function usageDetails(u: AgentUsage, t: T, now: number): string {
  const lines = u.windows.map((w) => {
    const parts = [t.usage(Math.round(w.used), t.window(w.minutes))];
    if (w.resetsAt) parts.push(t.resetsIn(span((w.resetsAt * 1000 - now) / 60_000, t.dayUnit)));
    if (w.fullIn) parts.push(t.fullIn(span(w.fullIn, t.dayUnit)));
    return parts.join(" · ");
  });
  const age = (now - u.updated) / 60_000;
  if (u.updated && age > 15) lines.push(t.heardAgo(span(age, t.dayUnit)));
  return lines.join("\n");
}

/** Closed island pill: icon left, concise activity middle, tabular count/duration right. */
export function AgentsActivity({ session, more, usage }: { session: AgentSession; more: number; usage?: AgentUsage }) {
  const t = useT().agents;
  const now = useAgentsNow();
  const alertOn = useSettings().agents.usageAlert;
  const limit = fullest(usage);
  return (
    <div className={`agent-activity ${tone(session)}`}>
      <span className="agent-icon">
        <AgentsIcon size={15} />
      </span>
      <span className="agent-activity-text">{describe(session, t)}</span>
      {alertOn && limit && limit.used >= RING_IN_PILL_FROM && (
        <span className="agent-activity-usage" title={t.usage(Math.round(limit.used), t.window(limit.minutes))}>
          <UsageRing used={limit.used} size={14} />
        </span>
      )}
      <span className="agent-activity-side">{more > 0 ? `+${more}` : needsYou(session) ? session.project : t.duration(minutesSince(session.since, now))}</span>
    </div>
  );
}

function ProviderIcon({ agent, size = 15 }: { agent: string; size?: number }) {
  if (agent === "claude") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 2.5v19M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M6.2 3.8l11.6 16.4M17.8 3.8 6.2 20.2" />
      </svg>
    );
  }
  if (agent === "codex") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.2a4.5 4.5 0 0 1 4.2 2.9 4.5 4.5 0 0 1 3 6.1 4.5 4.5 0 0 1-1.9 6.3 4.5 4.5 0 0 1-5.3 2.3 4.5 4.5 0 0 1-6.2-1.8 4.5 4.5 0 0 1-2.5-5.8 4.5 4.5 0 0 1 1.7-6.4A4.5 4.5 0 0 1 12 3.2Z" />
        <polygon points="12,8.3 15.2,10.2 15.2,13.8 12,15.7 8.8,13.8 8.8,10.2" />
      </svg>
    );
  }
  return <AgentsIcon size={size} />;
}

const RefreshIcon = () => glyph(<path d="M20 12a8 8 0 1 0-1.6 4.8M15 9l5 3 2.5-5" />, 13);
const ServicesIcon = () => glyph(<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0" />, 13);

function formatClockTime(ms: number, lang: Lang): string {
  return new Date(ms).toLocaleTimeString(localeOf(lang), { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatResetStamp(resetsAtSec: number, nowMs: number, lang: Lang): string {
  const target = new Date(resetsAtSec * 1000);
  const now = new Date(nowMs);
  const locale = localeOf(lang);
  const time = target.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
  const sameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();
  if (sameDay) return time;
  const diffDays = (target.getTime() - nowMs) / 86_400_000;
  const weekday = target.toLocaleDateString(locale, { weekday: "short" });
  if (diffDays < 7) return `${weekday} ${time}`;
  const day = target.getDate();
  const month = target.toLocaleDateString(locale, { month: "short" });
  return `${weekday} ${day} ${month}`;
}

function UsageCard({ usage, now, lang }: { usage: AgentUsage; now: number; lang: Lang }) {
  const t = useT().agents;
  return (
    <div className="usage-card" title={usageDetails(usage, t, now)}>
      <div className="usage-card-head">
        <span className="usage-card-title">
          <span className="usage-card-icon">
            <ProviderIcon agent={usage.agent} size={14} />
          </span>
          <strong>{t.providerName(usage.agent)}</strong>
          {usage.plan && <span className="usage-card-plan">{usage.plan}</span>}
        </span>
        {usage.account && <span className="usage-card-account">{usage.account}</span>}
      </div>
      <div className="usage-card-rows">
        {usage.windows.map((w: AgentUsageWindow, i: number) => {
          const baseName = t.usageWindowLong(w.minutes);
          const name = w.label ? `${baseName} · ${w.label}` : baseName;
          const pct = Math.min(100, Math.max(0, w.used));
          const toneClass = usageTone(w.used);
          return (
            <div key={`${w.minutes}:${w.label ?? i}`} className="usage-bar-item">
              <div className="usage-bar-meta">
                <span className="usage-bar-label">{name}</span>
                {w.resetsAt && (
                  <span className="usage-bar-reset">
                    {t.resets(formatResetStamp(w.resetsAt, now, lang))}
                  </span>
                )}
                <span className="usage-bar-pct">{Math.round(w.used)}%</span>
              </div>
              <div className="usage-bar-track">
                <div
                  className={`usage-bar-fill usage-bar-fill--${toneClass}`}
                  style={{ width: `${pct.toFixed(1)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Inline Services toggle drawer including Claude, Codex, Antigravity, and OpenCode. */
function ServicesDrawer({ onClose, status, setStatus }: {
  onClose(): void;
  status: AgentsStatus | null;
  setStatus(status: AgentsStatus): void;
}) {
  const openSettings = useIslandSettings();
  const t = useT().agents;
  const [busy, setBusy] = useState<string | null>(null);


  const list: Array<{ id: ConnectedAgent; name: string }> = [
    { id: "codex", name: t.providerName("codex") },
    { id: "claude", name: t.providerName("claude") },
    { id: "antigravity", name: t.providerName("antigravity") },
    { id: "opencode", name: t.providerName("opencode") },
  ];

  const toggle = (id: ConnectedAgent, on: boolean) => {
    setBusy(id);
    connectAgent(id, on)
      .then(setStatus)
      .catch(ignore)
      .finally(() => setBusy(null));
  };

  return (
    <div className="usage-services-drawer" onClick={(e) => e.stopPropagation()}>
      {list.map((svc) => {
        const st = status?.[svc.id] ?? "off";
        const on = st === "on";
        const missing = st === "missing" || st === "unreadable";
        return (
          <div key={svc.id} className="usage-service-row">
            <span className="usage-service-name">
              <ProviderIcon agent={svc.id} size={14} />
              <span>{svc.name}</span>
            </span>
            <span className="usage-service-right">
              <span className="usage-service-state">
                {missing ? t.serviceMissing : on ? t.serviceOn : t.serviceOff}
              </span>
              <TgSwitch
                size="sm"
                checked={on}
                label={svc.name}
                disabled={!status || missing || busy !== null}
                onChange={(next) => toggle(svc.id, next)}
              />
            </span>
          </div>
        );
      })}
      <div className="usage-services-foot">
        <button
          type="button"
          className="tg-btn tg-btn--ghost"
          onClick={press(() => {
            openSettings().catch(ignore);
            onClose();
          })}
        >
          {t.serviceSettings} ↗
        </button>
      </div>
    </div>
  );
}

export function UsageRow({ usage }: { usage: readonly AgentUsage[] }) {
  const t = useT().agents;
  const now = useAgentsNow();
  return (
    <div className="usage-row">
      {usage.map((u) => {
        const w = fullest(u);
        if (!w) return null;
        const soon = u.windows.map((x) => x.fullIn).filter((x): x is number => x != null);
        return (
          <span key={u.agent} className="usage-agent" title={usageDetails(u, t, now)}>
            <span className="usage-name">{t.name(u.agent)}</span>
            <UsageRing used={w.used} size={16} />
            <span className="usage-percent">{Math.round(w.used)}%</span>
            <span className="usage-length">{t.window(w.minutes)}</span>
            {soon.length > 0 && <span className="usage-soon">{t.fullIn(span(Math.min(...soon), t.dayUnit))}</span>}
          </span>
        );
      })}
    </div>
  );
}

function HoldButton({ label, disabled = false, onDone }: { label: string; disabled?: boolean; onDone(): void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };
  const start = () => {
    if (disabled || timer.current !== undefined) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      stop();
      onDone();
    }, HOLD_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`agent-button agent-button--danger ${holding ? "agent-button--holding" : ""}`}
      style={{ "--hold": `${HOLD_MS}ms` } as React.CSSProperties}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 0) start();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); stop(); } }}
    >
      <span className="agent-hold-fill" aria-hidden="true" />
      <span className="agent-hold-label">{label}</span>
    </button>
  );
}

/** Clear, safe approval bar: Deny (left, danger cue), Terminal, Always (outline), Allow (primary right). */
function Answers({
  session,
  pending,
  onAnswer,
}: {
  session: AgentSession;
  pending: boolean;
  onAnswer(decision: AgentDecision, always?: boolean): void;
}) {
  const t = useT().agents;
  const request = session.request;
  if (!request) return null;
  return (
    <div className="agent-answers">
      <button type="button" disabled={pending} className="agent-button agent-button--deny" onClick={press(() => onAnswer("deny"))}>
        {t.deny}
      </button>
      <button type="button" disabled={pending} className="agent-button agent-button--icon" title={t.terminalHint} aria-label={t.terminalHint} onClick={press(() => onAnswer("terminal"))}>
        <TerminalIcon />
      </button>
      <span className="agent-answers-spacer" />
      {request.always && !request.danger && (
        <button type="button" disabled={pending} className="agent-button agent-button--always" title={t.alwaysHint} onClick={press(() => onAnswer("allow", true))}>
          {t.always}
        </button>
      )}
      {request.danger ? (
        <HoldButton disabled={pending} label={t.hold} onDone={() => onAnswer("allow")} />
      ) : (
        <button type="button" disabled={pending} className="agent-button agent-button--main" onClick={press(() => onAnswer("allow"))}>
          {t.allow}
        </button>
      )}
    </div>
  );
}

function RequestHead({ session, aside, danger = false, onBack }: { session: AgentSession; aside: string; danger?: boolean; onBack?: () => void }) {
  const messages = useT();
  const t = messages.agents;
  return (
    <div className="agent-request-head">
      <span className="agent-icon">
        <AgentsIcon size={15} />
      </span>
      <span className="agent-request-who">
        <span className="agent-request-repo">{session.project}{session.worktree ? ` / ${session.worktree}` : ""}</span>
        <span className="agent-request-provider">{t.name(session.agent)}</span>
      </span>
      <span className={`agent-request-verb ${danger ? "agent-request-verb--danger" : ""}`}>{aside}</span>
      {onBack && (
        <button type="button" className="agent-review-back" onClick={press(onBack)} aria-label={messages.workflow.backToAgents} title={messages.workflow.backToAgents}>
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m9.5 4-4 4 4 4" /></svg>
        </button>
      )}
    </div>
  );
}

/**
 * Permission card: shows repository/worktree, unobstructed command or diff
 * preview (never ellipsis-truncated), safe action hierarchy, and inline errors.
 */
export function AgentsRequest({ session, onBack }: { session: AgentSession; onBack?: () => void }) {
  const t = useT().agents;
  const request = session.request;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setPending(false);
    setError(false);
  }, [request?.id]);

  if (!request) return null;
  const line = requestLine(request, t.request);
  const plan = request.tool === "ExitPlanMode" && request.detail;
  const fullCommand = !request.diff && !plan ? (requestDetail(request) ?? line.what) : null;

  const submit = (decision: AgentDecision, always = false) => {
    if (pending) return;
    setPending(true);
    setError(false);
    decideAgent(request.id, decision, undefined, always)
      .catch(() => {
        setPending(false);
        setError(true);
      });
  };

  return (
    <div
      className={`agent-request ${request.danger ? "agent--danger" : "agent--waiting"}`}
      onKeyDown={(e) => {
        if (pending || e.metaKey || e.ctrlKey || e.altKey) return;
        const target = e.target as HTMLElement | null;
        if (target?.tagName === "BUTTON" || target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
        const key = e.key.toLowerCase();
        if (key === "d") {
          e.preventDefault();
          submit("deny");
        } else if (key === "t") {
          e.preventDefault();
          submit("terminal");
        } else if (e.key === "Enter" && !request.danger) {
          e.preventDefault();
          submit("allow");
        }
      }}
    >
      <RequestHead session={session} aside={request.danger ? `${t.danger} · ${line.verb}` : line.verb} danger={request.danger} onBack={onBack} />
      {plan ? (
        <div className="agent-request-plan" onClick={(e) => e.stopPropagation()}>
          {request.detail}
        </div>
      ) : fullCommand ? (
        <div className="agent-command-wrap" onClick={(e) => e.stopPropagation()}>
          <pre className="agent-command-box" tabIndex={0}>{fullCommand}</pre>
          {line.size && <span className="agent-request-size">{line.size}</span>}
        </div>
      ) : (
        (line.what || line.size) && (
          <div className="agent-request-what" title={line.what ?? undefined}>
            {line.what && <code>{line.what}</code>}
            {line.size && <span className="agent-request-size">{line.size}</span>}
          </div>
        )
      )}
      {!plan && request.diff && (
        <div className="agent-diff" onClick={(e) => e.stopPropagation()}>
          {request.diff.map((l, i) => (
            <div key={i} className={`agent-diff-line agent-diff-line--${l.kind === "+" ? "add" : l.kind === "-" ? "del" : "same"}`}>
              <span className="agent-diff-sign">{l.kind}</span>
              <span className="agent-diff-text">{l.text || " "}</span>
            </div>
          ))}
        </div>
      )}
      {error && <div className="agent-request-error" role="alert">{t.actionFailed}</div>}
      <Answers session={session} pending={pending} onAnswer={submit} />
    </div>
  );
}

/** Multi-step question card with Back support and error recovery. */
export function AgentsQuestion({ session, onBack }: { session: AgentSession; onBack?: () => void }) {
  const t = useT().agents;
  const request = session.request;
  const questions = request?.questions ?? [];
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<AgentPick[]>(() => questions.map(() => []));
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!typing) return;
    agentKeyboard(true).catch(ignore);
    requestAnimationFrame(() => input.current?.focus());
    return () => {
      agentKeyboard(false).catch(ignore);
    };
  }, [typing]);

  if (!request || questions.length === 0) return null;
  const question = questions[Math.min(at, questions.length - 1)];
  const mine = Array.isArray(picked[at]) ? (picked[at] as number[]) : [];
  const last = at === questions.length - 1;
  const send = (all: AgentPick[]) => {
    if (pending) return;
    setPending(true);
    setError(false);
    decideAgent(request.id, "allow", all).catch(() => {
      setPending(false);
      setError(true);
    });
  };
  const answerWith = (answer: AgentPick) => {
    const next = picked.map((p, i) => (i === at ? answer : p));
    setPicked(next);
    if (last) send(next);
    else setAt(at + 1);
  };
  const pick = (index: number) =>
    press(() => {
      if (pending) return;
      if (!question.multiSelect) return answerWith([index]);
      setPicked(picked.map((p, i) => (i !== at ? p : mine.includes(index) ? mine.filter((x) => x !== index) : [...mine, index])));
    });
  const typed = () => {
    const value = text.trim();
    if (!value || pending) return;
    setTyping(false);
    setText("");
    answerWith(value);
  };
  return (
    <div className="agent-request agent-question agent--waiting">
      <RequestHead
        session={session}
        onBack={onBack}
        aside={questions.length > 1 ? t.question(at + 1, questions.length) : question.multiSelect ? t.several : (question.header ?? t.asks)}
      />
      <div className="agent-question-text">{question.question}</div>
      {typing ? (
        <form
          className="agent-type"
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault();
            typed();
          }}
        >
          <input
            ref={input}
            className="agent-type-input"
            value={text}
            placeholder={t.typeAnswer}
            aria-label={t.typeAnswer}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setTyping(false);
              }
            }}
          />
        </form>
      ) : (
        <div className="agent-options" role={question.multiSelect ? "group" : "radiogroup"}>
          {question.options.map((o, i) => (
            <button
              key={o.label}
              type="button"
              role={question.multiSelect ? "checkbox" : "radio"}
              aria-checked={mine.includes(i)}
              disabled={pending}
              className={`agent-option ${mine.includes(i) ? "agent-option--on" : ""}`}
              title={o.description}
              onClick={pick(i)}
            >
              {question.multiSelect && <span className="agent-check" aria-hidden="true" />}
              <span className="agent-option-label">{o.label}</span>
              {o.description && <span className="agent-option-desc">{o.description}</span>}
            </button>
          ))}
        </div>
      )}
      {error && <div className="agent-request-error" role="alert">{t.actionFailed}</div>}
      <div className="agent-answers">
        {typing ? (
          <>
            <button type="button" className="agent-button" onClick={press(() => setTyping(false))}>
              {t.cancel}
            </button>
            <span className="agent-answers-spacer" />
            <button type="button" className="agent-button agent-button--main" disabled={pending || !text.trim()} onClick={press(typed)}>
              {last ? t.send : t.next}
            </button>
          </>
        ) : (
          <>
            {at > 0 && (
              <button type="button" disabled={pending} className="agent-button" onClick={press(() => setAt(at - 1))}>
                {t.back}
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              className="agent-button agent-button--deny"
              onClick={press(() => {
                setPending(true);
                decideAgent(request.id, "deny").catch(() => {
                  setPending(false);
                  setError(true);
                });
              })}
            >
              {t.skip}
            </button>
            <button type="button" disabled={pending} className="agent-button" onClick={press(() => setTyping(true))}>
              <KeyboardIcon />
              {t.other}
            </button>
            <button
              type="button"
              disabled={pending}
              className="agent-button agent-button--icon"
              title={t.terminalHint}
              aria-label={t.terminalHint}
              onClick={press(() => {
                setPending(true);
                decideAgent(request.id, "terminal").catch(() => {
                  setPending(false);
                  setError(true);
                });
              })}
            >
              <TerminalIcon />
            </button>
            {question.multiSelect && (
              <>
                <span className="agent-answers-spacer" />
                <button type="button" className="agent-button agent-button--main" disabled={pending || mine.length === 0} onClick={press(() => answerWith(mine))}>
                  {last ? t.send : t.next}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function AgentsPeek({ session }: { session: AgentSession }) {
  const t = useT().agents;
  return (
    <div
      className={`agent-peek ${tone(session)} ${session.canFocus ? "agent-peek--link" : ""}`}
      role={session.canFocus ? "button" : undefined}
      tabIndex={session.canFocus ? 0 : undefined}
      title={session.canFocus ? t.open : undefined}
      onClick={session.canFocus ? press(() => focus(session)) : undefined}
      onKeyDown={
        session.canFocus
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                focus(session);
              }
            }
          : undefined
      }
    >
      <span className="agent-peek-icon">
        <AgentsIcon size={16} />
      </span>
      <span className="agent-peek-text">
        <span className="agent-peek-title">
          {session.project}{session.worktree ? ` / ${session.worktree}` : ""} · {t.name(session.agent)}
        </span>
        <span className="agent-peek-state">{session.state === "question" ? t.asks : describe(session, t)}</span>
      </span>
      {session.canFocus && (
        <span className="agent-peek-go" aria-hidden="true">
          <TerminalIcon />
        </span>
      )}
    </div>
  );
}

export function AgentsOffer({ state, onConnect, onLater }: { state: "ask" | "done" | "failed"; onConnect(): void; onLater(): void }) {
  const t = useT().agents;
  return (
    <div className="agent-offer agent--working">
      <span className="agent-peek-icon">
        <AgentsIcon size={16} />
      </span>
      <span className="agent-peek-text">
        <span className="agent-peek-title">{t.offerTitle}</span>
        <span className="agent-offer-text">{state === "done" ? t.offerDone : state === "failed" ? t.offerFailed : t.offerText}</span>
      </span>
      {state === "ask" && (
        <span className="agent-answers agent-answers--compact">
          <button type="button" className="agent-button" onClick={press(onLater)}>
            {t.offerLater}
          </button>
          <button type="button" className="agent-button agent-button--main" onClick={press(onConnect)}>
            {t.offerConnect}
          </button>
        </span>
      )}
    </div>
  );
}

function Step({ session, step, index }: { session: AgentSession; step: AgentAction; index: number }) {
  const t = useT().agents;
  const kind = stepKind(step);
  const opens = Boolean(step.link) && (kind === "file" || kind === "page" || kind === "search");
  const label = kind === "page" ? t.openLink : kind === "search" ? t.search : t.openFile;
  if (opens) {
    return (
      <button
        type="button"
        className={`agent-step agent-step--link ${step.failed ? "agent-step--failed" : ""}`}
        title={`${label} · ${step.link}`}
        onClick={press(() => openAgentStep(session.id, index).catch(ignore))}
      >
        <span className="agent-step-icon">{STEP_ICONS[kind]}</span>
        <span className="agent-step-text">{stepText(step, t)}</span>
        {step.failed && <span className="agent-step-failed">{t.stepFailed}</span>}
        <span className="agent-step-open" aria-hidden="true">
          <OpenIcon />
        </span>
      </button>
    );
  }
  return (
    <div
      className={`agent-step ${step.failed ? "agent-step--failed" : ""}`}
      title={step.target ?? undefined}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="agent-step-icon">{STEP_ICONS[kind]}</span>
      <span className="agent-step-text">{stepText(step, t)}</span>
      {step.failed && <span className="agent-step-failed">{t.stepFailed}</span>}
    </div>
  );
}

export function AgentsPanel({
  rows,
  focusId,
  steps,
  usage,
  onFocus,
  onShow,
}: {
  rows: readonly AgentSession[];
  focusId: string | null;
  steps: number;
  usage: readonly AgentUsage[];
  onFocus(id: string): void;
  onShow(id: string): void;
}) {
  const messages = useT();
  const t = messages.agents;
  const workflow = messages.workflow;
  const lang = useLang();
  const now = useAgentsNow();
  const settings = useSettings();
  const alertOn = settings.agents.usageAlert;
  const refreshState = useRefreshState();
  const refreshing = refreshState === "loading";
  const [servicesOpen, setServicesOpen] = useState(false);
  const [connections, setConnections] = useState<AgentsStatus | null>(null);
  useEffect(() => {
    let live = true;
    const check = () => getAgentsStatus().then((next) => {
      if (live) setConnections(next);
    }).catch(ignore);
    check();
    window.addEventListener("focus", check);
    return () => {
      live = false;
      window.removeEventListener("focus", check);
    };
  }, [refreshState]);
  const showClaude = showClaudeConnection(connections, rows, usage);
  const waiting = rows.filter(needsYou);
  const projects = groupProjects(rows.filter((session) => !needsYou(session)));
  const groups = waiting.length ? [waiting, ...projects] : projects;

  const latestUpdated = usage.reduce((acc, u) => Math.max(acc, u.updated || 0), 0);
  const orderedUsage = [...usage].sort((a, b) => {
    const rank = (name: string) => (name === "codex" ? 0 : name === "claude" ? 1 : name === "antigravity" ? 2 : 3);
    return rank(a.agent) - rank(b.agent) || a.agent.localeCompare(b.agent);
  });

  const toggleAlert = () => {
    updateSettings((old) => ({
      ...old,
      agents: { ...old.agents, usageAlert: !alertOn },
    })).catch(ignore);
  };

  const status = refreshState === "idle"
    ? latestUpdated > 0 ? t.usageUpdated(formatClockTime(latestUpdated, lang)) : ""
    : t.refreshStatus[refreshState];

  return (
    <div className="agent-panel" onClick={(e) => e.stopPropagation()}>
      <div className="usage-header">
        <div className="usage-alert-toggle">
          <span>{t.usageAlertLabel}</span>
          <TgSwitch size="sm" checked={alertOn} label={t.usageAlertLabel} onChange={toggleAlert} />
        </div>
        <div className="usage-header-actions">
          {settings.agents.usage && (
            <>
              <span className="usage-updated" role="status">{status}</span>
              <button
                type="button"
                className={`tg-icon-btn ${refreshing ? "tg-icon-btn--busy" : ""}`}
                aria-label={t.usageRefresh}
                aria-busy={refreshing}
                disabled={refreshing}
                title={refreshing ? status : t.usageRefresh}
                onClick={press(reloadUsage)}
              >
                <RefreshIcon />
              </button>
            </>
          )}
          <button
            type="button"
            className={`usage-pill-btn ${servicesOpen ? "usage-pill-btn--on" : ""}`}
            aria-expanded={servicesOpen}
            onClick={press(() => setServicesOpen((v) => !v))}
          >
            <ServicesIcon />
            <span>{t.usageServices}</span>
          </button>
        </div>
      </div>

      {servicesOpen ? (
        <ServicesDrawer status={connections} setStatus={setConnections} onClose={() => setServicesOpen(false)} />
      ) : (
        <>
          {showClaude && (
            <div className="claude-connection">
              <ProviderIcon agent="claude" size={15} />
              <strong>{t.providerName("claude")}</strong>
              <span>{t.serviceOn}</span>
              <span>{t.claudeWaiting}</span>
            </div>
          )}
          {orderedUsage.length > 0 && (
            <div className={`usage-grid ${orderedUsage.length === 1 ? "usage-grid--single" : ""}`}>
              {orderedUsage.map((u) => (
                <UsageCard key={u.agent} usage={u} now={now} lang={lang} />
              ))}
            </div>
          )}

          {!showClaude && rows.length === 0 && orderedUsage.length === 0 && (
            <TgEmptyState icon={<AgentsIcon size={20} />} title={t.empty} hint={workflow.reviewShortcut} />
          )}

          {rows.length > 0 && (
            <div className="agent-sessions-block">
              {orderedUsage.length > 0 && (
                <div className="agent-sessions-divider">
                  <span>{t.usageSessions}</span>
                </div>
              )}
              {groups.map((group) => (
                <Fragment key={group === waiting ? "approval-queue" : `project:${group[0].projectKey || group[0].project}`}>
                  {group === waiting || projects.length > 1 ? (
                    <h3 className={`agent-project-heading ${group === waiting ? "agent-project-heading--waiting" : ""}`} title={group === waiting ? workflow.reviewShortcut : group[0].projectKey}>
                      {group === waiting ? workflow.pendingApprovals : group[0].project}
                    </h3>
                  ) : null}
                  {group.map((s) => {
                    const open = s.id === focusId;
                    return (
                      <div key={s.id} className={`agent-session ${open ? "agent-session--open" : ""}`} onPointerEnter={() => onFocus(s.id)}>
                        <div
                          className={`agent-row ${tone(s)} ${s.canFocus ? "agent-row--link" : ""}`}
                          role={s.canFocus ? "button" : undefined}
                          tabIndex={s.canFocus ? 0 : undefined}
                          title={s.canFocus ? t.open : undefined}
                          onClick={s.canFocus ? press(() => focus(s)) : (e) => e.stopPropagation()}
                          onKeyDown={
                            s.canFocus
                              ? (e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    focus(s);
                                  }
                                }
                              : undefined
                          }
                        >
                          <span className="agent-dot" />
                          <span className="agent-text">
                            <span className="agent-title">
                              <span className="agent-repo">{s.project}{s.worktree ? ` / ${s.worktree}` : ""}</span>
                              <span className="agent-name">{t.providerName(s.agent)}</span>
                            </span>
                            <span className="agent-sub">{s.request ? requestSummary(s, t) : describe(s, t)}</span>
                          </span>
                          {s.request ? (
                            <button type="button" className="agent-button agent-button--main agent-button--small" onClick={press(() => onShow(s.id))}>
                              {t.show}
                            </button>
                          ) : (
                            <span className="agent-time">{t.duration(minutesSince(s.since, now))}</span>
                          )}
                        </div>
                        {open && (s.context != null || steps > 0) && (
                          <div className="agent-steps">
                            {s.context != null && (
                              <div className="agent-step agent-context">
                                <span className="agent-step-icon">
                                  <UsageRing used={s.context} size={13} />
                                </span>
                                <span className="agent-step-text">{t.context(Math.round(s.context))}</span>
                              </div>
                            )}
                            {s.recent.slice(0, steps).map((step, i) => (
                              <Step key={`${step.at}:${i}`} session={s} step={step} index={i} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function requestSummary(s: AgentSession, t: T): string {
  const request = s.request!;
  if (request.questions) return request.questions[0].question;
  const line = requestLine(request, t.request);
  return [line.verb, line.what, line.size].filter(Boolean).join(" ");
}
