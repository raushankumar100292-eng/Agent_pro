/**
 * claudeHealth.ts — a small, connection-facing summary of Claude CLI health.
 *
 * This is DELIBERATELY separate from session/agent health: the Studio ↔ Agent
 * Pro session can be live while Agent Pro ↔ Claude (the CLI) is down. Callers
 * use this to show "Claude CLI: unavailable" independently of "Agent Pro:
 * connected".
 *
 * Backed by ClaudeConnectorService.health() (stale-while-revalidate cache), so
 * it returns fast after the first probe and refreshes in the background.
 */
import { ClaudeConnectorService } from '../claude/ClaudeConnectorService'

export interface ClaudeHealthSummary {
  available: boolean
  status: string // 'connected' | 'error'
  detail?: string
  checkedAt: string
}

export async function getClaudeHealth(): Promise<ClaudeHealthSummary> {
  const h = await ClaudeConnectorService.health()
  return {
    available: h.status === 'connected',
    status: h.status,
    detail: h.error,
    checkedAt: h.checkedAt,
  }
}
