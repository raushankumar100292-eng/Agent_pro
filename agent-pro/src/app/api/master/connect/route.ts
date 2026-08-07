import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { SessionStore } from '@/services/master/SessionStore'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'

/**
 * POST /api/master/connect — session handshake for external clients
 * (e.g. the Prompt Engineering Studio).
 *
 * Body: { masterAgentId?, secretKey }. Authenticates by SECRET KEY alone
 * (Agent ID is a reference-only label on the client), opens a session, and
 * returns { connected, sessionId, connectedAt } — the contract the Studio's
 * connect flow expects.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { masterAgentId?: string; secretKey?: string }
  const secretKey = body.secretKey?.trim()

  if (!secretKey) {
    return withCors(req, NextResponse.json({ connected: false, error: 'secretKey is required' }, { status: 400 }))
  }

  const agent = AgentRegistryService.findBySecret(secretKey)
  if (!agent) {
    return withCors(req, NextResponse.json({ connected: false, error: 'Invalid secret key' }, { status: 401 }))
  }
  if (agent.status === 'disabled') {
    return withCors(req, NextResponse.json({ connected: false, error: 'Agent is disabled' }, { status: 403 }))
  }

  const session = SessionStore.create(agent.id)
  AgentRegistryService.touchLastActive(agent.id)

  return withCors(
    req,
    NextResponse.json({
      connected: true,
      sessionId: session.sessionId,
      connectedAt: session.connectedAt,
      agent: {
        id: agent.id,
        name: agent.name,
        connector: agent.connector,
        agentType: agent.agentType,
        status: agent.status,
      },
    }),
  )
}
