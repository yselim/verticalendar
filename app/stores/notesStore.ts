import { create } from "zustand"

import {
  addItemToDB,
  deleteNoteFromDB,
  getItemById,
  getItemsByDate,
  getItemsInRange,
  moveItemToDate,
  reorderItemsInDB,
  restoreItemInDB,
  updateItem,
} from "@/utils/database"
import { syncReminder } from "@/utils/notifications"
import { INote, INotesCollection } from "types/types"

interface NotesStore {
  notes: INotesCollection
  /** Loads one day ("YYYY-MM-DD"). */
  fetchNotes: (dateKey: string) => void
  /** Loads all days between two date keys (inclusive) with a single query. */
  loadRange: (fromKey: string, toKey: string) => void
  /** Reloads everything that is loaded, e.g. after a backup was restored. */
  reloadAll: () => void
  addNote: (dateKey: string, description: string) => void
  updateNote: (noteId: number, patch: Partial<Pick<INote, "description" | "note_time">>) => void
  /** Deletes the note and returns it, so that it can be passed to `restoreNote`. */
  deleteNote: (noteId: number) => INote | null
  restoreNote: (note: INote) => void
  moveNoteToDate: (noteId: number, newDate: string) => void
  reorderNotes: (dateKey: string, reorderedNotes: INote[]) => void
}

/**
 * Every action writes to SQLite first and then re-reads only the affected days. The database is the
 * single source of truth, so actions also work for notes whose day isn't loaded yet, and the arrays
 * of other days keep their references (their rows don't re-render).
 */
export const useNotesStore = create<NotesStore>((set, get) => ({
  notes: {},

  fetchNotes: (dateKey) => {
    const dayNotes = getItemsByDate(dateKey)
    set((state) => ({ notes: { ...state.notes, [dateKey]: dayNotes } }))
  },

  loadRange: (fromKey, toKey) => {
    const loaded: INotesCollection = {}
    for (const note of getItemsInRange(fromKey, toKey)) {
      ;(loaded[note.note_date] ??= []).push(note)
    }
    set((state) => {
      const outsideRange = Object.entries(state.notes).filter(
        ([dateKey]) => dateKey < fromKey || dateKey > toKey,
      )
      return { notes: { ...Object.fromEntries(outsideRange), ...loaded } }
    })
  },

  reloadAll: () => {
    const dateKeys = Object.keys(get().notes)
    set({ notes: Object.fromEntries(dateKeys.map((key) => [key, getItemsByDate(key)])) })
  },

  addNote: (dateKey, description) => {
    addItemToDB(dateKey, description)
    get().fetchNotes(dateKey)
  },

  updateNote: (noteId, patch) => {
    const note = getItemById(noteId)
    if (!note) return
    const updated = { ...note, ...patch }
    updateItem(noteId, updated.description, updated.note_time)
    get().fetchNotes(note.note_date)
    // The reminder shows the description, so it changes with either field
    if (updated.note_time || note.note_time) syncReminder(noteId)
  },

  deleteNote: (noteId) => {
    const note = getItemById(noteId)
    if (!note) return null
    deleteNoteFromDB(noteId)
    get().fetchNotes(note.note_date)
    if (note.note_time) syncReminder(noteId)
    return note
  },

  restoreNote: (note) => {
    restoreItemInDB(note)
    get().fetchNotes(note.note_date)
    if (note.note_time) syncReminder(note.id)
  },

  moveNoteToDate: (noteId, newDate) => {
    const note = getItemById(noteId)
    if (!note || note.note_date === newDate) return
    moveItemToDate(noteId, newDate)
    get().fetchNotes(note.note_date)
    get().fetchNotes(newDate)
    if (note.note_time) syncReminder(noteId)
  },

  reorderNotes: (dateKey, reorderedNotes) => {
    // Show the new order right away; the rows keep their references
    set((state) => ({ notes: { ...state.notes, [dateKey]: reorderedNotes } }))
    reorderItemsInDB(dateKey, reorderedNotes)
  },
}))
