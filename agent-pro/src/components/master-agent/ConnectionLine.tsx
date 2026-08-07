'use client'
import { useEffect, useId, useState } from 'react'

interface Props {
  /** Element id the line starts from (the Home rail icon). */
  fromId: string
  /** Element id the line terminates at (the Master Core). */
  toId: string
}

interface Geometry { d: string; x0: number; y0: number }

/**
 * A thin animated neon line connecting the Home icon to the Master Core.
 * Positions are measured from the live DOM (and re-measured on resize) so the
 * curve always lands on both anchors regardless of viewport size.
 */
export default function ConnectionLine({ fromId, toId }: Props) {
  const [geo, setGeo] = useState<Geometry | null>(null)
  const rawId = useId().replace(/[:]/g, '')
  const pathId = `ma-path-${rawId}`

  useEffect(() => {
    // Measure synchronously (layout is already committed in an effect) rather
    // than inside requestAnimationFrame — rAF is throttled when the tab isn't
    // being composited, which would otherwise leave the line unmeasured.
    const measure = () => {
      const a = document.getElementById(fromId)
      const b = document.getElementById(toId)
      if (!a || !b) return
      const ra = a.getBoundingClientRect()
      const rb = b.getBoundingClientRect()
      if (ra.width === 0 || rb.width === 0) return
      // Start just clear of the rail so the line emerges in open space.
      const x0 = ra.right + 16
      const y0 = ra.top + ra.height / 2
      // Terminate a little inside the core's left edge (tucks under the rings).
      const x1 = rb.left + rb.width * 0.1
      const y1 = rb.top + rb.height / 2
      const dx = x1 - x0
      const d = `M ${x0} ${y0} C ${x0 + dx * 0.5} ${y0}, ${x1 - dx * 0.5} ${y1}, ${x1} ${y1}`
      setGeo((prev) => (prev && prev.d === d ? prev : { d, x0, y0 }))
    }

    measure()
    // Fallback re-measures after fonts / late layout settle.
    const t1 = setTimeout(measure, 150)
    const t2 = setTimeout(measure, 700)
    window.addEventListener('resize', measure)

    const core = document.getElementById(toId)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (ro && core) ro.observe(core)

    return () => {
      clearTimeout(t1); clearTimeout(t2)
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [fromId, toId])

  if (!geo) return null

  return (
    <svg
      className="ma-line ma-fade"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 }}
    >
      {/* Base line — softly pulses every 4s */}
      <path id={pathId} className="ma-line-pulse" d={geo.d} fill="none"
        stroke="rgba(0,217,255,0.45)" strokeWidth={1.2}
        style={{ filter: 'drop-shadow(0 0 3px rgba(0,217,255,0.6))' }} />

      {/* Origin node at the Home icon */}
      <circle cx={geo.x0} cy={geo.y0} r={3} fill="#7FE9FF"
        style={{ filter: 'drop-shadow(0 0 6px rgba(0,217,255,0.9))' }} />

      {/* Energy particles travelling toward the core */}
      {[0, 1, 2].map((i) => (
        <circle key={i} r={2.2} fill="#9BEEFF" style={{ filter: 'drop-shadow(0 0 5px rgba(0,217,255,0.95))' }}>
          <animateMotion dur="3.2s" begin={`${i * 1.05}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;1" keyTimes="0;1">
            <mpath href={`#${pathId}`} />
          </animateMotion>
          <animate attributeName="opacity" dur="3.2s" begin={`${i * 1.05}s`} repeatCount="indefinite"
            values="0;1;1;0" keyTimes="0;0.12;0.85;1" />
        </circle>
      ))}
    </svg>
  )
}
