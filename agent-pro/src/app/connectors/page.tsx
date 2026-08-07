'use client'
import { useState } from 'react'
import DashboardShell from '@/components/dashboard/DashboardShell'
import ConnectorCard from '@/components/connector-hub/ConnectorCard'
import { useConnectors } from '@/hooks/useConnectors'

export default function ConnectorsPage() {
  const { connectors, loading, checkHealth } = useConnectors()
  const [checkingId, setCheckingId] = useState<string | null>(null)

  const handleCheck = async (id: string) => {
    setCheckingId(id)
    await checkHealth(id)
    setCheckingId(null)
  }

  return (
    <DashboardShell>
      <div className="mb-8">
        <h1 className="text-xl font-light text-white/90 tracking-wide">Connector Hub</h1>
        <p className="text-xs text-slate-500/70 mt-1">{connectors.length} connector{connectors.length === 1 ? '' : 's'} registered — Phase 1 supports Claude Code only</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500/60">Loading connectors…</p>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          {connectors.map((c) => (
            <ConnectorCard key={c.id} connector={c} onCheckHealth={handleCheck} checking={checkingId === c.id} />
          ))}
        </div>
      )}
    </DashboardShell>
  )
}
