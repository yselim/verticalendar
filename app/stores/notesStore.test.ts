/* Runs the real SQL against Node's built-in SQLite; only the notification API is faked. */
import * as Notifications from "expo-notifications"

import { useNotesStore } from "@/stores/notesStore"
import {
  addToDoItemToDB,
  addToDoListToDB,
  deleteToDoItemFromDB,
  getFutureCalendarItemsFromNow,
  getPastCalendarItemsFromNow,
  getToDoItemsByListId,
  initDatabase,
  reorderToDoItemsInDB,
  restoreToDoItemInDB,
} from "@/utils/database"
import { toDateKey } from "@/utils/date"
import { syncAllReminders } from "@/utils/notifications"
import type { IToDoItem } from "types/types"

const mockScheduled = new Map<string, any>()

jest.mock("expo-sqlite", () => {
  const { DatabaseSync } = jest.requireActual("node:sqlite")
  const db = new DatabaseSync(":memory:")
  return {
    openDatabaseSync: () => ({
      execSync: (sql: string) => db.exec(sql),
      runSync: (sql: string, params: any[] = []) => ({
        lastInsertRowId: Number(db.prepare(sql).run(...params).lastInsertRowid),
      }),
      getAllSync: (sql: string, params: any[] = []) => db.prepare(sql).all(...params),
      getFirstSync: (sql: string, params: any[] = []) => db.prepare(sql).get(...params) ?? null,
      withTransactionSync: (task: () => void) => {
        db.exec("BEGIN")
        task()
        db.exec("COMMIT")
      },
    }),
  }
})

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => {} },
}))

jest.mock("expo-notifications", () => ({
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  SchedulableTriggerInputTypes: { DATE: "date" },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true }),
  setNotificationChannelAsync: jest.fn(async () => null),
  getNotificationChannelsAsync: async () => [],
  deleteNotificationChannelAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async (request) =>
    mockScheduled.set(request.identifier, request),
  ),
  cancelScheduledNotificationAsync: jest.fn(async (id) => mockScheduled.delete(id)),
  getAllScheduledNotificationsAsync: async () => [...mockScheduled.values()],
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 20))
const store = () => useNotesStore.getState()
const dayKey = (offset: number) => {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return toDateKey(date)
}
const texts = (key: string) => {
  store().fetchNotes(key)
  return store().notes[key].map((note) => note.description)
}

beforeAll(() => initDatabase())

describe("order", () => {
  it("keeps the drag-drop order of day items after a restart", () => {
    const key = dayKey(10)
    ;["a", "b", "c"].forEach((text) => store().addNote(key, text))
    const [a, b, c] = store().notes[key]
    store().reorderNotes(key, [c, a, b])
    initDatabase() // runs on every launch
    expect(texts(key)).toEqual(["c", "a", "b"])
  })

  it("keeps the drag-drop order of list rows after a restart", () => {
    const listId = addToDoListToDB(1, "list")
    ;["a", "b", "c"].forEach((text) => addToDoItemToDB(listId, text))
    const [a, b, c] = getToDoItemsByListId(listId) as IToDoItem[]
    reorderToDoItemsInDB(listId, [c, a, b])
    initDatabase()
    const rows = getToDoItemsByListId(listId) as IToDoItem[]
    expect(rows.map((row) => row.content)).toEqual(["c", "a", "b"])
  })

  it("puts a moved item at the end of the new day", () => {
    const [from, to] = [dayKey(11), dayKey(12)]
    store().addNote(to, "x")
    store().addNote(to, "y")
    store().addNote(from, "moved")
    store().moveNoteToDate(store().notes[from][0].id, to)
    expect(store().notes[to].map((note) => note.description)).toEqual(["x", "y", "moved"])
    expect(texts(to)).toEqual(["x", "y", "moved"])
    expect(texts(from)).toEqual([])
  })
})

describe("undo", () => {
  it("restores a day item at its old position", () => {
    const key = dayKey(13)
    ;["a", "b", "c"].forEach((text) => store().addNote(key, text))
    const deleted = store().deleteNote(store().notes[key][1].id)
    expect(texts(key)).toEqual(["a", "c"])
    store().restoreNote(deleted!)
    expect(texts(key)).toEqual(["a", "b", "c"])
  })

  it("restores a list row at its old position", () => {
    const listId = addToDoListToDB(1, "list")
    ;["a", "b", "c"].forEach((text) => addToDoItemToDB(listId, text))
    const before = getToDoItemsByListId(listId) as IToDoItem[]
    deleteToDoItemFromDB(before[1].id)
    restoreToDoItemInDB(before[1])
    expect(getToDoItemsByListId(listId)).toEqual(before)
  })
})

describe("reminders", () => {
  it("follows time, text, date, delete and undo, even when the day isn't loaded", async () => {
    const key = dayKey(20)
    store().addNote(key, "call")
    const { id } = store().notes[key][0]
    const identifier = `note-${id}`
    useNotesStore.setState({ notes: {} })

    store().updateNote(id, { note_time: "09:30" })
    await flush()
    const request = mockScheduled.get(identifier)
    expect(request.trigger.channelId).toMatch(/^reminder-/)
    expect(request.trigger.delivery).toBe("alarmClock")
    expect(toDateKey(request.trigger.date)).toBe(key)
    expect(request.trigger.date.getHours()).toBe(9)
    expect(request.trigger.date.getMinutes()).toBe(30)

    store().updateNote(id, { description: "call mom" })
    store().moveNoteToDate(id, dayKey(21))
    await flush()
    expect(mockScheduled.get(identifier).content.body).toBe("call mom")
    expect(toDateKey(mockScheduled.get(identifier).trigger.date)).toBe(dayKey(21))

    const deleted = store().deleteNote(id)
    await flush()
    expect(mockScheduled.has(identifier)).toBe(false)

    store().restoreNote(deleted!)
    await flush()
    expect(mockScheduled.has(identifier)).toBe(true)

    store().updateNote(id, { note_time: null })
    await flush()
    expect(mockScheduled.has(identifier)).toBe(false)
  })

  it("doesn't schedule past items and removes notifications of older app versions", async () => {
    const key = dayKey(-1)
    store().addNote(key, "yesterday")
    store().updateNote(store().notes[key][0].id, { note_time: "10:00" })
    mockScheduled.set("old-uuid", { identifier: "old-uuid" })
    syncAllReminders()
    await flush()
    expect(mockScheduled.size).toBe(0)
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled()
  })
})

it("splits past and future by local time", () => {
  const today = dayKey(0)
  const now = new Date()
  const minutes = now.getHours() * 60 + now.getMinutes()
  if (minutes < 2 || minutes > 1437) return // the neighbouring minute is on another day
  const time = (offset: number) => {
    const total = minutes + offset
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
  }
  store().addNote(today, "just passed")
  store().addNote(today, "coming up")
  const [passed, coming] = store().notes[today]
  store().updateNote(passed.id, { note_time: time(-2) })
  store().updateNote(coming.id, { note_time: time(2) })
  const names = (notes: { description: string }[]) => notes.map((note) => note.description)
  expect(names(getPastCalendarItemsFromNow())).toContain("just passed")
  expect(names(getFutureCalendarItemsFromNow())).toContain("coming up")
  expect(names(getPastCalendarItemsFromNow())).not.toContain("coming up")
})
