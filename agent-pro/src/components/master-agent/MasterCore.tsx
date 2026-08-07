'use client'
import type { CSSProperties } from 'react'

interface Props {
  /** DOM id used by the connection line to anchor onto this core. */
  anchorId?: string
  onOpen?: () => void
}

/** A rotating ring built from a conic-gradient masked into a thin annulus. */
function ring(insetPct: number, thicknessPx: number, background: string, animation: string, glow?: string): CSSProperties {
  const mask = `radial-gradient(farthest-side, transparent calc(100% - ${thicknessPx}px), #000 calc(100% - ${thicknessPx}px))`
  return {
    position: 'absolute',
    inset: `${insetPct}%`,
    borderRadius: '50%',
    background,
    WebkitMaskImage: mask,
    maskImage: mask,
    animation,
    filter: glow,
  }
}

const HERO_RING =
  'conic-gradient(from 0deg,' +
  'transparent 0deg 8deg, #00D9FF 8deg 82deg, transparent 82deg 98deg,' +
  '#00D9FF 98deg 172deg, transparent 172deg 188deg,' +
  '#00D9FF 188deg 262deg, transparent 262deg 278deg,' +
  '#00D9FF 278deg 352deg, transparent 352deg 360deg)'

const MID_RING =
  'conic-gradient(from 40deg,' +
  'transparent 0deg 22deg, rgba(120,170,255,0.75) 22deg 150deg, transparent 150deg 200deg,' +
  'rgba(120,170,255,0.75) 200deg 330deg, transparent 330deg 360deg)'

const PARTICLES = [
  { dur: 12, rev: false, top: 1.5, size: 4, color: '#7FE9FF' },
  { dur: 17, rev: true, top: 7, size: 3, color: '#A855F7' },
  { dur: 9, rev: false, top: 15, size: 2.5, color: '#00D9FF' },
  { dur: 22, rev: true, top: 23, size: 2, color: '#8AB4F8' },
]

export default function MasterCore({ anchorId, onOpen }: Props) {
  return (
    <div
      id={anchorId}
      className="ma-core relative ma-fade"
      style={{ width: 'clamp(280px, 32vw, 420px)', aspectRatio: '1 / 1', zIndex: 10 }}
      role="button"
      tabIndex={0}
      aria-label="Open Master Agent console"
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen?.() } }}
    >
      {/* Light reflection underneath the core */}
      <div style={{
        position: 'absolute', left: '50%', bottom: '-7%', width: '64%', height: '15%',
        transform: 'translateX(-50%)',
        background: 'radial-gradient(ellipse at center, rgba(0,217,255,0.22), transparent 70%)',
        filter: 'blur(7px)', pointerEvents: 'none',
      }} />

      {/* Floating group — the anchor id stays on the static parent so the
          connection line endpoint doesn't drift with the float animation. */}
      <div style={{ position: 'absolute', inset: 0, animation: 'ma-float 7s ease-in-out infinite' }}>
        {/* Breathing ambient glow */}
        <div className="ma-glow-breathe" style={{
          position: 'absolute', inset: '-16%', borderRadius: '50%',
          background: 'radial-gradient(circle at 50% 50%, rgba(0,140,255,0.30), rgba(0,110,255,0.10) 42%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        {/* Hover-only glow boost */}
        <div className="ma-glow-hover" style={{
          position: 'absolute', inset: '-20%', borderRadius: '50%',
          background: 'radial-gradient(circle at 50% 50%, rgba(0,217,255,0.28), transparent 65%)',
          pointerEvents: 'none',
        }} />

        {/* Energy pulse — expands and fades every 4s */}
        <div style={{
          position: 'absolute', inset: '4%', borderRadius: '50%',
          border: '1px solid rgba(0,217,255,0.5)',
          animation: 'ma-energy-pulse 4s ease-out infinite', pointerEvents: 'none',
        }} />

        {/* Outer faint boundary ring */}
        <div style={ring(1, 1, 'rgba(0,217,255,0.12)', 'ma-spin 60s linear infinite')} />
        {/* Hero segmented ring (slow clockwise) */}
        <div style={ring(6, 2.5, HERO_RING, 'ma-spin 8s linear infinite', 'drop-shadow(0 0 6px rgba(0,217,255,0.65))')} />
        {/* Mid ring (counter-rotating) */}
        <div style={ring(19, 1.5, MID_RING, 'ma-spin-rev 12s linear infinite', 'drop-shadow(0 0 4px rgba(120,170,255,0.5))')} />
        {/* Dotted orbit ring (very slow) */}
        <div style={{
          position: 'absolute', inset: '26%', borderRadius: '50%',
          border: '1px dotted rgba(0,217,255,0.22)',
          animation: 'ma-spin 44s linear infinite',
        }} />

        {/* Orbiting particles */}
        {PARTICLES.map((p, i) => (
          <div key={i} style={{
            position: 'absolute', inset: 0,
            animation: `${p.rev ? 'ma-spin-rev' : 'ma-spin'} ${p.dur}s linear infinite`,
          }}>
            <span style={{
              position: 'absolute', top: `${p.top}%`, left: '50%',
              width: p.size, height: p.size, marginLeft: -(p.size / 2),
              borderRadius: '50%', background: p.color,
              boxShadow: `0 0 7px ${p.color}`,
            }} />
          </div>
        ))}

        {/* Center disc + Accenture chevron */}
        <div className="ma-core-disc" style={{
          position: 'absolute', inset: '33%', borderRadius: '50%',
          background: 'radial-gradient(circle at 50% 38%, rgba(12,28,50,0.92), rgba(4,9,18,0.96))',
          border: '1px solid rgba(0,217,255,0.32)',
          boxShadow: '0 0 30px rgba(0,217,255,0.15), inset 0 0 22px rgba(0,217,255,0.10)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg className="ma-chevron" viewBox="0 0 40 44" style={{ width: '38%', filter: 'drop-shadow(0 0 8px rgba(168,85,247,0.7))' }}>
            <defs>
              <linearGradient id="ma-chev" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#C084FC" />
                <stop offset="1" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
            <path d="M12 8 L28 22 L12 36" fill="none" stroke="url(#ma-chev)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  )
}
