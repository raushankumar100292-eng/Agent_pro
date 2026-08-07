/**
 * Connector types — the pluggable interface every provider integration
 * implements. Only Claude Code exists in Phase 1; the interface exists so
 * future connectors (OpenAI, local models, etc.) can be added without
 * touching the Agent Registry, Task Execution, or UI layers.
 */

export type ConnectorStatus = 'connected' | 'disconnected' | 'error'

export interface ConnectorHealth {
  status: ConnectorStatus
  cliInstalled: boolean
  sessionValid: boolean
  latencyMs: number | null
  checkedAt: string // ISO timestamp
  error?: string
}

export interface ConnectorConfiguration {
  id: string
  provider: string
  model: string
  cliVersion: string | null
  workspaceAccess: boolean
}

export interface ConnectorExecuteResult {
  success: boolean
  response: string
  error?: string
  durationMs: number
  tokens: number
}

/** Every connector (Claude Code today, others later) implements this. */
export interface Connector {
  id: string
  connect(): Promise<ConnectorHealth>
  disconnect(): Promise<void>
  execute(prompt: string, model?: string): Promise<ConnectorExecuteResult>
  health(force?: boolean): Promise<ConnectorHealth>
  configuration(): ConnectorConfiguration
}

/** Summary shape returned by the Connector Hub API — UI-facing, serializable. */
export interface ConnectorSummary {
  id: string
  provider: string
  status: ConnectorStatus
  model: string
  cliVersion: string | null
  workspaceAccess: boolean
  health: ConnectorHealth
}
