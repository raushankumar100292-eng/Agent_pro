import Link from 'next/link'
import type { ConnectorSummary } from '@/types/connector'

interface Props { connectors: ConnectorSummary[] }

const STATUS_COLOR: Record<string, string> = {
  connected: '#34D399',
  disconnected: '#94A3B8',
  error: '#F87171',
}

export default function ConnectorHubSummary({ connectors }: Props) {
  return (
    <section className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-medium tracking-wide text-white/85">Connector Hub</h2>
        <Link href="/connectors" className="text-[11px] text-[#5BC0FF]/80 hover:text-[#5BC0FF] tracking-wide">
          View all →
        </Link>
      </div>

      <div className="space-y-2.5">
        {connectors.map((c) => {
          const color = STATUS_COLOR[c.status] ?? '#94A3B8'
          return (
            <div key={c.id} className="flex items-center justify-between rounded-xl px-4 py-3"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                <div>
                  <p className="text-xs font-medium text-white/85">{c.provider}</p>
                  <p className="text-[10px] text-slate-500/70">{c.model} · {c.cliVersion ?? 'version unknown'}</p>
                </div>
              </div>
              <span className="text-[10px] tracking-widest px-2 py-1 rounded"
                style={{ color, background: `${color}18` }}>
                {c.status.toUpperCase()}
              </span>
            </div>
          )
        })}
        {connectors.length === 0 && (
          <p className="text-xs text-slate-500/60 py-2">No connectors registered.</p>
        )}
      </div>
    </section>
  )
}
