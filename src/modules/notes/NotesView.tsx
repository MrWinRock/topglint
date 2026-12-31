import { useContext, useEffect, useRef, useState } from "react";
import { useIsPresent } from "motion/react";
import { DismissIsland } from "../../island/settingsAction";
import { agentKeyboard } from "../../ipc/agents";
import { TgConfirmButton } from "../../ui/primitives";
import { deleteNote, editNote, EMPTY, loadNotes, saveNotes, selectedText, type Notebook } from "./notebook";
import "./notes.css";

export function NotesIcon({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M5 3h14a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm10 18v-6h6M7 8h10M7 12h6"/>
  </svg>;
}

// Keep unsaved edits available across panel closes, even if storage is full.
let session: Notebook | undefined;
let failed = false;
let unreadable = false;
function current() {
  if (!session) {
    try { session = loadNotes(localStorage); }
    catch { unreadable = true; session = EMPTY; }
  }
  return session;
}

export function NotesView({ focusOnOpen }: { focusOnOpen: boolean }) {
  const dismiss = useContext(DismissIsland);
  const [book, setBook] = useState(current);
  const [text, setText] = useState(() => selectedText(book));
  const [error, setError] = useState(failed);
  const input = useRef<HTMLTextAreaElement>(null);
  const present = useIsPresent();
  const [editing, setEditing] = useState(focusOnOpen);
  useEffect(() => {
    if (!present || !editing) return;
    let active = true;
    const focus = () => { if (active) input.current?.focus({ preventScroll: true }); };
    focus();
    agentKeyboard(true).then(focus).catch(() => {});
    return () => { active = false; agentKeyboard(false).catch(() => {}); };
  }, [editing, present]);

  function commit(next: Notebook) {
    session = next;
    setBook(next);
    try {
      if (unreadable) throw new Error("Storage unavailable");
      saveNotes(localStorage, next);
      failed = false;
    } catch { failed = true; }
    setError(failed);
  }

  function select(next: Notebook) {
    commit(next);
    setText(selectedText(next));
    setEditing(true);
    input.current?.focus();
  }

  return <div className="notes-panel" onClick={e => e.stopPropagation()}>
    <aside>
      <button className="notes-add" onClick={() => select({ ...book, selected: null })}>+ New note</button>
      <div className="notes-list">
        {book.notes.map(note => <button key={note.id} aria-pressed={note.id === book.selected}
          onClick={() => select({ ...book, selected: note.id })}>
          {note.text.trim().split("\n", 1)[0] || "Untitled"}
        </button>)}
      </div>
    </aside>
    <section>
      <textarea aria-label="Quick note" placeholder="Write a note…" ref={input}
        spellCheck={false} autoComplete="off" value={text} onPointerDown={() => setEditing(true)} onFocus={() => setEditing(true)}
        onBlur={() => setEditing(false)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
            dismiss();
          }
        }}
        onChange={event => {
          const value = event.target.value;
          setText(value);
          const next = editNote(book, value);
          if (next !== book) commit(next);
        }} />
      <footer>
        <span role="status" data-error={error || unreadable}>{error || unreadable ? "Unsaved · kept this session only" : book.selected ? "Saved locally" : "On this device"}</span>
        {book.selected && <TgConfirmButton key={book.selected} className="notes-delete" label="Delete" confirmLabel="Delete note?" onConfirm={() => select(deleteNote(book))} />}
      </footer>
    </section>
  </div>;
}
