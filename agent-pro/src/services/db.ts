/**
 * db.ts — SQLite connection singleton for the local-only Agent Pro platform.
 *
 * Phase 1 has no auth/RBAC/API gateway — this is a single-file local DB
 * (better-sqlite3) shared by every service. Schema is created on first
 * import; no migration framework is needed at this scale.
 */
import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const IS_TEST = process.env.NODE_ENV === 'test'

const DATA_DIR = path.join(process.cwd(), 'data')
if (!IS_TEST && !fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const DB_PATH = IS_TEST ? ':memory:' : path.join(DATA_DIR, 'agentpro.db')

declare global {
  // eslint-disable-next-line no-var
  var __agentProDb: Database.Database | undefined
}

function createConnection(): Database.Database {
  const db = new Database(DB_PATH)
  // WAL journaling isn't supported for in-memory databases (used in tests).
  if (!IS_TEST) db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  return db
}

/**
 * Idempotent schema setup. Runs on EVERY module load (not just on a fresh
 * connection) so that a connection reused from `globalThis` across Next.js
 * hot-reloads still picks up new tables/columns — otherwise an already-open
 * connection would keep serving a stale schema until a full server restart.
 */
function ensureSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      description   TEXT NOT NULL DEFAULT '',
      connector     TEXT NOT NULL DEFAULT 'claude-code',
      agent_type    TEXT NOT NULL DEFAULT 'worker',
      secret_key    TEXT,
      capabilities  TEXT NOT NULL DEFAULT '[]',
      status        TEXT NOT NULL DEFAULT 'idle',
      created_at    TEXT NOT NULL,
      last_active   TEXT
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      type       TEXT NOT NULL,
      message    TEXT NOT NULL,
      agent_id   TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_log(created_at DESC, id DESC);

    -- Conversation registry: one row per task/conversation (its turns live in
    -- task_messages). Owns task-level metadata: which agent, status, timestamps.
    CREATE TABLE IF NOT EXISTS tasks (
      task_id    TEXT PRIMARY KEY,
      agent_id   TEXT,
      title      TEXT NOT NULL DEFAULT '',
      status     TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_agent ON tasks(agent_id, updated_at DESC);

    -- Conversation memory: one row per turn, grouped by task_id. Lets the
    -- Master Agent rebuild context for the stateless Claude CLI on each call.
    CREATE TABLE IF NOT EXISTS task_messages (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id    TEXT NOT NULL,
      agent_id   TEXT,
      role       TEXT NOT NULL,        -- 'user' | 'assistant'
      content    TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_task_messages_task ON task_messages(task_id, id);
  `)

  runMigrations(db)
}

/**
 * Additive, idempotent migrations. Adds columns that were introduced after the
 * original `agents` table shipped, so existing local DBs upgrade in place
 * without a migration framework (none is warranted at this scale).
 */
function runMigrations(database: Database.Database): void {
  ensureColumn(database, 'agents', 'agent_type', "TEXT NOT NULL DEFAULT 'worker'")
  ensureColumn(database, 'agents', 'secret_key', 'TEXT')
}

function ensureColumn(
  database: Database.Database,
  table: string,
  column: string,
  definition: string,
): void {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!columns.some((c) => c.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

/** Reused across Next.js dev-server hot reloads to avoid re-opening the file repeatedly. */
export const db: Database.Database = globalThis.__agentProDb ?? createConnection()
ensureSchema(db)
if (process.env.NODE_ENV !== 'production') globalThis.__agentProDb = db
