'use client'
import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Stars from '@/components/Stars'
import ParticleField from '@/components/ParticleField'
import ActivationPortal from '@/components/ActivationPortal'
import Navbar from '@/components/Navbar'
import LoginCard from '@/components/LoginCard'
import HUD from '@/components/HUD'

const HoloGlobe = dynamic(() => import('@/components/HoloGlobe'), { ssr: false })

type Phase = 'darkness' | 'lamp' | 'world' | 'interface'
type Theme = 'dark' | 'light'

export default function Home() {
  const [phase, setPhase]               = useState<Phase>('darkness')
  const [earthOpacity, setEarthOpacity] = useState(0)
  const [chatMinimized, setChatMinimized] = useState(false)   // chat pill/full — independent of globe
  const [theme, setTheme]               = useState<Theme>('dark')
  const [loggedIn, setLoggedIn]         = useState(false)      // true once SSO login succeeds

  /* Apply theme to <html> so CSS [data-theme] selectors work globally */
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const t = setTimeout(() => setPhase('lamp'), 1200)
    return () => clearTimeout(t)
  }, [])

  const handleActivate = useCallback(() => {
    setPhase('world')
    let op = 0
    const interval = setInterval(() => {
      op += 0.015
      setEarthOpacity(Math.min(op, 1))
      if (op >= 1) clearInterval(interval)
    }, 16)
    setTimeout(() => setPhase('interface'), 2800)
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(t => t === 'dark' ? 'light' : 'dark')
  }, [])

  const showUI    = phase === 'interface'
  const showEarth = phase === 'world' || phase === 'interface'
  const isLight   = theme === 'light'

  return (
    <main
      className={`relative w-screen h-screen overflow-hidden transition-colors duration-700 ${isLight ? 'bg-[#EEF2F7]' : 'bg-[#050608]'}`}
      onClick={() => setChatMinimized(true)}
    >
      {/* Stars + particles — hidden in light mode */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        animate={{ opacity: isLight ? 0 : 1 }}
        transition={{ duration: 0.8 }}
      >
        <Stars />
        <ParticleField />
      </motion.div>

      {/* Ambient glow behind the globe — breathing radial light for depth */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          right: loggedIn ? '-6%' : '-14%', top: '50%', transform: 'translateY(-50%)',
          width: loggedIn ? '40vw' : '82vw',
          height: loggedIn ? '40vw' : '82vw',
          maxWidth: loggedIn ? 520 : 1040,
          maxHeight: loggedIn ? 520 : 1040,
          zIndex: 2,
          background: 'radial-gradient(circle at 50% 50%, rgba(0,255,102,0.16) 0%, rgba(0,180,140,0.09) 32%, rgba(0,120,160,0.05) 55%, transparent 78%)',
          transition: 'right 0.9s cubic-bezier(0.16,1,0.3,1), width 0.9s cubic-bezier(0.16,1,0.3,1), height 0.9s cubic-bezier(0.16,1,0.3,1), max-width 0.9s cubic-bezier(0.16,1,0.3,1), max-height 0.9s cubic-bezier(0.16,1,0.3,1)',
        }}
        animate={{ opacity: earthOpacity > 0 ? [0.7, 1, 0.7] : 0 }}
        transition={{ opacity: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }}
      />

      {/* Globe — shrinks 60% once SSO login completes, keeps rotating in place */}
      <div
        className="absolute pointer-events-none"
        style={{
          right: '-10%', top: '50%', transform: 'translateY(-50%)',
          width: loggedIn ? '26vw' : '62vw',
          height: loggedIn ? '26vw' : '62vw',
          maxWidth: loggedIn ? 340 : 780,
          maxHeight: loggedIn ? 340 : 780,
          opacity: earthOpacity, zIndex: 3,
          /* fade the rectangular canvas edge into a soft circle so the globe's
             halo/grid never hard-clips against the container boundary */
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, white 58%, transparent 84%)',
          maskImage: 'radial-gradient(circle at 50% 50%, white 58%, transparent 84%)',
          transition: 'opacity 0.3s, width 0.9s cubic-bezier(0.16,1,0.3,1), height 0.9s cubic-bezier(0.16,1,0.3,1), max-width 0.9s cubic-bezier(0.16,1,0.3,1), max-height 0.9s cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        {(showEarth || earthOpacity > 0) && <HoloGlobe theme={theme} />}
      </div>

      {/* Vignette overlay — adapts to theme */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          zIndex: 4,
          background: isLight
            ? 'radial-gradient(ellipse at 30% 50%, transparent 30%, rgba(238,242,247,0.6) 70%, rgba(238,242,247,0.92) 100%)'
            : 'radial-gradient(ellipse at 30% 50%, transparent 30%, rgba(5,6,8,0.7) 70%, rgba(5,6,8,0.95) 100%)',
          transition: 'background 0.7s',
        }}
      />

      {/* Left edge fade */}
      <div
        className="absolute inset-y-0 left-0 w-32 pointer-events-none"
        style={{
          zIndex: 5,
          background: isLight
            ? 'linear-gradient(to right, rgba(238,242,247,0.9), transparent)'
            : 'linear-gradient(to right, rgba(5,6,8,0.9), transparent)',
          transition: 'background 0.7s',
        }}
      />

      <ActivationPortal onActivate={handleActivate} phase={phase} />
      <Navbar visible={showUI} theme={theme} />
      <HUD visible={showUI} theme={theme} onThemeToggle={toggleTheme} />

      <LoginCard
        visible={showUI}
        minimized={chatMinimized}
        theme={theme}
        onFocus={() => setChatMinimized(false)}
        onLoginSuccess={() => setLoggedIn(true)}
      />

      <AnimatePresence>
        {phase === 'darkness' && (
          <motion.div
            key="darkness"
            className="absolute inset-0 bg-[#050608]"
            style={{ zIndex: 30 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      {/* Scanline overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          zIndex: 6,
          opacity: isLight ? 0 : 1,
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)',
          transition: 'opacity 0.7s',
        }}
      />

      <AnimatePresence>
        {showUI && (
          <motion.div
            className="absolute bottom-6 right-6 text-[9px] tracking-widest font-mono"
            style={{ zIndex: 25, color: isLight ? 'rgba(60,60,80,0.35)' : 'rgba(100,116,139,0.3)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 1 }}
          >
            {new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
