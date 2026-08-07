/** Agent registry types — Phase 1 (local-only, no auth). */

export type AgentStatus = 'idle' | 'busy' | 'error' | 'disabled'

/** Role an agent plays in an autonomous SOC topology. Defaults to 'worker'. */
export type AgentType = 'master' | 'worker' | 'research' | 'planner' | 'reviewer' | 'custom'

export interface Agent {
  id: string                 // agent id, format: agt_<12 chars> (unique)
  name: string
  description: string
  connector: string          // connector id, e.g. 'claude-code'
  agentType: AgentType
  capabilities: string[]
  status: AgentStatus
  createdAt: string          // ISO timestamp
  lastActive: string | null  // ISO timestamp
}

export interface RegisterAgentInput {
  name: string
  description?: string
  connector?: string
  agentType?: AgentType
  capabilities?: string[]
}

/** Credentials returned to the client exactly once, at registration time. */
export interface AgentCredentials {
  agentId: string
  secretKey: string
}

/** Result of a registration — the persisted agent plus its one-time secret. */
export interface RegisterAgentResult {
  agent: Agent
  secretKey: string
}
