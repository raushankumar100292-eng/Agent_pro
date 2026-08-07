'use client'
import { useDashboard } from '@/hooks/useDashboard'

interface Item {
  label: string
  value: string
  accent?: string
  dot?: string
}

/**
 * Minimal status readouts beneath the core. "Connected Agents" and "Claude
 * Sessions" reflect real data from /api/dashboard; Authentication and Queue are
 * static placeholders until those subsystems land in later phases.
 */
export default function StatusLabels() {
  const { data } = useDashboard()

  const connectedAgents = data?.agentCounts.total ?? 0
  const claudeSessions = data?.connectors.filter((c) => c.status === 'connected').length ?? 0

  const items: Item[] = [
    { label: 'Connected Agents', value: String(connectedAgents), accent: '#00D9FF' },
    { label: 'Claude Sessions', value: `${claudeSessions} Active`, accent: '#8AB4F8' },
    { label: 'Authentication', value: 'Healthy', dot: '#34D399' },
    { label: 'Queue', value: '0 Pending' },
  ]

  return (
    <div className="ma-fade flex items-stretch" style={{ gap: 0 }}>
      {items.map((it, i) => (
        <div key={it.label} className="flex items-center">
          {i > 0 && <span style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.08)', margin: '0 26px' }} />}
          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5" style={{ color: it.accent ?? 'rgba(226,232,240,0.9)' }}>
              {it.dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: it.dot, boxShadow: `0 0 6px ${it.dot}` }} />}
              <span className="text-[13px] font-medium tracking-wide tabular-nums">{it.value}</span>
            </div>
            <div className="text-[9px] tracking-[0.22em] uppercase mt-1" style={{ color: 'rgba(148,163,184,0.55)' }}>{it.label}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
