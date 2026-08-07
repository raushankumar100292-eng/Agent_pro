import { NextResponse } from 'next/server'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { ConnectorService } from '@/services/connector-hub/ConnectorService'
import { ActivityLogService } from '@/services/activityLogService'

export const runtime = 'nodejs'

/** Aggregated payload for the Home Dashboard — one round trip instead of four. */
export async function GET() {
  const [connectors, agentCounts, recentActivity] = await Promise.all([
    ConnectorService.list(),
    Promise.resolve(AgentRegistryService.count()),
    Promise.resolve(ActivityLogService.recent(8)),
  ])

  return NextResponse.json({
    agentCounts,
    connectors,
    recentActivity,
  })
}
