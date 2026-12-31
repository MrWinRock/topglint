import { expect, it } from "vitest";
import { deleteNote, editNote, EMPTY, loadNotes, saveNotes, selectedText } from "./notebook";

it("saves plain text and selection across restarts, then deletes only the selected note", () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; } };
  const first = editNote(loadNotes(storage), "One");
  const second = editNote({ ...first, selected: null }, "Another");
  const edited = editNote(second, "<plain text>\nสวัสดี");
  saveNotes(storage, edited);
  const reopened = loadNotes(storage);
  expect(selectedText(reopened)).toBe("<plain text>\nสวัสดี");
  expect(reopened.notes).toHaveLength(2);
  saveNotes(storage, deleteNote(reopened));
  expect(loadNotes(storage)).toEqual(first);
  expect(deleteNote(first)).toEqual(EMPTY);
});

it("skips untouched drafts, preserves an intentional edit to empty, and recovers on typing", () => {
  expect(editNote(EMPTY, "  \n")).toBe(EMPTY);
  const cleared = editNote(editNote(EMPTY, "first"), "");
  expect(selectedText(cleared)).toBe("");
  expect(editNote(cleared, "recovered").notes).toHaveLength(1);
});

it("rejects unreadable data and surfaces write errors without replacing saved notes", () => {
  expect(() => loadNotes({ getItem: () => "{}" })).toThrow("Invalid notebook");
  expect(() => saveNotes({ setItem() { throw new Error("quota"); } }, EMPTY)).toThrow("quota");
});
