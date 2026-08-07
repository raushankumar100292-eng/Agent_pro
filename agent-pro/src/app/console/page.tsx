'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import DashboardShell from '@/components/dashboard/DashboardShell'
import AgentRegistrySummary from '@/components/dashboard/AgentRegistrySummary'
import ConnectorHubSummary from '@/components/dashboard/ConnectorHubSummary'
import RecentActivityFeed from '@/components/dashboard/RecentActivityFeed'
import QuickActions from '@/components/dashboard/QuickActions'
import ExecutePromptModal from '@/components/dashboard/ExecutePromptModal'
import { useDashboard } from '@/hooks/useDashboard'
import { useAgents } from '@/hooks/useAgents'

/**
 * Master Console — opened from the Master Agent core. For now it hosts the
 * original operations dashboard (registry + connector health + activity +
 * quick actions), reusing the existing dashboard components. This is the
 * container we'll evolve into the full console in a later phase.
 *
 * Registration is intentionally delegated to the /agents wizard (single source
 * of truth) rather than reintroducing the old inline modal.
 */
export default function MasterConsolePage() {
  const router = useRouter()
  const { data, loading, refresh } = useDashboard()
  const { agents } = useAgents()
  const [executeOpen, setExecuteOpen] = useState(false)

  const overallHealthy = data?.connectors.every((c) => c.status === 'connected') ?? false

  return (
    <DashboardShell>
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link href="/dashboard" className="text-[10px] tracking-[0.2em] uppercase text-slate-500/70 hover:text-[#5BC0FF] transition-colors">
            ‹ Master Agent
          </Link>
          <h1 className="text-xl font-light text-white/90 tracking-wide mt-1">Master Console</h1>
          <p className="text-xs text-slate-500/70 mt-1">Agent Registry + Connector Hub · operations</p>
        </div>
        <div className="flex items-center gap-2 rounded-full px-3.5 py-1.5"
          style={{ background: overallHealthy ? 'rgba(52,211,153,0.1)' : 'rgba(248,113,113,0.1)', border: `1px solid ${overallHealthy ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.25)'}` }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: overallHealthy ? '#34D399' : '#F87171' }} />
          <span className="text-[10px] tracking-widest" style={{ color: overallHealthy ? '#34D399' : '#F87171' }}>
            SYSTEM {overallHealthy ? 'HEALTHY' : 'DEGRADED'}
          </span>
        </div>
      </div>

      {loading || !data ? (
        <p className="text-sm text-slate-500/60">Loading console…</p>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          <div className="col-span-2">
            <AgentRegistrySummary counts={data.agentCounts} />
          </div>
          <ConnectorHubSummary connectors={data.connectors} />
          <QuickActions
            onRegisterAgent={() => router.push('/agents')}
            onExecutePrompt={() => setExecuteOpen(true)}
          />
          <div className="col-span-2">
            <RecentActivityFeed entries={data.recentActivity} />
          </div>
        </div>
      )}

      <ExecutePromptModal
        open={executeOpen}
        onClose={() => { setExecuteOpen(false); refresh() }}
        agents={agents}
      />
    </DashboardShell>
  )
}
