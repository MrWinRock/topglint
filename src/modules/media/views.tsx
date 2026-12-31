// SPDX-License-Identifier: GPL-3.0-only
//
// Parts of the player are adapted from Bloom's CompactMediaPlayer and media
// controls (src/CompactMediaPlayer.tsx and src/App.tsx, commit fa32e83,
// https://github.com/SehajveerSingh2005/bloom), Copyright © 2026 Sehajveer
// Singh, GPL-3.0-only: the cover flip between tracks, the skip buttons' push
// animation and the seekable progress bar.
// Changes: driven by Topglint's media store and module sizes; own glyphs
// instead of SF Symbols; commands sent at once instead of after the skip
// animation; progress drawn per frame with a transform; Quiet Intelligence
// layout with synced lyrics, keyboard-accessible seek, and stable controls.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useAnimate,
  useMotionValue,
  useMotionValueEvent,
  type MotionValue,
} from "motion/react";
import * as media from "../../ipc/media";
import type { MediaState } from "../../ipc/media";
import type { Size } from "../../island/geometry";
import type { Surface } from "../../machine/island-machine";
import { NoteIcon, PauseIcon, PlayIcon, RepeatIcon, ShuffleIcon, SkipIcon } from "./icons";
import { activeLine, fitFontSize, useLyrics, wordsSung, type LyricLine } from "./lyrics";
import { Marquee } from "./Marquee";
import { formatRemaining, formatTime, positionAt, trackKey } from "./progress";
import { markMediaSkip, setOptimisticPlaying, setOptimisticRepeat, setOptimisticShuffle, useMedia } from "./store";
import { useT } from "../../i18n";
import { activityWidth } from "../../island/geometry";
import { frameCadence } from "./cadence";
import { useSettings } from "../../settings/store";
import "./media.css";

const ignore = () => {};

/** Sizes of the media views; lyrics make room for themselves. */
export function mediaSize(
  surface: Surface,
  state: MediaState | null | undefined,
  lyrics: "word" | "phrase" | null,
): Size | undefined {
  const hasLyrics = lyrics !== null;
  if (surface === "activity") {
    if (lyrics === "word") return [236, 34, 17];
    if (lyrics === "phrase") return [320, 34, 17];
    if (state?.title) return [activityWidth(state.title, 92, 148, 398), 34, 17];
    return undefined;
  }
  if (surface === "expanded") {
    if (!state) return undefined;
    return hasLyrics ? [650, 176, 28] : [420, 176, 28];
  }
  return undefined;
}

/** Drive the progress transform and lyric clock without rendering React on every frame. */
function usePlaybackClock(state: MediaState): MotionValue<number> {
  const fps = useSettings().general.mediaFps;
  const clock = useMotionValue(positionAt(state, Date.now()) ?? 0);
  useEffect(() => {
    clock.set(positionAt(state, Date.now()) ?? 0);
    if (!state.playing || state.positionMs === null || state.positionAt <= 0) return;
    const due = frameCadence(fps);
    const tick = (now: number) => {
      if (due(now)) {
        const position = positionAt(state, Date.now()) ?? 0;
        clock.set(position);
        if (state.durationMs !== null && position >= state.durationMs) return;
      }
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, clock, fps]);
  return clock;
}

/** Cover art with smooth flip between tracks; crisp note fallback when absent. */
function Art({ url, size, radius }: { url: string | null; size: number; radius: number }) {
  return (
    <div className="media-art" style={{ width: size, height: size, borderRadius: radius }}>
      <AnimatePresence mode="wait" initial={false}>
        {url ? (
          <motion.img
            key={url}
            src={url}
            alt=""
            draggable={false}
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : (
          <motion.div
            key="none"
            className="media-art-none"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <NoteIcon size={Math.round(size * 0.42)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Compact playback bars. Stepped keyframes keep GPU cost minimal. */
function Bars({ playing, height = 11 }: { playing: boolean; height?: number }) {
  return (
    <span className={`media-bars ${playing ? "media-bars--playing" : ""}`} style={{ height }} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function accentStyle(accent: string): CSSProperties {
  return { "--accent": accent } as CSSProperties;
}

function useSungWords(lines: LyricLine[], clock: MotionValue<number>): { index: number; sung: number } {
  const initial = () => {
    const index = activeLine(lines, clock.get());
    return { index, sung: wordsSung(lines[index], clock.get()) };
  };
  const [at, setAt] = useState(initial);
  const ref = useRef(at);
  useMotionValueEvent(clock, "change", (pos) => {
    const index = activeLine(lines, pos);
    const sung = wordsSung(lines[index], pos);
    if (index !== ref.current.index || sung !== ref.current.sung) {
      ref.current = { index, sung };
      setAt(ref.current);
    }
  });
  return at;
}

function CurrentWord({ lines, state }: { lines: LyricLine[]; state: MediaState }) {
  const clock = usePlaybackClock(state);
  const { index, sung } = useSungWords(lines, clock);
  const line = lines[index];
  const word = line && sung > 0 ? line.words[sung - 1].text : line && !line.text ? "♪" : "";
  return (
    <span className="media-word">
      <AnimatePresence initial={false} mode="popLayout">
        {word && (
          <motion.span
            key={`${index}:${sung}`}
            className="media-word-text"
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -6, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {word}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Compact pill while music plays: artwork, synced lyric or title, subtle bars. */
export function MediaActivity() {
  const { state, accent } = useMedia();
  const lines = useLyrics(state);
  return (
    <div className="media-activity" style={accentStyle(accent)}>
      <Art url={state?.artwork ?? null} size={20} radius={6} />
      {state && lines ? (
        <CurrentWord key={trackKey(state)} lines={lines} state={state} />
      ) : state?.title ? (
        <span className="media-activity-title" title={state.title}>{state.title}</span>
      ) : null}
      <Bars playing={state?.playing ?? false} />
    </div>
  );
}

/** A new track: cover, title and artist for a moment. */
export function MediaPeek() {
  const t = useT().media;
  const { state, accent } = useMedia();
  return (
    <div className="media-peek" style={accentStyle(accent)}>
      <Art url={state?.artwork ?? null} size={28} radius={8} />
      <div className="media-text">
        <Marquee text={state?.title || t.nowPlaying} className="media-title" />
        <span className="media-artist">{state?.artist}</span>
      </div>
      <Bars playing={state?.playing ?? false} />
    </div>
  );
}

function SkipButton({ back, disabled, onPress }: { back: boolean; disabled: boolean; onPress(): void }) {
  const t = useT().media;
  const [scope, animateIn] = useAnimate();
  const dir = back ? -1 : 1;
  const press = () => {
    if (disabled) return;
    onPress();
    const ease = [0.22, 1, 0.36, 1] as const;
    animateIn(".skip-front", { x: [0, 24 * dir] }, { duration: 0.16, ease });
    animateIn(".skip-back", { x: [-24 * dir, 0] }, { duration: 0.16, ease });
  };
  return (
    <motion.button
      type="button"
      className="media-btn"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        press();
      }}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      aria-label={back ? t.previous : t.next}
      title={back ? t.previous : t.next}
    >
      <span ref={scope} className="skip-wrap">
        <span className="skip-layer skip-back" style={{ transform: `translateX(${-24 * dir}px)` }}>
          <SkipIcon size={18} back={back} />
        </span>
        <span className="skip-layer skip-front">
          <SkipIcon size={18} back={back} />
        </span>
      </span>
    </motion.button>
  );
}

function PlayButton({ state }: { state: MediaState }) {
  const t = useT().media;
  return (
    <motion.button
      type="button"
      className="media-btn media-btn--play"
      disabled={!state.canPlayPause}
      onClick={(e) => {
        e.stopPropagation();
        setOptimisticPlaying(!state.playing);
        media.playPause().catch(ignore);
      }}
      whileTap={{ scale: 0.94 }}
      aria-label={state.playing ? t.pause : t.play}
      title={state.playing ? t.pause : t.play}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state.playing ? "pause" : "play"}
          className="media-btn-glyph"
          initial={{ opacity: 0, scale: 0.78 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.78 }}
          transition={{ duration: 0.1 }}
        >
          {state.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

const NEXT_REPEAT: Record<media.RepeatMode, media.RepeatMode> = { none: "list", list: "track", track: "none" };

function ShuffleButton({ state }: { state: MediaState }) {
  const t = useT().media;
  const on = state.shuffle === true;
  const disabled = !state.canShuffle;
  return (
    <motion.button
      type="button"
      className={`media-btn media-btn--small ${on ? "media-btn--on" : ""}`}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        const next = !on;
        setOptimisticShuffle(next);
        media.setShuffle(next).catch(ignore);
      }}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      aria-label={t.shuffle}
      aria-pressed={on}
      title={t.shuffle}
    >
      <ShuffleIcon size={16} />
    </motion.button>
  );
}

function RepeatButton({ state }: { state: MediaState }) {
  const t = useT().media;
  const mode = state.repeat ?? "none";
  const active = mode !== "none";
  const disabled = !state.canRepeat;
  const label = mode === "track" ? t.repeatOne : mode === "list" ? t.repeatAll : t.repeat;
  return (
    <motion.button
      type="button"
      className={`media-btn media-btn--small ${active ? "media-btn--on" : ""}`}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        const next = NEXT_REPEAT[mode];
        setOptimisticRepeat(next);
        media.setRepeat(next).catch(ignore);
      }}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      aria-label={label}
      aria-pressed={active}
      title={label}
    >
      <RepeatIcon size={16} one={mode === "track"} />
    </motion.button>
  );
}

function Progress({ state, clock }: { state: MediaState; clock: MotionValue<number> }) {
  const t = useT().media;
  const duration = state.durationMs ?? 0;
  const [dragging, setDragging] = useState<number | null>(null);
  const [second, setSecond] = useState(() => Math.floor(clock.get() / 1000));
  const shown = dragging ?? second * 1000;
  const fraction = useMotionValue(duration > 0 ? clock.get() / duration : 0);
  useMotionValueEvent(clock, "change", (pos) => {
    fraction.set(duration > 0 ? pos / duration : 0);
    const s = Math.floor(pos / 1000);
    if (s !== second) setSecond(s);
  });

  const commit = () => {
    if (dragging === null) return;
    media.seek(dragging).catch(ignore);
    setDragging(null);
  };

  return (
    <div className="media-progress">
      <span className="media-time">{formatTime(shown)}</span>
      <div className="media-track">
        <motion.div className="media-fill" style={{ scaleX: dragging !== null && duration > 0 ? dragging / duration : fraction }} />
        {state.canSeek && (
          <input
            type="range"
            className="media-seek"
            min={0}
            max={duration}
            step={500}
            value={shown}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging(clock.get());
            }}
            onChange={(e) => setDragging(Number(e.target.value))}
            onPointerUp={commit}
            onKeyUp={commit}
            onClick={(e) => e.stopPropagation()}
            aria-label={t.position}
          />
        )}
      </div>
      <span className="media-time media-time--end">{formatRemaining(shown, duration)}</span>
    </div>
  );
}

const ROW = 27;
const LYRICS_HEIGHT = ROW * 5;
const ROWS_ABOVE = 1;
const LYRIC_FONT = { size: 14.5, min: 11, weight: 700 };

let measureCanvas: HTMLCanvasElement | null = null;

function useFittedSizes(lines: LyricLine[], width: number): number[] {
  const [sizes, setSizes] = useState<number[]>([]);
  useEffect(() => {
    if (width <= 0) return;
    measureCanvas ??= document.createElement("canvas");
    const ctx = measureCanvas.getContext("2d");
    if (!ctx) return;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display");
    ctx.font = `${LYRIC_FONT.weight} ${LYRIC_FONT.size}px ${family}`;
    setSizes(
      lines.map((l) => fitFontSize(ctx.measureText(l.text || "♪").width, width, LYRIC_FONT.size, LYRIC_FONT.min)),
    );
  }, [lines, width]);
  return sizes;
}

function Lyrics({ lines, clock, canSeek }: { lines: LyricLine[]; clock: MotionValue<number>; canSeek: boolean }) {
  const { index, sung } = useSungWords(lines, clock);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const sizes = useFittedSizes(lines, width);
  const y = useMotionValue((ROWS_ABOVE - Math.max(index, 0)) * ROW);
  const first = useRef(true);

  useEffect(() => {
    if (box.current) setWidth(box.current.clientWidth);
  }, []);

  useEffect(() => {
    const target = (ROWS_ABOVE - Math.max(index, 0)) * ROW;
    if (first.current) {
      first.current = false;
      y.set(target);
      return;
    }
    const controls = animate(y, target, { type: "spring", stiffness: 260, damping: 32 });
    return () => controls.stop();
  }, [index, y]);

  return (
    <div ref={box} className="lyrics" style={{ height: LYRICS_HEIGHT }}>
      <motion.div className="lyrics-track" style={{ y }}>
        {lines.map((line, i) => (
          <button
            key={i}
            type="button"
            disabled={!canSeek}
            className={`lyric ${canSeek ? "lyric--seek" : ""}`}
            data-distance={Math.min(3, Math.abs(i - index))}
            style={{ height: ROW, fontSize: sizes[i] ?? LYRIC_FONT.size }}
            onClick={(e) => {
              e.stopPropagation();
              if (canSeek) media.seek(line.time).catch(ignore);
            }}
          >
            {i === index && line.words.length > 0
              ? line.words.map((w, k) => (
                  <span key={k} className={`lyric-word ${k < sung ? "lyric-word--sung" : ""}`}>
                    {w.text}{" "}
                  </span>
                ))
              : line.text || "♪"}
          </button>
        ))}
      </motion.div>
    </div>
  );
}

export function MediaExpanded() {
  const { state, accent } = useMedia();
  if (!state) return null;
  return <Player state={state} accent={accent} />;
}

const SWIPE_PAUSE_MS = 450;

/** Compact source switcher strip when multiple apps have active audio sessions. */
function Sources({ state }: { state: MediaState }) {
  const t = useT().media;
  if (state.sources.length < 2) return null;
  return (
    <div className="media-sources" role="tablist" aria-label={t.sources}>
      {state.sources.map((s, i) => (
        <button
          key={s.id}
          type="button"
          role="tab"
          aria-selected={s.id === state.source}
          aria-label={t.source(i + 1, state.sources.length)}
          title={t.source(i + 1, state.sources.length)}
          className={`media-source ${s.id === state.source ? "media-source--on" : ""} ${s.playing ? "media-source--playing" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            if (s.id !== state.source) media.select(s.id).catch(ignore);
          }}
        >
          <span className="media-source-bar" />
        </button>
      ))}
    </div>
  );
}

function useSourceSwipe(state: MediaState) {
  const last = useRef(0);
  return (e: React.WheelEvent) => {
    if (state.sources.length < 2 || Math.abs(e.deltaX) < 30 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    const now = Date.now();
    if (now - last.current < SWIPE_PAUSE_MS) return;
    last.current = now;
    const at = state.sources.findIndex((s) => s.id === state.source);
    const step = e.deltaX > 0 ? 1 : -1;
    const next = state.sources[(at + step + state.sources.length) % state.sources.length];
    if (next) media.select(next.id).catch(ignore);
  };
}

function Player({ state, accent }: { state: MediaState; accent: string }) {
  const t = useT().media;
  const clock = usePlaybackClock(state);
  const lines = useLyrics(state);
  const swipe = useSourceSwipe(state);
  const hadLyricsRef = useRef(false);
  if (lines && lines.length > 0) hadLyricsRef.current = true;
  else if (lines === null) hadLyricsRef.current = false;
  const reserveLyrics = Boolean(lines) || (lines === undefined && hadLyricsRef.current);

  return (
    <div className={`media-expanded ${reserveLyrics ? "media-expanded--wide" : ""}`} style={accentStyle(accent)} onWheel={swipe}>
      {!reserveLyrics && <Art url={state.artwork} size={140} radius={19} />}
      <div className="media-player">
        <div className="media-head">
          {reserveLyrics && <Art url={state.artwork} size={60} radius={12} />}
          <div className="media-text">
            <Marquee text={state.title || t.unknownTitle} className="media-title media-title--lg" />
            <span className="media-artist">{state.artist}</span>
          </div>
        </div>
        {state.durationMs !== null ? <Progress state={state} clock={clock} /> : <div className="media-progress" />}
        <div className="media-controls">
          <ShuffleButton state={state} />
          <SkipButton
            back
            disabled={!state.canPrevious}
            onPress={() => {
              markMediaSkip();
              media.previous().catch(ignore);
            }}
          />
          <PlayButton state={state} />
          <SkipButton
            back={false}
            disabled={!state.canNext}
            onPress={() => {
              markMediaSkip();
              media.next().catch(ignore);
            }}
          />
          <RepeatButton state={state} />
        </div>
        <Sources state={state} />
      </div>
      {lines && <Lyrics key={trackKey(state)} lines={lines} clock={clock} canSeek={state.canSeek} />}
    </div>
  );
}
