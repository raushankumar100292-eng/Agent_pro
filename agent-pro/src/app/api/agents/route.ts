import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import type { RegisterAgentInput } from '@/types/agent'

export const runtime = 'nodejs'

export async function GET() {
  return NextResponse.json({ agents: AgentRegistryService.list() })
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({})) as Partial<RegisterAgentInput>

  if (!body.name || !body.name.trim()) {
    return NextResponse.json({ error: 'Agent name is required' }, { status: 400 })
  }

  const agent = AgentRegistryService.register({
    name: body.name.trim(),
    description: body.description?.trim(),
    connector: body.connector,
    capabilities: body.capabilities,
  })

  return NextResponse.json({ agent }, { status: 201 })
}
