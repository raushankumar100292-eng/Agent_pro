import type { AgentType } from '@/types/agent'

/** Selectable agent roles for the registration wizard. Default: 'worker'. */
export const AGENT_TYPE_OPTIONS: ReadonlyArray<{ value: AgentType; label: string }> = [
  { value: 'master', label: 'Master' },
  { value: 'worker', label: 'Worker' },
  { value: 'research', label: 'Research' },
  { value: 'planner', label: 'Planner' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'custom', label: 'Custom' },
]

export const DEFAULT_AGENT_TYPE: AgentType = 'worker'

/**
 * Available connectors. Phase 1 ships only Claude Code; new connectors are
 * added here and flow through the wizard dropdown without further changes.
 */
export const CONNECTOR_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'claude-code', label: 'Claude Code' },
]

export const DEFAULT_CONNECTOR = CONNECTOR_OPTIONS[0].value
