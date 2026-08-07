/** Agent registry types — Phase 1 (local-only, no auth). */

export type AgentStatus = 'idle' | 'busy' | 'error' | 'disabled'

export interface Agent {
  id: string
  name: string
  description: string
  connector: string          // connector id, e.g. 'claude-code'
  capabilities: string[]
  status: AgentStatus
  createdAt: string          // ISO timestamp
  lastActive: string | null  // ISO timestamp
}

export interface RegisterAgentInput {
  name: string
  description?: string
  connector?: string
  capabilities?: string[]
}
