'use client'
import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import ControlRail, { RAIL_WIDTH } from './ControlRail'
import ConnectionLine from './ConnectionLine'
import MasterCore from './MasterCore'
import StatusLabels from './StatusLabels'

const VERSION = 'v2.4.1'

/**
 * The Master Agent Dashboard — the Control Plane's visual identity, not a
 * monitoring surface. A single animated holographic core sits at the centre,
 * wired to the Home rail icon by an animated neon line. Clicking the core
 * opens the Master Console (/console).
 */
export default function MasterAgentDashboard() {
  const router = useRouter()
  const openConsole = useCallback(() => router.push('/console'), [router])

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: '#05070A' }}>
      {/* Ambient depth — soft cyan / purple light pools */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          'radial-gradient(ellipse 60% 50% at 62% 48%, rgba(0,120,200,0.10), transparent 60%),' +
          'radial-gradient(ellipse at 100% 0%, rgba(124,58,237,0.06), transparent 45%),' +
          'radial-gradient(ellipse at 0% 100%, rgba(0,217,255,0.05), transparent 50%)',
      }} />

      {/* Neon connection line: Home icon → core (fixed overlay, measured) */}
      <ConnectionLine fromId="ma-home-anchor" toId="ma-core-anchor" />

      {/* Left icon rail */}
      <ControlRail />

      {/* Header */}
      <header
        className="absolute top-0 right-0 flex items-start justify-between px-9 py-6"
        style={{ left: RAIL_WIDTH, zIndex: 15 }}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-semibold tracking-[0.28em] text-white/90 glow-text">AGENT PRO</span>
          <span className="text-[10px] tracking-widest font-light pl-2.5" style={{ color: 'rgba(0,217,255,0.55)', borderLeft: '1px solid rgba(255,255,255,0.12)' }}>{VERSION}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#34D399', boxShadow: '0 0 8px #34D399' }} />
          <span className="text-[10px] tracking-[0.22em] uppercase" style={{ color: 'rgba(148,163,184,0.7)' }}>System Status · <span style={{ color: '#34D399' }}>Online</span></span>
        </div>
      </header>

      {/* Title block — small, high, does not compete with the core */}
      <div className="absolute top-6 left-0 right-0 flex flex-col items-center pointer-events-none" style={{ paddingLeft: RAIL_WIDTH, zIndex: 15 }}>
        <h1 className="text-[15px] font-light tracking-[0.42em] text-white/90 glow-text">MASTER AGENT</h1>
        <p className="text-[9px] tracking-[0.42em] uppercase mt-1.5" style={{ color: 'rgba(0,217,255,0.45)' }}>Control Plane</p>
      </div>

      {/* Center stage — the one focal object + tiny readouts */}
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ paddingLeft: RAIL_WIDTH, zIndex: 10 }}>
        <MasterCore anchorId="ma-core-anchor" onOpen={openConsole} />
        <div className="mt-16">
          <StatusLabels />
        </div>
      </div>
    </div>
  )
}
