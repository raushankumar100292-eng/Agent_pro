/**
 * AgentRegistryService — owns all reads/writes to the `agents` table.
 * No business logic lives in React components or API routes; they call
 * through here (and through TaskExecutionService for execution).
 */
import { db } from '../db'
import { ActivityLogService } from '../activityLogService'
import type { Agent, AgentStatus, RegisterAgentInput } from '@/types/agent'

interface AgentRow {
  id: string
  name: string
  description: string
  connector: string
  capabilities: string // JSON-encoded string[]
  status: AgentStatus
  created_at: string
  last_active: string | null
}

function rowToAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    connector: row.connector,
    capabilities: JSON.parse(row.capabilities),
    status: row.status,
    createdAt: row.created_at,
    lastActive: row.last_active,
  }
}

/** `<Name><random 8-digit code>`, e.g. "TriageBot48213907" — sanitized for use as an ID. */
function generateAgentId(name: string): string {
  const slug = name.replace(/[^a-zA-Z0-9]/g, '')
  const code = Math.floor(10_000_000 + Math.random() * 90_000_000) // 8 digits
  return `${slug}${code}`
}

export const AgentRegistryService = {
  register(input: RegisterAgentInput): Agent {
    const id = generateAgentId(input.name)
    const now = new Date().toISOString()
    const agent: Agent = {
      id,
      name: input.name,
      description: input.description ?? '',
      connector: input.connector ?? 'claude-code',
      capabilities: input.capabilities ?? [],
      status: 'idle',
      createdAt: now,
      lastActive: null,
    }

    db.prepare(
      `INSERT INTO agents (id, name, description, connector, capabilities, status, created_at, last_active)
       VALUES (@id, @name, @description, @connector, @capabilities, @status, @createdAt, @lastActive)`
    ).run({
      ...agent,
      capabilities: JSON.stringify(agent.capabilities),
    })

    ActivityLogService.log({
      type: 'agent_registered',
      message: `Agent "${agent.name}" registered (${agent.connector})`,
      agentId: agent.id,
    })

    return agent
  },

  list(): Agent[] {
    // rowid tiebreaker: created_at alone can tie when two agents are registered within the same millisecond.
    const rows = db.prepare(`SELECT * FROM agents ORDER BY created_at DESC, rowid DESC`).all() as AgentRow[]
    return rows.map(rowToAgent)
  },

  get(id: string): Agent | null {
    const row = db.prepare(`SELECT * FROM agents WHERE id = ?`).get(id) as AgentRow | undefined
    return row ? rowToAgent(row) : null
  },

  updateStatus(id: string, status: AgentStatus): Agent | null {
    db.prepare(`UPDATE agents SET status = ? WHERE id = ?`).run(status, id)
    return this.get(id)
  },

  touchLastActive(id: string): void {
    db.prepare(`UPDATE agents SET last_active = ? WHERE id = ?`).run(new Date().toISOString(), id)
  },

  remove(id: string): boolean {
    const agent = this.get(id)
    const result = db.prepare(`DELETE FROM agents WHERE id = ?`).run(id)
    if (result.changes > 0 && agent) {
      ActivityLogService.log({
        type: 'agent_removed',
        message: `Agent "${agent.name}" removed`,
        agentId: id,
      })
    }
    return result.changes > 0
  },

  count(): { total: number; idle: number; busy: number; error: number; disabled: number } {
    const agents = this.list()
    return {
      total: agents.length,
      idle: agents.filter((a) => a.status === 'idle').length,
      busy: agents.filter((a) => a.status === 'busy').length,
      error: agents.filter((a) => a.status === 'error').length,
      disabled: agents.filter((a) => a.status === 'disabled').length,
    }
  },
}
