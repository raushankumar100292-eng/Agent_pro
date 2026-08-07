import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import type { AgentType } from '@/types/agent'

export const runtime = 'nodejs'

const VALID_AGENT_TYPES: AgentType[] = ['master', 'worker', 'research', 'planner', 'reviewer', 'custom']

interface RegisterBody {
  agentName?: string
  description?: string
  connector?: string
  agentType?: string
}

/**
 * POST /api/agents/register
 *
 * Body: { agentName, description, connector, agentType }
 * The Agent ID and Secret Key are generated server-side — never trusted from
 * the client — and the secret is returned exactly once in the response.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as RegisterBody

  const agentName = body.agentName?.trim()
  if (!agentName) {
    return NextResponse.json({ success: false, error: 'Agent name is required' }, { status: 400 })
  }

  const connector = body.connector?.trim()
  if (!connector) {
    return NextResponse.json({ success: false, error: 'Connector is required' }, { status: 400 })
  }

  const agentType: AgentType = VALID_AGENT_TYPES.includes(body.agentType as AgentType)
    ? (body.agentType as AgentType)
    : 'worker'

  const { agent, secretKey } = AgentRegistryService.registerWithCredentials({
    name: agentName,
    description: body.description?.trim(),
    connector,
    agentType,
    capabilities: [],
  })

  return NextResponse.json(
    { success: true, agentId: agent.id, secretKey },
    { status: 201 },
  )
}
