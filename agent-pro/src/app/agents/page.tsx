'use client'
import { useState } from 'react'
import DashboardShell from '@/components/dashboard/DashboardShell'
import AgentTable from '@/components/agent-registry/AgentTable'
import RegisterAgentWizard from '@/components/agent-registry/RegisterAgentWizard'
import AgentRegisteredModal from '@/components/agent-registry/AgentRegisteredModal'
import { useAgents } from '@/hooks/useAgents'
import type { AgentPackageInfo } from '@/lib/agentPackage'

export default function AgentsPage() {
  const { agents, loading, registerAgent, remove } = useAgents()
  const [registerOpen, setRegisterOpen] = useState(false)
  const [registered, setRegistered] = useState<AgentPackageInfo | null>(null)

  return (
    <DashboardShell>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-light text-white/90 tracking-wide">Agent Registry</h1>
          <p className="text-xs text-slate-500/70 mt-1">{agents.length} agent{agents.length === 1 ? '' : 's'} registered</p>
        </div>
        <button onClick={() => setRegisterOpen(true)}
          className="px-4 py-2.5 rounded-xl text-xs font-medium tracking-wide"
          style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF' }}>
          + Register Agent
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500/60">Loading agents…</p>
      ) : (
        <AgentTable agents={agents} onRemove={remove} />
      )}

      <RegisterAgentWizard
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSubmit={async (draft) => {
          const creds = await registerAgent(draft)
          if (creds) {
            setRegisterOpen(false)
            setRegistered({
              agentId: creds.agentId,
              secretKey: creds.secretKey,
              agentName: draft.agentName,
              agentType: draft.agentType,
              connector: draft.connector,
            })
          }
          return !!creds
        }}
      />

      <AgentRegisteredModal
        pkg={registered}
        onDone={() => setRegistered(null)}
      />
    </DashboardShell>
  )
}
