/**
 * agentAuth.ts — request-level authentication for external agent connections.
 *
 * Extracts the agent credential from a request and verifies it against the
 * registry. Credential transport:
 *   - Authorization: Bearer <secretKey>   (preferred)   + X-Agent-Id: <agentId>
 *   - or X-Agent-Secret: <secretKey>                     + X-Agent-Id: <agentId>
 */
import { AgentRegistryService } from '../agent-registry/AgentRegistryService'
import type { Agent } from '@/types/agent'

export interface AuthResult {
  ok: boolean
  agent?: Agent
  error?: string
}

export function extractCredentials(req: Request): { agentId: string | null; secretKey: string | null } {
  const authHeader = req.headers.get('authorization') ?? ''
  const bearer = /^bearer\s+/i.test(authHeader) ? authHeader.replace(/^bearer\s+/i, '').trim() : null
  const secretKey = bearer || req.headers.get('x-agent-secret')
  const agentId = req.headers.get('x-agent-id')
  return { agentId, secretKey }
}

/** Verify the request carries valid agent credentials. */
export function requireAgentAuth(req: Request): AuthResult {
  const { agentId, secretKey } = extractCredentials(req)
  if (!agentId || !secretKey) {
    return { ok: false, error: 'Missing agent credentials (X-Agent-Id + Authorization: Bearer <secretKey>)' }
  }
  const agent = AgentRegistryService.verifyCredentials(agentId, secretKey)
  if (!agent) return { ok: false, error: 'Invalid agent credentials' }
  return { ok: true, agent }
}
