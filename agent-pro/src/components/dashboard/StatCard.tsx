interface Props {
  label: string
  value: string | number
  accent?: string
  hint?: string
}

/** Reusable glassmorphic stat tile used across the Home Dashboard. */
export default function StatCard({ label, value, accent = '#5BC0FF', hint }: Props) {
  return (
    <div className="rounded-2xl px-5 py-4 flex flex-col gap-1"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', backdropFilter: 'blur(20px)' }}>
      <span className="text-[10px] tracking-[0.2em] font-light text-slate-400/70">{label.toUpperCase()}</span>
      <span className="text-2xl font-light tabular-nums" style={{ color: accent, textShadow: `0 0 16px ${accent}40` }}>
        {value}
      </span>
      {hint && <span className="text-[10px] text-slate-500/60 font-light">{hint}</span>}
    </div>
  )
}
