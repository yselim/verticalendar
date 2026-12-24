import * as SQLite from "expo-sqlite"

import type { INote, IToDoItem } from "types/types"

const db = SQLite.openDatabaseSync("verticalendar.db")

const ITEM_COLUMNS = "id, note_date, note_time, description, order_index"

export const initDatabase = () => {
  // Write-ahead logging: far fewer disk syncs per write, which matters on slow phone storage.
  // Never copy the .db file directly (recent writes may still be in the -wal file); use
  // exportDatabase().
  db.execSync("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")

  db.execSync(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_date TEXT NOT NULL,
      note_time TEXT,
      description TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 0,
      notification_id TEXT
    );
  `)

  db.execSync(`
    CREATE TABLE IF NOT EXISTS tab_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tab_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)

  db.execSync(`
    CREATE TABLE IF NOT EXISTS todo_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tab_id INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT 'Yeni Liste',
      order_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)

  db.execSync(`
    CREATE TABLE IF NOT EXISTS todo_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      list_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      order_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // Migration: add notification_id column if it doesn't exist yet
  try {
    db.execSync(`ALTER TABLE items ADD COLUMN notification_id TEXT;`)
  } catch {
    // Column already exists — ignore
  }

  try {
    db.execSync(`ALTER TABLE tab_notes ADD COLUMN order_index INTEGER NOT NULL DEFAULT 0;`)
  } catch {
    // Column already exists — ignore
  }

  // NOTE: Do not backfill order_index here (e.g. `SET order_index = id WHERE order_index = 0`).
  // initDatabase runs on every launch, and reorders legitimately write index 0 for the first row,
  // so such a backfill would undo the user's drag-drop order on each restart.
  // Rows with equal order_index fall back to `id ASC` in every query.

  try {
    db.execSync(`ALTER TABLE todo_items ADD COLUMN completed INTEGER NOT NULL DEFAULT 0;`)
  } catch {
    // Column already exists — ignore
  }

  try {
    db.execSync(`ALTER TABLE todo_lists ADD COLUMN title TEXT NOT NULL DEFAULT 'Yeni Liste';`)
  } catch {
    // Column already exists — ignore
  }

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_items_note_date ON items (note_date);
    CREATE INDEX IF NOT EXISTS idx_todo_items_list_id ON todo_items (list_id);
  `)
}

/** Writes a complete, single-file copy of the database to `path` (which must not exist yet). */
export const exportDatabase = (path: string) => {
  db.runSync("VACUUM INTO ?", [path])
}

/**
 * Replaces all data with the contents of another database file. Works on the open connection, so
 * no restart is needed. Throws, without changing anything, if the file isn't a VertiCalendar backup.
 */
export const importDatabase = (directory: string, fileName: string) => {
  const source = SQLite.openDatabaseSync(fileName, { useNewConnection: true }, directory)
  try {
    const row = source.getFirstSync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('items', 'tab_notes', 'todo_lists', 'todo_items')",
    )
    if (!row?.count) throw new Error("Not a VertiCalendar backup")
    SQLite.backupDatabaseSync({ sourceDatabase: source, destDatabase: db })
  } finally {
    source.closeSync()
  }
  initDatabase()
}

/** Adds an item at the end of its day. */
export const addItemToDB = (noteDate: string, description: string) => {
  db.runSync(
    `INSERT INTO items (note_date, description, order_index)
     VALUES (?, ?, (SELECT COALESCE(MAX(order_index), -1) + 1 FROM items WHERE note_date = ?))`,
    [noteDate, description, noteDate],
  )
}

/** Puts a deleted item back with its original id and position. */
export const restoreItemInDB = (note: INote) => {
  db.runSync(
    "INSERT OR IGNORE INTO items (id, note_date, note_time, description, order_index) VALUES (?, ?, ?, ?, ?)",
    [note.id, note.note_date, note.note_time, note.description, note.order_index],
  )
}

export const getItemById = (id: number) => {
  return db.getFirstSync<INote>(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`, [id])
}

export const getItemsByDate = (noteDate: string) => {
  return db.getAllSync<INote>(
    `SELECT ${ITEM_COLUMNS} FROM items WHERE note_date = ? ORDER BY order_index ASC, id ASC`,
    [noteDate],
  )
}

export const getItemsInRange = (fromDate: string, toDate: string) => {
  return db.getAllSync<INote>(
    `SELECT ${ITEM_COLUMNS} FROM items WHERE note_date BETWEEN ? AND ?
     ORDER BY note_date ASC, order_index ASC, id ASC`,
    [fromDate, toDate],
  )
}

/** Items from today on that have a time, i.e. candidates for a reminder. */
export const getItemsWithTime = () => {
  return db.getAllSync<INote>(
    `SELECT ${ITEM_COLUMNS} FROM items
     WHERE note_time IS NOT NULL AND note_date >= date('now', 'localtime')
     ORDER BY note_date ASC, note_time ASC`,
  )
}

// note_date and note_time are already local, so they are compared as text with the local "now"
export const getPastCalendarItemsFromNow = () => {
  return db.getAllSync<INote>(
    `SELECT ${ITEM_COLUMNS} FROM items
     WHERE note_date || ' ' || COALESCE(note_time, '23:59') < strftime('%Y-%m-%d %H:%M', 'now', 'localtime')
     ORDER BY note_date DESC, COALESCE(note_time, '23:59') DESC, order_index ASC, id ASC`,
  )
}

export const getFutureCalendarItemsFromNow = () => {
  return db.getAllSync<INote>(
    `SELECT ${ITEM_COLUMNS} FROM items
     WHERE note_date || ' ' || COALESCE(note_time, '23:59') >= strftime('%Y-%m-%d %H:%M', 'now', 'localtime')
     ORDER BY note_date ASC, COALESCE(note_time, '23:59') ASC, order_index ASC, id ASC`,
  )
}

export const deleteNoteFromDB = (id: number) => {
  db.runSync("DELETE FROM items WHERE id = ?", [id])
}

export const updateItem = (id: number, description: string, noteTime: string | null) => {
  db.runSync("UPDATE items SET description = ?, note_time = ? WHERE id = ?", [
    description,
    noteTime,
    id,
  ])
}

export const reorderItemsInDB = (noteDate: string, items: { id: number }[]) => {
  db.withTransactionSync(() => {
    items.forEach((item, index) => {
      db.runSync("UPDATE items SET order_index = ? WHERE id = ? AND note_date = ?", [
        index,
        item.id,
        noteDate,
      ])
    })
  })
}

/** Moves an item to the end of another day. */
export const moveItemToDate = (id: number, newDate: string) => {
  db.runSync(
    `UPDATE items SET note_date = ?,
       order_index = (SELECT COALESCE(MAX(order_index), -1) + 1 FROM items WHERE note_date = ?)
     WHERE id = ?`,
    [newDate, newDate, id],
  )
}

export const addTabNoteToDB = (tabId: number, content: string, orderIndex?: number) => {
  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM tab_notes WHERE tab_id = ?", [
    tabId,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex =
    orderIndex !== undefined ? orderIndex : (maxRow?.max_order ?? -1) + 1

  const result = db.runSync(
    "INSERT INTO tab_notes (tab_id, content, order_index) VALUES (?, ?, ?)",
    [tabId, content, nextOrderIndex],
  )
  return result.lastInsertRowId
}

export const updateTabNoteInDB = (id: number, content: string) => {
  db.runSync("UPDATE tab_notes SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    content,
    id,
  ])
}

export const getTabNotesByTabId = (tabId: number) => {
  return db.getAllSync(
    "SELECT id, tab_id, content, order_index, created_at, updated_at FROM tab_notes WHERE tab_id = ? ORDER BY order_index ASC, id ASC",
    [tabId],
  )
}

export const getTabNoteById = (id: number) => {
  return db.getFirstSync(
    "SELECT id, tab_id, content, order_index, created_at, updated_at FROM tab_notes WHERE id = ?",
    [id],
  )
}

export const deleteTabNoteFromDB = (id: number) => {
  db.runSync("DELETE FROM tab_notes WHERE id = ?", [id])
}

export const reorderTabNotesInDB = (tabId: number, notes: { id: number }[]) => {
  db.withTransactionSync(() => {
    notes.forEach((note, index) => {
      db.runSync("UPDATE tab_notes SET order_index = ? WHERE id = ? AND tab_id = ?", [index, note.id, tabId])
    })
  })
}

export const moveTabNoteToTabInDB = (id: number, targetTabId: number) => {
  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM tab_notes WHERE tab_id = ?", [
    targetTabId,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex = (maxRow?.max_order ?? -1) + 1

  db.runSync(
    "UPDATE tab_notes SET tab_id = ?, order_index = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [targetTabId, nextOrderIndex, id],
  )
}

export const copyTabNoteInDB = (id: number) => {
  const source = db.getFirstSync("SELECT tab_id, content FROM tab_notes WHERE id = ?", [
    id,
  ]) as { tab_id?: number; content?: string } | null

  if (!source?.tab_id || source.content === undefined) return null

  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM tab_notes WHERE tab_id = ?", [
    source.tab_id,
  ]) as { max_order?: number | null } | null

  const nextOrderIndex = (maxRow?.max_order ?? -1) + 1

  const result = db.runSync(
    "INSERT INTO tab_notes (tab_id, content, order_index) VALUES (?, ?, ?)",
    [source.tab_id, source.content, nextOrderIndex],
  )

  return result.lastInsertRowId
}

export const addToDoListToDB = (tabId: number, title: string, orderIndex?: number) => {
  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM todo_lists WHERE tab_id = ?", [
    tabId,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex = orderIndex !== undefined ? orderIndex : (maxRow?.max_order ?? -1) + 1

  const result = db.runSync(
    "INSERT INTO todo_lists (tab_id, title, order_index) VALUES (?, ?, ?)",
    [tabId, title, nextOrderIndex],
  )

  return result.lastInsertRowId
}

export const getToDoListsByTabId = (tabId: number) => {
  return db.getAllSync(
    `SELECT
      l.id,
      l.tab_id,
      l.title,
      l.order_index,
      l.created_at,
      l.updated_at,
      (
        SELECT i.content
        FROM todo_items i
        WHERE i.list_id = l.id
        ORDER BY i.order_index ASC, i.id ASC
        LIMIT 1
      ) as first_item,
      (
        SELECT COUNT(*)
        FROM todo_items i
        WHERE i.list_id = l.id
      ) as item_count
    FROM todo_lists l
    WHERE l.tab_id = ?
    ORDER BY l.order_index ASC, l.id ASC`,
    [tabId],
  )
}

export const reorderToDoListsInDB = (tabId: number, lists: { id: number }[]) => {
  db.withTransactionSync(() => {
    lists.forEach((list, index) => {
      db.runSync("UPDATE todo_lists SET order_index = ? WHERE id = ? AND tab_id = ?", [index, list.id, tabId])
    })
  })
}

export const getToDoListById = (id: number) => {
  return db.getFirstSync(
    "SELECT id, tab_id, title, order_index, created_at, updated_at FROM todo_lists WHERE id = ?",
    [id],
  )
}

export const updateToDoListTitleInDB = (id: number, title: string) => {
  db.runSync("UPDATE todo_lists SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [title, id])
}

export const moveToDoListToTabInDB = (id: number, targetTabId: number) => {
  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM todo_lists WHERE tab_id = ?", [
    targetTabId,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex = (maxRow?.max_order ?? -1) + 1

  db.runSync(
    "UPDATE todo_lists SET tab_id = ?, order_index = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [targetTabId, nextOrderIndex, id],
  )
}

export const deleteToDoListFromDB = (id: number) => {
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM todo_items WHERE list_id = ?", [id])
    db.runSync("DELETE FROM todo_lists WHERE id = ?", [id])
  })
}

export const copyToDoListInDB = (id: number) => {
  const sourceList = db.getFirstSync("SELECT tab_id, title FROM todo_lists WHERE id = ?", [
    id,
  ]) as { tab_id?: number; title?: string } | null

  if (!sourceList?.tab_id) return null

  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM todo_lists WHERE tab_id = ?", [
    sourceList.tab_id,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex = (maxRow?.max_order ?? -1) + 1

  const copyTitle = `${sourceList.title ?? "Yeni Liste"} (Kopya)`
  const created = db.runSync(
    "INSERT INTO todo_lists (tab_id, title, order_index) VALUES (?, ?, ?)",
    [sourceList.tab_id, copyTitle, nextOrderIndex],
  )

  const newListId = created.lastInsertRowId as number

  const sourceItems = db.getAllSync(
    "SELECT content, completed, order_index FROM todo_items WHERE list_id = ? ORDER BY order_index ASC, id ASC",
    [id],
  ) as { content: string; completed: number; order_index: number }[]

  db.withTransactionSync(() => {
    sourceItems.forEach((item, index) => {
      db.runSync(
        "INSERT INTO todo_items (list_id, content, completed, order_index) VALUES (?, ?, ?, ?)",
        [newListId, item.content, item.completed, index],
      )
    })
  })

  return newListId
}

export const getToDoItemsByListId = (listId: number) => {
  return db.getAllSync(
    "SELECT id, list_id, content, completed, order_index, created_at, updated_at FROM todo_items WHERE list_id = ? ORDER BY order_index ASC, id ASC",
    [listId],
  )
}

export const addToDoItemToDB = (listId: number, content: string, orderIndex?: number) => {
  const maxRow = db.getFirstSync("SELECT MAX(order_index) as max_order FROM todo_items WHERE list_id = ?", [
    listId,
  ]) as { max_order?: number | null } | null
  const nextOrderIndex = orderIndex !== undefined ? orderIndex : (maxRow?.max_order ?? -1) + 1

  const result = db.runSync(
    "INSERT INTO todo_items (list_id, content, order_index) VALUES (?, ?, ?)",
    [listId, content, nextOrderIndex],
  )

  return result.lastInsertRowId
}

export const reorderToDoItemsInDB = (listId: number, items: { id: number }[]) => {
  db.withTransactionSync(() => {
    items.forEach((item, index) => {
      db.runSync("UPDATE todo_items SET order_index = ? WHERE id = ? AND list_id = ?", [index, item.id, listId])
    })
  })
}

export const deleteToDoItemFromDB = (id: number) => {
  db.runSync("DELETE FROM todo_items WHERE id = ?", [id])
}

/** Puts a deleted row back with its original id and position. */
export const restoreToDoItemInDB = (item: IToDoItem) => {
  db.runSync(
    "INSERT OR IGNORE INTO todo_items (id, list_id, content, completed, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      item.id,
      item.list_id,
      item.content,
      item.completed,
      item.order_index,
      item.created_at,
      item.updated_at,
    ],
  )
}

export const updateToDoItemCompletedInDB = (id: number, completed: boolean) => {
  db.runSync("UPDATE todo_items SET completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    completed ? 1 : 0,
    id,
  ])
}

export const updateToDoItemContentInDB = (id: number, content: string) => {
  db.runSync("UPDATE todo_items SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    content,
    id,
  ])
}
