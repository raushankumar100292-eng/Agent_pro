'use client'
import type { ConnectorSummary } from '@/types/connector'

interface Props {
  connector: ConnectorSummary
  onCheckHealth: (id: string) => void
  checking: boolean
}

const STATUS_COLOR: Record<string, string> = {
  connected: '#34D399',
  disconnected: '#94A3B8',
  error: '#F87171',
}

export default function ConnectorCard({ connector, onCheckHealth, checking }: Props) {
  const color = STATUS_COLOR[connector.status] ?? '#94A3B8'

  return (
    <div className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-start justify-between mb-5">
        <div>
          <p className="text-[10px] tracking-[0.2em] text-slate-500/60 mb-1">{connector.id.toUpperCase()}</p>
          <h3 className="text-base font-medium text-white/90">{connector.provider}</h3>
        </div>
        <span className="text-[10px] tracking-widest px-2.5 py-1 rounded flex items-center gap-1.5"
          style={{ color, background: `${color}18` }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
          {connector.status.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div>
          <p className="text-[9px] tracking-widest text-slate-500/60 mb-0.5">MODEL</p>
          <p className="text-xs text-slate-200/85">{connector.model}</p>
        </div>
        <div>
          <p className="text-[9px] tracking-widest text-slate-500/60 mb-0.5">CLI VERSION</p>
          <p className="text-xs text-slate-200/85">{connector.cliVersion ?? 'Unknown'}</p>
        </div>
        <div>
          <p className="text-[9px] tracking-widest text-slate-500/60 mb-0.5">WORKSPACE ACCESS</p>
          <p className="text-xs text-slate-200/85">{connector.workspaceAccess ? 'Enabled' : 'Disabled'}</p>
        </div>
        <div>
          <p className="text-[9px] tracking-widest text-slate-500/60 mb-0.5">LATENCY</p>
          <p className="text-xs text-slate-200/85">{connector.health.latencyMs != null ? `${connector.health.latencyMs}ms` : '—'}</p>
        </div>
      </div>

      {connector.health.error && (
        <p className="text-[11px] text-red-400/80 mb-4">{connector.health.error}</p>
      )}

      <div className="flex items-center justify-between">
        <p className="text-[10px] text-slate-500/50">
          Checked {new Date(connector.health.checkedAt).toLocaleTimeString()}
        </p>
        <button onClick={() => onCheckHealth(connector.id)} disabled={checking}
          className="text-[10px] tracking-wide px-3 py-1.5 rounded-lg"
          style={{ background: 'rgba(91,192,255,0.1)', border: '1px solid rgba(91,192,255,0.25)', color: '#5BC0FF', opacity: checking ? 0.6 : 1 }}>
          {checking ? 'Checking…' : 'Recheck Health'}
        </button>
      </div>
    </div>
  )
}
