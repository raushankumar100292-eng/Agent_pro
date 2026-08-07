/**
 * AgentRegistryService — owns all reads/writes to the `agents` table.
 * No business logic lives in React components or API routes; they call
 * through here (and through TaskExecutionService for execution).
 */
import { db } from '../db'
import { ActivityLogService } from '../activityLogService'
import { generateAgentId, generateSecretKey } from './identity'
import { SecretStore } from './secretStore'
import type { Agent, AgentStatus, AgentType, RegisterAgentInput, RegisterAgentResult } from '@/types/agent'

interface AgentRow {
  id: string
  name: string
  description: string
  connector: string
  agent_type: AgentType
  secret_key: string | null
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
    agentType: row.agent_type ?? 'worker',
    capabilities: JSON.parse(row.capabilities),
    status: row.status,
    createdAt: row.created_at,
    lastActive: row.last_active,
  }
  // NB: secret_key is deliberately never surfaced on the Agent shape — it is
  // returned only once, from registerWithCredentials, at creation time.
}

export const AgentRegistryService = {
  /**
   * Register an agent and return the persisted record together with its raw
   * secret key. The secret is generated + returned exactly once here; the DB
   * only ever holds the value produced by SecretStore.forStorage.
   */
  registerWithCredentials(input: RegisterAgentInput): RegisterAgentResult {
    const id = generateAgentId()
    const secretKey = generateSecretKey()
    const now = new Date().toISOString()
    const agent: Agent = {
      id,
      name: input.name,
      description: input.description ?? '',
      connector: input.connector ?? 'claude-code',
      agentType: input.agentType ?? 'worker',
      capabilities: input.capabilities ?? [],
      status: 'idle',
      createdAt: now,
      lastActive: null,
    }

    db.prepare(
      `INSERT INTO agents (id, name, description, connector, agent_type, secret_key, capabilities, status, created_at, last_active)
       VALUES (@id, @name, @description, @connector, @agentType, @secretKey, @capabilities, @status, @createdAt, @lastActive)`
    ).run({
      ...agent,
      secretKey: SecretStore.forStorage(secretKey),
      capabilities: JSON.stringify(agent.capabilities),
    })

    ActivityLogService.log({
      type: 'agent_registered',
      message: `Agent "${agent.name}" registered (${agent.connector})`,
      agentId: agent.id,
    })

    return { agent, secretKey }
  },

  /** Backward-compatible register that returns just the Agent (no secret). */
  register(input: RegisterAgentInput): Agent {
    return this.registerWithCredentials(input).agent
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

  /**
   * Authenticate an external caller by agent id + secret key. Returns the
   * Agent on success, null on any mismatch (unknown id, missing/incorrect
   * secret). The secret is compared in constant time via SecretStore.
   */
  verifyCredentials(agentId: string, secretKey: string): Agent | null {
    const row = db.prepare(`SELECT secret_key FROM agents WHERE id = ?`).get(agentId) as
      | { secret_key: string | null }
      | undefined
    if (!row || !SecretStore.verify(secretKey, row.secret_key)) return null
    return this.get(agentId)
  },

  /**
   * Authenticate by secret key alone (the external Master connection treats the
   * Agent ID as a reference-only label). Matches against the stored form so it
   * keeps working when SecretStore moves from raw to hashing.
   */
  findBySecret(secretKey: string): Agent | null {
    const stored = SecretStore.forStorage(secretKey)
    const row = db.prepare(`SELECT id FROM agents WHERE secret_key = ?`).get(stored) as
      | { id: string }
      | undefined
    return row ? this.get(row.id) : null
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
