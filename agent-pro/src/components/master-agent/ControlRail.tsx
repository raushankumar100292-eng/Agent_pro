'use client'
import Link from 'next/link'
import type { ReactNode } from 'react'

export const RAIL_WIDTH = 76

interface RailItem {
  key: string
  label: string
  href?: string
  soon?: boolean
  active?: boolean
  anchorId?: string
  icon: ReactNode
}

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

const ICONS = {
  home: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><path d="M3 10.5 12 4l9 6.5" /><path d="M5 9.5V20h14V9.5" /></svg>,
  registry: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M9 4V3h6v1" /><path d="M9 10h6M9 14h4" /></svg>,
  connectors: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" /><path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" /></svg>,
  console: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m7 10 3 2-3 2M13 14h4" /></svg>,
  database: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" /><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></svg>,
  analytics: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><path d="M5 20V10M12 20V4M19 20v-7" /></svg>,
  security: <svg viewBox="0 0 24 24" width="20" height="20" {...S}><path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></svg>,
}

const ITEMS: RailItem[] = [
  { key: 'home', label: 'Master Agent', href: '/dashboard', active: true, anchorId: 'ma-home-anchor', icon: ICONS.home },
  { key: 'registry', label: 'Agent Registry', href: '/agents', icon: ICONS.registry },
  { key: 'connectors', label: 'Connector Hub', href: '/connectors', icon: ICONS.connectors },
  { key: 'console', label: 'Console · coming soon', soon: true, icon: ICONS.console },
  { key: 'database', label: 'Database', href: '/database', icon: ICONS.database },
  { key: 'analytics', label: 'Analytics · coming soon', soon: true, icon: ICONS.analytics },
  { key: 'security', label: 'Security · coming soon', soon: true, icon: ICONS.security },
]

function itemStyle(active?: boolean): React.CSSProperties {
  return {
    color: active ? '#00D9FF' : 'rgba(148,163,184,0.65)',
    background: active ? 'rgba(0,217,255,0.10)' : 'transparent',
    border: `1px solid ${active ? 'rgba(0,217,255,0.35)' : 'transparent'}`,
    boxShadow: active ? '0 0 18px rgba(0,217,255,0.18)' : 'none',
  }
}

export default function ControlRail() {
  return (
    <aside
      className="fixed top-0 left-0 bottom-0 flex flex-col items-center"
      style={{ width: RAIL_WIDTH, zIndex: 20, borderRight: '1px solid rgba(255,255,255,0.05)', background: 'rgba(5,7,10,0.35)', backdropFilter: 'blur(12px)' }}
    >
      {/* Brand glyph */}
      <Link href="/?enter=1" aria-label="Agent Pro" className="mt-5 mb-8 flex items-center justify-center"
        style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(0,217,255,0.08)', border: '1px solid rgba(0,217,255,0.25)', color: '#00D9FF' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" {...S}>
          <circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17" />
        </svg>
      </Link>

      <nav className="flex flex-col items-center gap-2.5">
        {ITEMS.map((item) => {
          const inner = (
            <span
              id={item.anchorId}
              className="ma-rail-item relative flex items-center justify-center"
              style={{ width: 44, height: 44, borderRadius: 12, ...itemStyle(item.active), opacity: item.soon ? 0.4 : 1 }}
            >
              {item.active && (
                <span style={{ position: 'absolute', left: -13, top: '50%', transform: 'translateY(-50%)', width: 3, height: 18, borderRadius: 2, background: '#00D9FF', boxShadow: '0 0 8px #00D9FF' }} />
              )}
              {item.icon}
            </span>
          )
          if (item.href) {
            return <Link key={item.key} href={item.href} title={item.label} aria-label={item.label}>{inner}</Link>
          }
          return (
            <button key={item.key} type="button" title={item.label} aria-label={item.label} disabled={item.soon} style={{ cursor: item.soon ? 'not-allowed' : 'pointer' }}>
              {inner}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
