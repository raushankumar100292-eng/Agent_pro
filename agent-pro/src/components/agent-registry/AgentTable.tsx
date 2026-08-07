'use client'
import type { Agent } from '@/types/agent'

interface Props {
  agents: Agent[]
  onRemove: (id: string) => void
}

const STATUS_COLOR: Record<Agent['status'], string> = {
  idle: '#8AB4F8',
  busy: '#00E5FF',
  error: '#F87171',
  disabled: '#64748B',
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AgentTable({ agents, onRemove }: Props) {
  if (agents.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <p className="text-sm text-slate-400/70">No agents registered yet.</p>
      </div>
    )
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <table className="w-full text-left">
        <thead>
          <tr className="text-[10px] tracking-[0.15em] text-slate-500/70" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <th className="px-5 py-3 font-medium">AGENT</th>
            <th className="px-5 py-3 font-medium">CONNECTOR</th>
            <th className="px-5 py-3 font-medium">CAPABILITIES</th>
            <th className="px-5 py-3 font-medium">STATUS</th>
            <th className="px-5 py-3 font-medium">CREATED</th>
            <th className="px-5 py-3 font-medium">LAST ACTIVE</th>
            <th className="px-5 py-3 font-medium" />
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
              <td className="px-5 py-3.5">
                <p className="text-xs font-medium text-white/85">{a.name}</p>
                <p className="text-[10px] text-slate-500/60">{a.id}</p>
                {a.description && <p className="text-[10px] text-slate-500/50 mt-0.5 max-w-xs truncate">{a.description}</p>}
              </td>
              <td className="px-5 py-3.5 text-xs text-slate-300/70">{a.connector}</td>
              <td className="px-5 py-3.5">
                <div className="flex flex-wrap gap-1 max-w-[180px]">
                  {a.capabilities.length > 0 ? a.capabilities.map((c) => (
                    <span key={c} className="text-[9px] px-1.5 py-0.5 rounded"
                      style={{ background: 'rgba(91,192,255,0.1)', color: '#5BC0FF' }}>{c}</span>
                  )) : <span className="text-[10px] text-slate-600">—</span>}
                </div>
              </td>
              <td className="px-5 py-3.5">
                <span className="text-[10px] tracking-widest px-2 py-1 rounded"
                  style={{ color: STATUS_COLOR[a.status], background: `${STATUS_COLOR[a.status]}18` }}>
                  {a.status.toUpperCase()}
                </span>
              </td>
              <td className="px-5 py-3.5 text-[11px] text-slate-500/70 tabular-nums">{formatDate(a.createdAt)}</td>
              <td className="px-5 py-3.5 text-[11px] text-slate-500/70 tabular-nums">{formatDate(a.lastActive)}</td>
              <td className="px-5 py-3.5">
                <button onClick={() => onRemove(a.id)}
                  className="text-[10px] tracking-wide text-slate-500/60 hover:text-red-400/80 transition-colors">
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
