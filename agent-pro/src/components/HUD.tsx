'use client'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'

interface Props {
  visible: boolean
  theme: 'dark' | 'light'
  onThemeToggle: () => void
}

function Counter({ target, suffix = '' }: { target: number; suffix?: string }) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let start = 0
    const step = target / 60
    const timer = setInterval(() => {
      start += step
      if (start >= target) { setValue(target); clearInterval(timer) }
      else setValue(Math.floor(start))
    }, 16)
    return () => clearInterval(timer)
  }, [target])
  return <span>{value.toLocaleString()}{suffix}</span>
}

const METRICS = [
  { label: 'AGENTS ACTIVE', value: 247, suffix: '' },
  { label: 'TASKS/MIN',     value: 1840, suffix: '' },
  { label: 'UPTIME',        value: 99,   suffix: '.9%' },
]

export default function HUD({ visible, theme, onThemeToggle }: Props) {
  const [dots, setDots] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setDots(d => (d + 1) % 4), 500)
    return () => clearInterval(t)
  }, [])

  const isLight   = theme === 'light'
  const accent    = isLight ? '#A100FF' : '#5BC0FF'
  const textMuted = isLight ? 'rgba(60,60,80,0.55)'  : 'rgba(148,163,184,0.6)'
  const textBright= isLight ? '#0A0A1E' : '#ffffff'
  const metricColor = isLight ? '#A100FF' : '#8AB4F8'

  return (
    <>
      {/* Top bar — plain CSS transition, not framer-motion's animate prop (see
          note in src/app/page.tsx on why reactive animate updates aren't reliable here) */}
      <header
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4"
        style={{
          zIndex: 25, paddingLeft: 80,
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(-20px)',
          transition: 'opacity 0.8s cubic-bezier(0.16,1,0.3,1), transform 0.8s cubic-bezier(0.16,1,0.3,1)',
          pointerEvents: visible ? 'auto' : 'none',
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3">
          <span
            className="text-sm font-semibold tracking-[0.25em]"
            style={{
              color: textBright,
              textShadow: isLight
                ? '0 0 20px rgba(161,0,255,0.3)'
                : '0 0 20px rgba(91,192,255,0.4)',
            }}
          >
            AGENT PRO
          </span>
          <span
            className="text-[10px] tracking-widest font-light border-l pl-3"
            style={{ color: `${accent}66`, borderColor: isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)' }}
          >
            v2.4.1
          </span>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-4">
          {/* Online status */}
          <div className="flex items-center gap-1.5">
            <motion.div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: isLight ? '#A100FF' : '#00E5FF', boxShadow: `0 0 6px ${isLight ? '#A100FF' : '#00E5FF'}` }}
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-[9px] tracking-[0.2em] font-light" style={{ color: `${accent}b3` }}>
              ONLINE
            </span>
          </div>

          <div className="w-px h-4" style={{ background: isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)' }} />

          {/* ── Theme toggle (sun / moon) ── */}
          <motion.button
            onClick={(e) => { e.stopPropagation(); onThemeToggle() }}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all relative"
            style={{
              background: isLight ? 'rgba(161,0,255,0.08)' : 'rgba(91,192,255,0.06)',
              border: `1px solid ${isLight ? 'rgba(161,0,255,0.25)' : 'rgba(91,192,255,0.15)'}`,
              color: accent,
            }}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            <div
              style={{
                transform: isLight ? 'rotate(0deg) scale(1)' : 'rotate(180deg) scale(0.85)',
                transition: 'transform 0.4s cubic-bezier(0.16,1,0.3,1)',
              }}
            >
              {isLight ? (
                /* Moon icon — shown in light mode to switch back to dark */
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
                </svg>
              ) : (
                /* Sun icon — shown in dark mode to switch to light */
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                </svg>
              )}
            </div>
          </motion.button>

        </div>
      </header>

      {/* Bottom-left status */}
      <div
        className="absolute bottom-6 left-20 flex items-center gap-3"
        style={{
          zIndex: 25,
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(10px)',
          transition: 'opacity 0.8s ease 0.4s, transform 0.8s ease 0.4s',
        }}
      >
        <span className="text-[10px] tracking-[0.3em] font-light" style={{ color: `${accent}99` }}>
          SYSTEM INITIALIZING{'.'.repeat(dots)}
        </span>
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map(i => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: i <= dots ? accent : `${accent}33`, opacity: i <= dots ? 1 : 0.3, transition: 'opacity 0.3s' }}
            />
          ))}
        </div>
      </div>

      {/* Metrics strip */}
      <div
        className="absolute flex gap-6"
        style={{
          zIndex: 22, top: 72, left: 80,
          opacity: visible ? 1 : 0,
          transition: 'opacity 0.8s ease 0.6s',
        }}
      >
        {METRICS.map((m) => (
          <div
            key={m.label}
            className="flex flex-col gap-0.5"
          >
            <span className="text-[8px] tracking-[0.25em] font-light" style={{ color: textMuted }}>
              {m.label}
            </span>
            <span className="text-sm font-light tabular-nums" style={{ color: metricColor, textShadow: `0 0 10px ${metricColor}4d` }}>
              <Counter target={m.value} suffix={m.suffix} />
            </span>
          </div>
        ))}
      </div>

      {/* HUD corner brackets */}
      {visible && (
        <>
          <motion.div className="absolute top-4 right-4" style={{ zIndex: 5 }}
            initial={{ opacity: 0 }} animate={{ opacity: isLight ? 0.15 : 0.3 }} transition={{ delay: 1 }}>
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <path d="M40 0 L20 0 L20 2 L38 2 L38 20 L40 20 Z" fill={accent} />
            </svg>
          </motion.div>
          <motion.div className="absolute bottom-4 right-4" style={{ zIndex: 5 }}
            initial={{ opacity: 0 }} animate={{ opacity: isLight ? 0.15 : 0.3 }} transition={{ delay: 1.1 }}>
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <path d="M40 40 L20 40 L20 38 L38 38 L38 20 L40 20 Z" fill={accent} />
            </svg>
          </motion.div>
          <motion.div className="absolute bottom-4 left-16" style={{ zIndex: 5 }}
            initial={{ opacity: 0 }} animate={{ opacity: isLight ? 0.15 : 0.3 }} transition={{ delay: 1.2 }}>
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <path d="M0 40 L20 40 L20 38 L2 38 L2 20 L0 20 Z" fill={accent} />
            </svg>
          </motion.div>
        </>
      )}
    </>
  )
}
