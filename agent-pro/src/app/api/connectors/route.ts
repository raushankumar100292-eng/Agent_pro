import { NextResponse } from 'next/server'
import { ConnectorService } from '@/services/connector-hub/ConnectorService'

export const runtime = 'nodejs'

export async function GET() {
  const connectors = await ConnectorService.list()
  return NextResponse.json({ connectors })
}
