import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { startDrag } from "@crabnebula/tauri-plugin-drag";
import * as shelf from "../../ipc/shelf";
import type { ShelfItem } from "../../ipc/shelf";
import { dragPaths } from "./batch";
import { formatSize } from "./format";
import { CloseIcon, PhoneIcon, TrayIcon } from "./icons";
import { PhoneShare } from "./PhoneShare";
import { useShelf } from "./store";
import { localeOf, useLang, useT } from "../../i18n";
import { TgConfirmButton, TgEmptyState } from "../../ui/primitives";
import "./shelf.css";

const ignore = () => {};
const DRAG_THRESHOLD = 5;

function Tile({ item, onShare, selection, toggle, report }: {
  item: ShelfItem;
  selection: ShelfItem[];
  onShare(): void;
  toggle(): void;
  report(message: string): void;
}) {
  const messages = useT();
  const t = messages.shelf;
  const locale = localeOf(useLang());
  const selected = selection.some(entry => entry.id === item.id);
  const icon = useRef<Promise<string> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [failed, setFailed] = useState(false);

  const prepareIcon = () => {
    icon.current ??= shelf.dragIcon(item.id).catch(() => item.path);
  };

  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      aria-label={item.name}
      className="shelf-tile"
      data-selected={selected}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      title={item.path}
      onPointerEnter={prepareIcon}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        report("");
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        dragged.current = false;
      }}
      onPointerMove={(e) => {
        const from = start.current;
        if (!from || dragged.current) return;
        if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < DRAG_THRESHOLD) return;
        dragged.current = true;
        start.current = null;
        prepareIcon();
        const batch = selected ? selection : [item];
        Promise.all([icon.current!, shelf.checkBatch(batch.map(entry => entry.id))])
          .then(([iconPath, available]) => {
            if (!dragged.current) return;
            const paths = dragPaths(batch, available);
            if (!paths) return report("File unavailable");
            return startDrag({ item: paths, icon: iconPath, mode: "copy" });
          })
          .catch(() => report("Couldn’t drag files"));
      }}
      onPointerCancel={() => { start.current = null; dragged.current = false; }}
      onPointerUp={(e) => {
        if (start.current && !dragged.current) {
          if (e.ctrlKey || e.shiftKey) toggle();
          else shelf.openItem(item.id).catch(() => report("File unavailable"));
        }
        start.current = null;
        dragged.current = false;
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          if (e.key === " ") toggle();
          else shelf.openItem(item.id).catch(() => report("File unavailable"));
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        shelf.revealItem(item.id).catch(ignore);
      }}
    >
      <input type="checkbox" className="shelf-check" checked={selected} aria-label={`Select ${item.name}`}
        onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onChange={toggle} />
      <div className={`shelf-thumb shelf-thumb--${item.kind}`}>
        {!failed && <img src={item.thumbnail} alt="" draggable={false} onError={() => setFailed(true)} />}
        <button
          type="button"
          className="shelf-remove"
          aria-label={t.remove}
          title={t.remove}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            shelf.removeItem(item.id).catch(ignore);
          }}
        >
          <CloseIcon size={9} />
        </button>
        {item.kind !== "folder" && (
          <button
            type="button"
            className="shelf-send"
            aria-label={t.send}
            title={t.send}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onShare();
            }}
          >
            <PhoneIcon size={11} />
          </button>
        )}
      </div>
      <span className="shelf-name">{item.name}</span>
      {item.size !== null && <span className="shelf-size">{formatSize(item.size, locale, messages.sizeUnits)}</span>}
    </motion.div>
  );
}

/** The Shelf tab: clean single drop zone during file drag, otherwise files or phone share. */
export function ShelfView({ dragging }: { dragging: boolean }) {
  const t = useT().shelf;
  const items = useShelf();
  const row = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, report] = useState("");
  const selection = items.filter(item => selected.includes(item.id));
  const [sending, setSending] = useState<number[] | null>(null);
  const sent = sending && items.filter((i) => sending.includes(i.id));

  // During drag, replace the task body with a single unmistakable drop target.
  if (dragging) {
    return (
      <div className="shelf-drop-zone" role="status">
        <TrayIcon size={22} />
        <span className="shelf-drop-title">{t.dropHere}</span>
        <span className="shelf-drop-hint">{t.dropHint}</span>
      </div>
    );
  }

  if (items.length === 0) {
    return <TgEmptyState icon={<TrayIcon size={20} />} title={t.empty} />;
  }

  const files = (selection.length ? selection : items).filter((i) => i.kind !== "folder");

  if (sent && sent.length > 0) {
    return (
      <div className="shelf">
        <PhoneShare items={sent} onBack={() => setSending(null)} />
      </div>
    );
  }

  return (
    <div className="shelf" onClick={(e) => e.stopPropagation()}>
      <div className="shelf-head">
        <span className="shelf-count" role="status">{error || (selection.length ? `${selection.length} of ${items.length} selected` : t.count(items.length))}</span>
        <span className="shelf-head-actions">
          {selection.length > 0 && <button className="shelf-clear" onClick={() => { setSelected([]); report(""); }}>Deselect</button>}
          {files.length > 0 && (
            <button
              type="button"
              className="shelf-clear"
              onClick={(e) => {
                e.stopPropagation();
                setSending(files.map((i) => i.id));
              }}
            >
              <PhoneIcon size={11} />
              {selection.length ? `Send ${files.length} to phone` : files.length > 1 ? t.sendAll : t.send}
            </button>
          )}
          <TgConfirmButton
            className="shelf-clear"
            label={t.clear}
            confirmLabel={t.clearConfirm}
            onConfirm={() => {
              shelf.clearShelf().catch(ignore);
            }}
          />
        </span>
      </div>
      <div
        ref={row}
        className="shelf-row"
        onWheel={(e) => {
          if (row.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current.scrollLeft += e.deltaY;
        }}
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <Tile key={item.id} item={item} onShare={() => setSending([item.id])}
              selection={selection} report={report} toggle={() => {
                report("");
                setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]);
              }} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
