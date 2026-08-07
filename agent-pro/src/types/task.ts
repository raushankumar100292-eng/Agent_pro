/** Task execution types — Agent Registry → Connector → Claude Code CLI flow. */

export interface ExecuteTestPromptInput {
  agentId: string
  prompt: string
}

export interface TaskExecutionResult {
  success: boolean
  agentId: string
  agentName: string
  connectorId: string
  prompt: string
  response: string
  error?: string
  durationMs: number
  tokens: number
  executedAt: string // ISO timestamp
}

export interface ActivityEntry {
  id: number
  type: 'agent_registered' | 'task_executed' | 'agent_removed' | 'connector_error'
  message: string
  agentId: string | null
  createdAt: string
}
