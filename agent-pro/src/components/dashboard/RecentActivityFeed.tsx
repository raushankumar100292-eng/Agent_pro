import type { ActivityEntry } from '@/types/task'

interface Props { entries: ActivityEntry[] }

const TYPE_LABEL: Record<ActivityEntry['type'], { icon: string; color: string }> = {
  agent_registered: { icon: '＋', color: '#5BC0FF' },
  task_executed:     { icon: '▶', color: '#00E5FF' },
  agent_removed:     { icon: '－', color: '#94A3B8' },
  connector_error:   { icon: '!', color: '#F87171' },
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export default function RecentActivityFeed({ entries }: Props) {
  return (
    <section className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <h2 className="text-sm font-medium tracking-wide text-white/85 mb-4">Recent Activity</h2>

      {entries.length === 0 ? (
        <p className="text-xs text-slate-500/60 py-2">No activity yet — register an agent or run a test prompt.</p>
      ) : (
        <ul className="space-y-2">
          {entries.map((e) => {
            const meta = TYPE_LABEL[e.type] ?? TYPE_LABEL.task_executed
            return (
              <li key={e.id} className="flex items-start gap-3 text-xs">
                <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px]"
                  style={{ color: meta.color, background: `${meta.color}18`, border: `1px solid ${meta.color}33` }}>
                  {meta.icon}
                </span>
                <span className="flex-1 text-slate-300/80 font-light leading-relaxed">{e.message}</span>
                <span className="text-[10px] text-slate-500/50 shrink-0 tabular-nums">{timeAgo(e.createdAt)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
