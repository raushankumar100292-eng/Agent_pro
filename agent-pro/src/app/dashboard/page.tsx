'use client'
import { useState } from 'react'
import DashboardShell from '@/components/dashboard/DashboardShell'
import AgentRegistrySummary from '@/components/dashboard/AgentRegistrySummary'
import ConnectorHubSummary from '@/components/dashboard/ConnectorHubSummary'
import RecentActivityFeed from '@/components/dashboard/RecentActivityFeed'
import QuickActions from '@/components/dashboard/QuickActions'
import RegisterAgentModal from '@/components/dashboard/RegisterAgentModal'
import ExecutePromptModal from '@/components/dashboard/ExecutePromptModal'
import { useDashboard } from '@/hooks/useDashboard'
import { useAgents } from '@/hooks/useAgents'

export default function DashboardPage() {
  const { data, loading, refresh } = useDashboard()
  const { agents, register } = useAgents()
  const [registerOpen, setRegisterOpen] = useState(false)
  const [executeOpen, setExecuteOpen] = useState(false)

  const overallHealthy = data?.connectors.every((c) => c.status === 'connected') ?? false

  return (
    <DashboardShell>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-light text-white/90 tracking-wide">Home Dashboard</h1>
          <p className="text-xs text-slate-500/70 mt-1">Agent Registry + Connector Hub — Phase 1</p>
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
        <p className="text-sm text-slate-500/60">Loading dashboard…</p>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          <div className="col-span-2">
            <AgentRegistrySummary counts={data.agentCounts} />
          </div>
          <ConnectorHubSummary connectors={data.connectors} />
          <QuickActions
            onRegisterAgent={() => setRegisterOpen(true)}
            onExecutePrompt={() => setExecuteOpen(true)}
          />
          <div className="col-span-2">
            <RecentActivityFeed entries={data.recentActivity} />
          </div>
        </div>
      )}

      <RegisterAgentModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSubmit={async (input) => {
          const agent = await register(input)
          if (agent) refresh()
          return !!agent
        }}
      />
      <ExecutePromptModal
        open={executeOpen}
        onClose={() => { setExecuteOpen(false); refresh() }}
        agents={agents}
      />
    </DashboardShell>
  )
}
