'use client'
import { useState, type ReactNode } from 'react'
import DashboardShell from '@/components/dashboard/DashboardShell'
import RecentActivityFeed from '@/components/dashboard/RecentActivityFeed'
import { useDashboard } from '@/hooks/useDashboard'

/**
 * Master Brain — the 24K-gold Master Agent Core.
 *
 * Visual hierarchy: 24K GOLD BRAIN → SOFT WHITE AURA → GOLDEN SPIRAL →
 * AGENT CONNECTIONS → AGENT NODES. No radar/concentric rings. The gold brain
 * stays the dominant element. The orbiting agent nodes are a STATIC preview;
 * live wiring (connected agents from the session registry driving the brain
 * state) lands in a later phase. Stats/Connectors/Activity use real data.
 */
const GOLD = '#F5C542'

const STATE_COLOR: Record<string, string> = {
  connected: '#34D399',     // green  — connected / healthy
  communicating: '#00E5FF', // cyan   — communicating
  processing: '#F5C542',    // gold   — processing
  error: '#F87171',         // red    — disconnected / error
}

const NODE_DEFS = [
  { label: 'Prompt Studio', state: 'communicating' },
  { label: 'Agent A', state: 'connected' },
  { label: 'Agent B', state: 'processing' },
  { label: 'Agent C', state: 'connected' },
  { label: 'Agent D', state: 'error' },
  { label: 'Agent E', state: 'connected' },
]
// Wide elliptical orbit — fills the horizontal space so more agents fit as they connect.
const RX = 43
const RY = 33
const NODES = NODE_DEFS.map((n, i) => {
  const a = ((-90 + (i * 360) / NODE_DEFS.length) * Math.PI) / 180
  return { ...n, x: 50 + RX * Math.cos(a), y: 50 + RY * Math.sin(a) }
})

// ── Master Core state, derived from agent activity (live wiring later) ──
type CoreState = 'idle' | 'communicating' | 'processing' | 'error'
function deriveCoreState(): CoreState {
  if (NODES.some((n) => n.state === 'processing')) return 'processing'
  if (NODES.some((n) => n.state === 'communicating')) return 'communicating'
  if (NODES.some((n) => n.state === 'error')) return 'error'
  return 'idle'
}
const CORE_STATE: Record<CoreState, { glow: number; aura: number; auraRGB: string; spiral: number; spiralDur: number }> = {
  idle:          { glow: 0.30, aura: 0.16, auraRGB: '255,250,240', spiral: 0.5,  spiralDur: 42 },
  communicating: { glow: 0.40, aura: 0.28, auraRGB: '255,250,240', spiral: 0.72, spiralDur: 34 },
  processing:    { glow: 0.52, aura: 0.30, auraRGB: '255,246,222', spiral: 0.9,  spiralDur: 22 },
  error:         { glow: 0.34, aura: 0.26, auraRGB: '248,113,113', spiral: 0.5,  spiralDur: 40 },
}

/** A soft energy spiral (Archimedean) around the brain — not a geometric circle. */
function spiralPath(startR: number, endR: number, turns: number, startDeg: number): string {
  const steps = 140
  const start = (startDeg * Math.PI) / 180
  const total = turns * 2 * Math.PI
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const ang = start + t * total
    const rad = startR + (endR - startR) * t
    d += `${i === 0 ? 'M' : 'L'} ${(50 + rad * Math.cos(ang)).toFixed(2)} ${(50 + rad * Math.sin(ang)).toFixed(2)} `
  }
  return d.trim()
}
const SPIRALS = [spiralPath(22, 46, 1.35, 0), spiralPath(22, 46, 1.35, 180)]

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="text-center">
      <div className="text-lg font-light tabular-nums" style={{ color: '#5BC0FF' }}>{value}</div>
      <div className="text-[9px] tracking-[0.2em] uppercase text-slate-500/70 mt-0.5">{label}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <p className="text-[10px] tracking-[0.2em] uppercase text-slate-500/70 mb-3">{title}</p>
      {children}
    </div>
  )
}

function Pill({ children, tone }: { children: ReactNode; tone?: 'gold' | 'ok' }) {
  const style =
    tone === 'gold'
      ? { background: 'rgba(245,197,66,0.12)', border: '1px solid rgba(245,197,66,0.4)', color: GOLD }
      : tone === 'ok'
        ? { background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.35)', color: '#34D399' }
        : { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(226,232,240,0.85)' }
  return <span className="px-3 py-1.5 rounded-lg text-xs font-medium" style={style}>{children}</span>
}

function StatusRow({ name, status, color }: { name: string; status: string; color: string }) {
  return (
    <div className="flex items-center justify-between py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
        <span className="text-xs text-white/85">{name}</span>
      </div>
      <span className="text-[10px] tracking-widest" style={{ color }}>{status}</span>
    </div>
  )
}

function MasterCoreViz() {
  const [imgOk, setImgOk] = useState(true)
  const s = CORE_STATE[deriveCoreState()]
  const flowNodes = NODES.filter((n) => n.state === 'communicating' || n.state === 'processing')

  return (
    <div className="relative w-full" style={{ height: 'clamp(420px, 66vh, 640px)' }}>
      {/* ── Agent connections + nodes (wide network, fills the panel) ── */}
      <div className="absolute inset-0">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
          {NODES.map((n, i) => (
            <path key={`l${i}`} id={`ma-ln-${i}`} d={`M 50 50 L ${n.x.toFixed(2)} ${n.y.toFixed(2)}`}
              fill="none" stroke={STATE_COLOR[n.state]} strokeOpacity="0.3" strokeWidth="0.4" vectorEffect="non-scaling-stroke" />
          ))}
          {flowNodes.map((n) => {
            const i = NODES.indexOf(n)
            return (
              <circle key={`p${i}`} r="0.85" fill={STATE_COLOR[n.state]}>
                <animateMotion dur="3.2s" begin={`${i * 0.4}s`} repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
                  <mpath href={`#ma-ln-${i}`} />
                </animateMotion>
              </circle>
            )
          })}
        </svg>

        {NODES.map((n, i) => {
          const color = STATE_COLOR[n.state]
          return (
            <div key={`n${i}`} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${n.x}%`, top: `${n.y}%` }}>
              <div className="flex flex-col items-center gap-1">
                <span className="flex items-center justify-center rounded-full" style={{
                  width: 16, height: 16, background: 'rgba(5,15,30,0.9)', border: `1.5px solid ${color}`, boxShadow: `0 0 8px ${color}80`,
                }}>
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: color }} />
                </span>
                <span className="text-[9px] whitespace-nowrap" style={{ color: 'rgba(203,213,225,0.72)' }}>{n.label}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* ── master-core-brain: aura → glow → spiral → 24K gold brain ── */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ height: '34%', aspectRatio: '1 / 1' }}>
        <div className="relative w-full h-full flex items-center justify-center">
          {/* soft white aura (state-tinted) */}
          <div className="absolute rounded-full" style={{
            inset: '-52%',
            background: `radial-gradient(circle, rgba(${s.auraRGB},${s.aura}), rgba(${s.auraRGB},${s.aura * 0.32}) 34%, transparent 62%)`,
            transition: 'background 0.6s ease',
          }} />
          {/* warm golden ambient glow (breathing) */}
          <div className="ma-glow-breathe absolute rounded-full" style={{
            inset: '-70%',
            background: `radial-gradient(circle, rgba(245,197,66,${s.glow}), rgba(232,185,35,${s.glow * 0.4}) 40%, transparent 66%)`,
          }} />
          {/* golden spiral energy — thin, blurred, slowly rotating, behind the brain */}
          <svg className="absolute" viewBox="0 0 100 100" preserveAspectRatio="none"
            style={{ inset: '-52%', overflow: 'visible', filter: 'blur(0.8px)' }}>
            <defs>
              <radialGradient id="ma-spiral-grad" cx="50%" cy="50%" r="50%">
                <stop offset="18%" stopColor={GOLD} stopOpacity={s.spiral * 0.15} />
                <stop offset="46%" stopColor={GOLD} stopOpacity={s.spiral} />
                <stop offset="88%" stopColor={GOLD} stopOpacity="0" />
              </radialGradient>
            </defs>
            <g style={{ transformOrigin: '50px 50px', animation: `ma-spin ${s.spiralDur}s linear infinite` }}>
              {SPIRALS.map((d, i) => (
                <path key={i} d={d} fill="none" stroke="url(#ma-spiral-grad)" strokeWidth="0.7"
                  strokeLinecap="round" vectorEffect="non-scaling-stroke"
                  style={{ filter: `drop-shadow(0 0 2px rgba(245,197,66,${s.spiral * 0.6}))` }} />
              ))}
            </g>
          </svg>

          {/* the 24K gold brain — dominant */}
          {imgOk ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src="/master-brain.png" alt="Master Core — 24K gold brain" onError={() => setImgOk(false)}
              className="ma-brain-pulse relative w-full h-full"
              style={{
                objectFit: 'contain',
                filter: 'drop-shadow(0 0 14px rgba(245,197,66,0.5))',
                WebkitMaskImage: 'radial-gradient(60% 62% at 50% 47%, #000 60%, transparent 86%)',
                maskImage: 'radial-gradient(60% 62% at 50% 47%, #000 60%, transparent 86%)',
              }} />
          ) : (
            <span className="ma-brain-pulse relative text-5xl">🧠</span>
          )}

          <span className="absolute text-[8px] tracking-[0.3em] uppercase whitespace-nowrap"
            style={{ top: '108%', left: '50%', transform: 'translateX(-50%)', color: GOLD }}>Master Core</span>
        </div>
      </div>
    </div>
  )
}

const LEGEND = [
  { label: 'Connected', color: STATE_COLOR.connected },
  { label: 'Communicating', color: STATE_COLOR.communicating },
  { label: 'Processing', color: STATE_COLOR.processing },
  { label: 'Error', color: STATE_COLOR.error },
]

export default function MasterBrainPage() {
  const { data } = useDashboard()
  const total = data?.agentCounts.total ?? 0
  const working = data?.agentCounts.busy ?? 0
  const connectors = data?.connectors ?? []
  const cliActive = connectors.filter((c) => c.status === 'connected').length

  return (
    <DashboardShell>
      {/* Visualization — full, wide view */}
      <div className="relative rounded-2xl p-4 mb-6 overflow-hidden" style={{
        background: 'radial-gradient(circle at 50% 42%, rgba(10,20,35,0.55), rgba(5,7,10,0.85))',
        border: '1px solid rgba(255,255,255,0.06)',
      }}>
        <MasterCoreViz />

        {/* Status bar — lower-left, below the brain */}
        <div className="absolute left-6 bottom-6">
          <div className="flex items-center gap-8">
            <Stat value={total} label="Connected" />
            <Stat value={working} label="Working" />
            <Stat value={cliActive} label="CLI Active" />
            <Stat value={0} label="Queued" />
          </div>
          <div className="flex items-center gap-4 mt-3">
            {LEGEND.map((l) => (
              <span key={l.label} className="flex items-center gap-1.5 text-[10px] text-slate-400/70">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: l.color, boxShadow: `0 0 5px ${l.color}` }} />
                {l.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Active Pipeline */}
      <div className="mb-6">
        <Section title="Active Pipeline">
          <div className="flex items-center gap-2 flex-wrap">
            <Pill>Prompt Studio</Pill>
            <span className="text-slate-500">→</span>
            <Pill tone="gold">Master Core</Pill>
            <span className="text-slate-500">→</span>
            <Pill>Claude CLI</Pill>
            <span className="text-slate-500">→</span>
            <Pill tone="ok">Response ✓</Pill>
          </div>
        </Section>
      </div>

      {/* Agent + Connector status */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <Section title="Agent Status">
          <StatusRow name="Prompt Studio" status="IDLE" color="#8AB4F8" />
          <StatusRow name="Agent B" status="WORKING" color="#00E5FF" />
        </Section>
        <Section title="Connector Status">
          {connectors.length > 0
            ? connectors.map((c) => (
                <StatusRow key={c.id} name={c.provider} status={c.status.toUpperCase()}
                  color={c.status === 'connected' ? '#34D399' : '#F87171'} />
              ))
            : <p className="text-xs text-slate-500/60">No connectors</p>}
        </Section>
      </div>

      {/* Recent Activity */}
      <RecentActivityFeed entries={data?.recentActivity ?? []} />
    </DashboardShell>
  )
}
