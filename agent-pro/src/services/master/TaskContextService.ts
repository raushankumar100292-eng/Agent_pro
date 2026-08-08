/**
 * TaskContextService — conversation memory for the Master Agent.
 *
 * The Claude CLI is stateless (a fresh process per prompt), so continuity is
 * achieved here: each turn is persisted to `task_messages` (grouped by task_id),
 * and `buildPrompt` replays the recent history into the next CLI prompt so
 * "CLI #N" sees what happened in the earlier turns.
 */
import { db } from '../db'

export type Role = 'user' | 'assistant'

export interface TaskMessage {
  role: Role
  content: string
  createdAt: string
}

interface MessageRow {
  role: Role
  content: string
  created_at: string
}

/** Cap replayed history so the rebuilt prompt can't grow without bound. */
const MAX_HISTORY_MESSAGES = 20

export const TaskContextService = {
  /** All turns for a task, oldest first. */
  getMessages(taskId: string): TaskMessage[] {
    const rows = db
      .prepare(`SELECT role, content, created_at FROM task_messages WHERE task_id = ? ORDER BY id ASC`)
      .all(taskId) as MessageRow[]
    return rows.map((r) => ({ role: r.role, content: r.content, createdAt: r.created_at }))
  },

  /** Append one turn. */
  appendMessage(taskId: string, agentId: string | null, role: Role, content: string): void {
    db.prepare(
      `INSERT INTO task_messages (task_id, agent_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)`,
    ).run(taskId, agentId, role, content, new Date().toISOString())
  },

  /** Number of turns stored for a task. */
  count(taskId: string): number {
    const row = db.prepare(`SELECT COUNT(*) AS c FROM task_messages WHERE task_id = ?`).get(taskId) as { c: number }
    return row.c
  },

  /**
   * Build the prompt sent to the CLI: the recent conversation transcript
   * followed by the new user message. With no prior history it degrades to the
   * bare prompt (identical to the old stateless behaviour).
   */
  buildPrompt(taskId: string, newPrompt: string): string {
    const history = this.getMessages(taskId)
    const recent = history.slice(-MAX_HISTORY_MESSAGES)
    if (recent.length === 0) return newPrompt

    const transcript = recent
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n')

    return (
      `You are continuing an ongoing conversation. Use the prior turns as context ` +
      `and reply only to the final user message.\n\n` +
      `${transcript}\n` +
      `User: ${newPrompt}`
    )
  },

  /** Delete a task's history. */
  clear(taskId: string): number {
    return db.prepare(`DELETE FROM task_messages WHERE task_id = ?`).run(taskId).changes
  },
}
