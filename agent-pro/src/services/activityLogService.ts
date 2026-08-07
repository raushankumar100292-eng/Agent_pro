/**
 * ActivityLogService — append-only log backing the Home Dashboard's
 * "Recent Activity" feed. Written to by AgentRegistryService (register/remove)
 * and TaskExecutionService (execute), read by the dashboard API route.
 */
import { db } from './db'
import type { ActivityEntry } from '@/types/task'

interface LogInput {
  type: ActivityEntry['type']
  message: string
  agentId?: string | null
}

export const ActivityLogService = {
  log({ type, message, agentId = null }: LogInput): void {
    db.prepare(
      `INSERT INTO activity_log (type, message, agent_id, created_at) VALUES (?, ?, ?, ?)`
    ).run(type, message, agentId, new Date().toISOString())
  },

  recent(limit = 10): ActivityEntry[] {
    const rows = db
      .prepare(
        `SELECT id, type, message, agent_id as agentId, created_at as createdAt
         FROM activity_log ORDER BY created_at DESC, id DESC LIMIT ?`
      )
      .all(limit) as ActivityEntry[]
    return rows
  },
}
