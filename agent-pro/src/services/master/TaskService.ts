/**
 * TaskService — the conversation/task registry (the `tasks` table).
 *
 * Task-level metadata (owning agent, status, timestamps, title) lives here;
 * the turn-by-turn transcript lives in `task_messages` (see TaskContextService).
 * The Master Agent upserts a task on every execute so a task_id always refers
 * to a real, listable conversation.
 */
import { db } from '../db'

export type TaskStatus = 'active' | 'closed' | 'archived'

export interface Task {
  taskId: string
  agentId: string | null
  title: string
  status: TaskStatus
  createdAt: string
  updatedAt: string
}

export interface TaskSummary extends Task {
  turns: number
}

interface TaskRow {
  task_id: string
  agent_id: string | null
  title: string
  status: TaskStatus
  created_at: string
  updated_at: string
}

function rowToTask(r: TaskRow): Task {
  return {
    taskId: r.task_id,
    agentId: r.agent_id,
    title: r.title,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export const TaskService = {
  /**
   * Create the task on first sight (with an owning agent + a title derived from
   * the opening prompt), or just bump `updated_at` if it already exists.
   */
  ensureTask(taskId: string, agentId: string | null, titleSeed?: string): Task {
    const now = new Date().toISOString()
    const existing = this.get(taskId)
    if (existing) {
      db.prepare(`UPDATE tasks SET updated_at = ? WHERE task_id = ?`).run(now, taskId)
      return { ...existing, updatedAt: now }
    }
    const title = (titleSeed ?? '').trim().slice(0, 80) || 'Untitled conversation'
    db.prepare(
      `INSERT INTO tasks (task_id, agent_id, title, status, created_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?)`,
    ).run(taskId, agentId, title, now, now)
    return { taskId, agentId, title, status: 'active', createdAt: now, updatedAt: now }
  },

  /** Bump updated_at (call after a successful turn). */
  touch(taskId: string): void {
    db.prepare(`UPDATE tasks SET updated_at = ? WHERE task_id = ?`).run(new Date().toISOString(), taskId)
  },

  get(taskId: string): Task | null {
    const row = db.prepare(`SELECT * FROM tasks WHERE task_id = ?`).get(taskId) as TaskRow | undefined
    return row ? rowToTask(row) : null
  },

  setStatus(taskId: string, status: TaskStatus): Task | null {
    db.prepare(`UPDATE tasks SET status = ?, updated_at = ? WHERE task_id = ?`).run(status, new Date().toISOString(), taskId)
    return this.get(taskId)
  },

  /** Conversations for an agent (or all), most recently updated first, with turn counts. */
  list(agentId?: string): TaskSummary[] {
    const rows = (agentId
      ? db.prepare(`SELECT * FROM tasks WHERE agent_id = ? ORDER BY updated_at DESC`).all(agentId)
      : db.prepare(`SELECT * FROM tasks ORDER BY updated_at DESC`).all()) as TaskRow[]

    const countFor = db.prepare(`SELECT COUNT(*) AS c FROM task_messages WHERE task_id = ?`)
    return rows.map((r) => ({
      ...rowToTask(r),
      turns: (countFor.get(r.task_id) as { c: number }).c,
    }))
  },

  /** Delete a task and its transcript. */
  remove(taskId: string): boolean {
    db.prepare(`DELETE FROM task_messages WHERE task_id = ?`).run(taskId)
    return db.prepare(`DELETE FROM tasks WHERE task_id = ?`).run(taskId).changes > 0
  },
}
