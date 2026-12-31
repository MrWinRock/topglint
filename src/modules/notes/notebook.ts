export interface Notebook {
  notes: { id: string; text: string }[];
  selected: string | null;
}

export const EMPTY: Notebook = { notes: [], selected: null };
const KEY = "topglint.notes.v1";

export function loadNotes(storage: Pick<Storage, "getItem">): Notebook {
  const raw = storage.getItem(KEY);
  if (raw === null) return EMPTY;
  const value = JSON.parse(raw);
  if (!Array.isArray(value?.notes) || !value.notes.every((n: Notebook["notes"][number]) =>
    typeof n?.id === "string" && typeof n.text === "string")) throw new Error("Invalid notebook");
  if (value.selected !== null && !value.notes.some((note: Notebook["notes"][number]) => note.id === value.selected))
    throw new Error("Invalid selection");
  return value;
}

export function saveNotes(storage: Pick<Storage, "setItem">, book: Notebook) {
  storage.setItem(KEY, JSON.stringify(book));
}

export function selectedText(book: Notebook) {
  return book.notes.find(n => n.id === book.selected)?.text ?? "";
}

export function editNote(book: Notebook, text: string): Notebook {
  if (!book.selected) {
    if (!text.trim()) return book;
    const id = crypto.randomUUID();
    return { selected: id, notes: [{ id, text }, ...book.notes] };
  }
  return { ...book, notes: book.notes.map(n => n.id === book.selected ? { ...n, text } : n) };
}

export function deleteNote(book: Notebook): Notebook {
  const notes = book.notes.filter(n => n.id !== book.selected);
  return { notes, selected: notes[0]?.id ?? null };
}
