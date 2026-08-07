import { NextResponse } from 'next/server'
import { ConnectorService } from '@/services/connector-hub/ConnectorService'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const connector = ConnectorService.resolve(id)
  if (!connector) return NextResponse.json({ error: 'Connector not found' }, { status: 404 })

  const health = await connector.health(true) // force a fresh check
  return NextResponse.json({ health })
}
