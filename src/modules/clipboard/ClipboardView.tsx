import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import * as clip from "../../ipc/clipboard";
import type { ClipItem } from "../../ipc/clipboard";
import { setIslandKeyboard } from "../../ipc/island";
import { CloseIcon } from "../shelf/icons";
import { filterClips, timeAgo } from "./format";
import { CheckIcon, ClipboardIcon, LinkIcon, PinIcon } from "./icons";
import { useClipboard } from "./store";
import { useT } from "../../i18n";
import { TgConfirmButton, TgEmptyState } from "../../ui/primitives";
import "./clipboard.css";

const ignore = () => {};
const COPIED_MS = 1100;

function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Body({ item }: { item: ClipItem }) {
  if (item.kind === "image" && item.thumbnail) {
    return <img className="clip-image" src={item.thumbnail} alt={item.preview} draggable={false} />;
  }
  if (item.kind === "link") {
    return (
      <div className="clip-link">
        <span className="clip-host">
          <LinkIcon size={12} />
          {item.host}
        </span>
        <span className="clip-url">{item.preview}</span>
      </div>
    );
  }
  return <p className="clip-text">{item.preview}</p>;
}

function Card({ item, now }: { item: ClipItem; now: number }) {
  const messages = useT();
  const t = messages.clipboard;
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const triggerCopy = () => {
    clip
      .copyItem(item.id)
      .then(() => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), COPIED_MS);
      })
      .catch(ignore);
  };

  return (
    <motion.div
      layout
      className={`clip-card ${item.pinned ? "clip-card--pinned" : ""}`}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      title={item.kind === "image" ? item.preview : undefined}
    >
      <button className="clip-copy" aria-label={`Copy ${item.preview}`} onClick={triggerCopy} />
      <div className="clip-body">
        <Body item={item} />
      </div>
      <div className="clip-foot">
        {item.pinned && <PinIcon size={10} filled />}
        <span>{item.kind === "image" ? item.preview : timeAgo(item.copiedAt, now, messages.time)}</span>
      </div>
      <div className="clip-actions">
        <button
          type="button"
          aria-label={item.pinned ? t.unpin : t.pin}
          title={item.pinned ? t.unpin : t.pin}
          className={item.pinned ? "clip-action--on" : ""}
          onPointerDown={stop}
          onClick={(e) => {
            stop(e);
            clip.pinItem(item.id, !item.pinned).catch(ignore);
          }}
        >
          <PinIcon size={11} filled={item.pinned} />
        </button>
        <button
          type="button"
          aria-label={t.remove}
          title={t.remove}
          onPointerDown={stop}
          onClick={(e) => {
            stop(e);
            clip.removeClip(item.id).catch(ignore);
          }}
        >
          <CloseIcon size={9} />
        </button>
      </div>
      <AnimatePresence>
        {copied && (
          <motion.div
            className="clip-copied"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <CheckIcon size={15} />
            {t.copied}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** The Clipboard tab: session history with fast inline filter and keyboard-accessible cards. */
export function ClipboardView() {
  const t = useT().clipboard;
  const items = useClipboard();
  const [pinned, setPinned] = useState(false);
  const now = useNow();
  const row = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState("");

  useEffect(() => () => setIslandKeyboard(false), []);

  const filtered = useMemo(() => filterClips(items, filter, pinned), [items, filter, pinned]);

  useEffect(() => {
    if (!items.length) setIslandKeyboard(false);
  }, [items.length]);

  if (items.length === 0) {
    return <TgEmptyState icon={<ClipboardIcon size={20} />} title={t.empty} />;
  }

  const unpinned = items.some((i) => !i.pinned);
  return (
    <div className="clip" onFocus={() => setIslandKeyboard(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIslandKeyboard(false); }}
      onClick={(e) => e.stopPropagation()}>
      <div className="clip-head">
        <span className="clip-count">{t.count(filtered.length)}</span>
        <div className="clip-head-right">
          <button type="button" className="clip-clear" aria-pressed={pinned} onClick={() => setPinned(!pinned)}>
            <PinIcon size={11} filled={pinned} /> Pinned
          </button>
          <input
            className="clip-filter"
            type="search"
            value={filter}
            placeholder={t.filterPlaceholder}
            aria-label={t.filterPlaceholder}
            onChange={(e) => setFilter(e.target.value)}
          />
          {unpinned && !pinned && (
            <TgConfirmButton
              className="clip-clear"
              label={t.clear}
              confirmLabel={t.clearConfirm}
              title={t.pinnedStay}
              onConfirm={() => {
                clip.clearClipboard().catch(ignore);
              }}
            />
          )}
        </div>
      </div>
      <div
        ref={row}
        className="clip-row"
        onWheel={(e) => {
          if (row.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current.scrollLeft += e.deltaY;
        }}
      >
        {!filtered.length && <span role="status" className="clip-count">{filter.trim() ? "No matching clips" : "No pinned clips"}</span>}
        <AnimatePresence initial={false}>
          {filtered.map((item) => (
            <Card key={item.id} item={item} now={now} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
