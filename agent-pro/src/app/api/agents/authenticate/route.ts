import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'

/**
 * POST /api/agents/authenticate — handshake for external clients.
 *
 * Body: { agentId, secretKey }. Validates the credential and returns the agent
 * profile (never the secret). Stateless: the client keeps using the key on
 * subsequent calls; no session token is issued (multi-agent sessions are a
 * later phase).
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { agentId?: string; secretKey?: string }
  const agentId = body.agentId?.trim()
  const secretKey = body.secretKey?.trim()

  if (!agentId || !secretKey) {
    return withCors(req, NextResponse.json({ success: false, error: 'agentId and secretKey are required' }, { status: 400 }))
  }

  const agent = AgentRegistryService.verifyCredentials(agentId, secretKey)
  if (!agent) {
    return withCors(req, NextResponse.json({ success: false, error: 'Invalid agent credentials' }, { status: 401 }))
  }

  // Light connection signal (uses existing infra; no heartbeat yet).
  AgentRegistryService.touchLastActive(agent.id)

  return withCors(
    req,
    NextResponse.json({
      success: true,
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
