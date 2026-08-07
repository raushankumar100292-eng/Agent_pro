import Link from 'next/link'
import StatCard from './StatCard'

interface Counts { total: number; idle: number; busy: number; error: number; disabled: number }

interface Props { counts: Counts }

export default function AgentRegistrySummary({ counts }: Props) {
  return (
    <section className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-medium tracking-wide text-white/85">Agent Registry</h2>
        <Link href="/agents" className="text-[11px] text-[#5BC0FF]/80 hover:text-[#5BC0FF] tracking-wide">
          View all →
        </Link>
      </div>
      <div className="grid grid-cols-4 gap-3">
        <StatCard label="Total" value={counts.total} accent="#5BC0FF" />
        <StatCard label="Idle" value={counts.idle} accent="#8AB4F8" />
        <StatCard label="Busy" value={counts.busy} accent="#00E5FF" />
        <StatCard label="Error" value={counts.error} accent="#F87171" />
      </div>
    </section>
  )
}
