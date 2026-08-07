'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV = [
  { href: '/dashboard',  label: 'Home' },
  { href: '/agents',     label: 'Agent Registry' },
  { href: '/connectors', label: 'Connector Hub' },
  { href: '/database',   label: 'Database' },
]

interface Props { children: React.ReactNode }

/** Shared shell for the Phase 1 platform pages — top bar + tab nav, consistent across Dashboard/Agents/Connectors. */
export default function DashboardShell({ children }: Props) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen w-full" style={{ background: '#050608', overflow: 'auto' }}>
      {/* Ambient backdrop */}
      <div className="fixed inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse at 15% 0%, rgba(91,192,255,0.08), transparent 55%), radial-gradient(ellipse at 100% 100%, rgba(0,229,255,0.05), transparent 50%)',
      }} />

      <header className="sticky top-0 z-20 flex items-center justify-between px-8 py-4"
        style={{ background: 'rgba(5,6,8,0.75)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-8">
          <Link href="/?enter=1" className="flex items-center gap-2.5">
            <span className="text-sm font-semibold tracking-[0.25em] text-white glow-text">AGENT PRO</span>
            <span className="text-[10px] tracking-widest font-light text-[#5BC0FF]/50 border-l pl-2.5" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
              PHASE 1
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {NAV.map((item) => {
              const active = pathname === item.href
              return (
                <Link key={item.href} href={item.href}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium tracking-wide transition-colors"
                  style={{
                    color: active ? '#5BC0FF' : 'rgba(148,163,184,0.7)',
                    background: active ? 'rgba(91,192,255,0.1)' : 'transparent',
                    border: active ? '1px solid rgba(91,192,255,0.25)' : '1px solid transparent',
                  }}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" style={{ boxShadow: '0 0 6px #00E5FF' }} />
          <span className="text-[10px] tracking-widest text-slate-400/70">LOCAL SESSION · NO AUTH</span>
        </div>
      </header>

      <main className="relative z-10 px-8 py-8 max-w-[1400px] mx-auto">
        {children}
      </main>
    </div>
  )
}
