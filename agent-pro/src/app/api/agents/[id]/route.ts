import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import type { AgentStatus } from '@/types/agent'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const agent = AgentRegistryService.get(id)
  if (!agent) return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
  return NextResponse.json({ agent })
}

const VALID_STATUSES: AgentStatus[] = ['idle', 'busy', 'error', 'disabled']

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params
  const body = await req.json().catch(() => ({})) as { status?: string }

  if (!body.status || !VALID_STATUSES.includes(body.status as AgentStatus)) {
    return NextResponse.json({ error: `status must be one of ${VALID_STATUSES.join(', ')}` }, { status: 400 })
  }

  const agent = AgentRegistryService.updateStatus(id, body.status as AgentStatus)
  if (!agent) return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
  return NextResponse.json({ agent })
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params
  const removed = AgentRegistryService.remove(id)
  if (!removed) return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}
