/**
 * DatabaseInspectorService — read-only browser for the local SQLite database.
 * Phase 1 has no auth, so this is intentionally simple: list every user table
 * and let the UI page through its rows. Table names are always validated
 * against the live `sqlite_master` list before being interpolated into any
 * query (SQLite has no parameter placeholder for identifiers), so a request
 * for an unknown/invalid table name is rejected rather than reaching SQL.
 */
import { db } from './db'

export interface TableColumn {
  name: string
  type: string
  notNull: boolean
  primaryKey: boolean
}

export interface TableInfo {
  name: string
  rowCount: number
}

export interface TableData {
  name: string
  columns: TableColumn[]
  rows: Record<string, unknown>[]
  totalRows: number
  limited: boolean
}

const MAX_ROWS = 500

export const DatabaseInspectorService = {
  listTables(): TableInfo[] {
    const tables = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
      .all() as { name: string }[]

    return tables.map(({ name }) => {
      const { count } = db.prepare(`SELECT COUNT(*) as count FROM "${name}"`).get() as { count: number }
      return { name, rowCount: count }
    })
  },

  getTable(name: string): TableData | null {
    const known = this.listTables().find((t) => t.name === name)
    if (!known) return null // rejects anything not in the live table list

    const columnRows = db.prepare(`PRAGMA table_info("${name}")`).all() as {
      name: string; type: string; notnull: number; pk: number
    }[]
    const columns: TableColumn[] = columnRows.map((c) => ({
      name: c.name, type: c.type, notNull: !!c.notnull, primaryKey: !!c.pk,
    }))

    const rows = db.prepare(`SELECT * FROM "${name}" LIMIT ?`).all(MAX_ROWS) as Record<string, unknown>[]

    return { name, columns, rows, totalRows: known.rowCount, limited: known.rowCount > MAX_ROWS }
  },
}
