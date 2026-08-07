'use client'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
import { useState, useRef, useEffect } from 'react'

interface Props {
  visible: boolean
  minimized?: boolean
  theme?: 'dark' | 'light'
  onFocus?: () => void
  onLoginSuccess?: () => void
}

type Mode = 'login' | 'chat'
interface Message { role: 'user' | 'claude'; text: string; id: number }

const MODELS = [
  { id: 'claude-sonnet-4-5', label: 'Sonnet 4.5' },
  { id: 'claude-opus-4-5',   label: 'Opus 4.5'   },
  { id: 'claude-haiku-4-5',  label: 'Haiku 4.5'  },
  { id: 'claude-sonnet-4',   label: 'Sonnet 4'    },
] as const

export default function LoginCard({
  visible,
  minimized = false,
  theme = 'dark',
  onFocus,
  onLoginSuccess,
}: Props) {
  const [mode, setMode]     = useState<Mode>('login')
  const [email, setEmail]   = useState('')
  const [signing, setSigning]   = useState(false)
  const [loginErr, setLoginErr] = useState('')
  const [model, setModel]   = useState('claude-sonnet-4-5')
  const [showModelMenu, setShowModelMenu] = useState(false)

  const [messages, setMessages]   = useState<Message[]>([])
  const [input, setInput]         = useState('')
  const [asking, setAsking]       = useState(false)
  const [claudeErr, setClaudeErr] = useState('')
  const [maximized, setMaximized] = useState(false)
  const [checkingConnection, setCheckingConnection] = useState(true)
  const bottomRef   = useRef<HTMLDivElement>(null)
  const draggingRef = useRef<boolean>(false)
  const dragControls = useDragControls()
  const hasCheckedConnection = useRef(false)
  // Monotonic counter for message keys — Date.now() has only millisecond resolution,
  // so two messages created in the same tick (e.g. the user message and its immediately
  // following Claude placeholder) can collide and produce duplicate React keys.
  const nextMessageId = useRef(0)
  const genMessageId = () => ++nextMessageId.current

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  /* Skip the login screen entirely if Claude is already connected — reuses the
     same cached, near-instant health check the Connector Hub uses, so this
     never has to spend tokens on a real prompt just to check reachability. */
  useEffect(() => {
    // Guard against React Strict Mode's dev-only double-invocation of effects —
    // without this, two overlapping AnimatePresence transitions can race and
    // get stuck (the "checking" panel fades out but never actually unmounts).
    if (hasCheckedConnection.current) return
    hasCheckedConnection.current = true
    ;(async () => {
      try {
        const res = await fetch('/api/connectors')
        const data = await res.json()
        const claude = (data.connectors ?? []).find((c: { id: string }) => c.id === 'con_001')
        if (claude?.status === 'connected') {
          setMode('chat')
          setMessages([{ role: 'claude', text: `👋 Agent Pro connected — ${modelLabel} is live. Ask me anything.`, id: genMessageId() }])
          onLoginSuccess?.()
        }
      } catch {
        // Connector unreachable — fall through to the normal sign-in screen.
      } finally {
        setCheckingConnection(false)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isLight    = theme === 'light'
  const accent     = isLight ? '#A100FF' : '#5BC0FF'
  const accentDim  = isLight ? 'rgba(161,0,255,0.12)' : 'rgba(91,192,255,0.08)'
  const accentBorder = isLight ? 'rgba(161,0,255,0.25)' : 'rgba(91,192,255,0.15)'
  const panelBg    = isLight
    ? 'rgba(255,255,255,0.88)'
    : 'rgba(5,15,35,0.65)'
  const panelBorder = isLight
    ? 'rgba(161,0,255,0.18)'
    : 'rgba(91,192,255,0.15)'
  const panelShadow = isLight
    ? '0 0 40px rgba(161,0,255,0.06),0 20px 60px rgba(0,0,0,0.12),inset 0 0 40px rgba(161,0,255,0.02)'
    : '0 0 40px rgba(91,192,255,0.08),0 20px 60px rgba(0,0,0,0.6),inset 0 0 40px rgba(91,192,255,0.03)'
  const textPrimary   = isLight ? '#0A0A1E' : '#ffffff'
  const textSecondary = isLight ? 'rgba(60,60,80,0.6)' : 'rgba(148,163,184,0.6)'
  const inputBg    = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)'
  const inputBorder = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.08)'
  const userMsgBg  = isLight ? 'rgba(161,0,255,0.08)' : 'rgba(91,192,255,0.12)'
  const userMsgBorder = isLight ? 'rgba(161,0,255,0.2)' : 'rgba(91,192,255,0.2)'
  const userMsgColor  = isLight ? '#2a0044' : '#e2f4ff'
  const botMsgBg      = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)'
  const botMsgBorder  = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)'
  const botMsgColor   = isLight ? 'rgba(10,10,30,0.85)' : 'rgba(255,255,255,0.85)'
  const divider    = isLight ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'

  const PANEL_STYLE: React.CSSProperties = {
    background: panelBg,
    backdropFilter: 'blur(32px)',
    WebkitBackdropFilter: 'blur(32px)',
    border: `1px solid ${panelBorder}`,
    boxShadow: panelShadow,
  }

  const modelLabel = MODELS.find(m => m.id === model)?.label ?? model
  const isMini = minimized && mode === 'chat'

  /* ── Login ── */
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginErr('')
    setSigning(true)
    try {
      const res  = await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Reply with exactly: CONNECTED', model }),
      })
      const data = await res.json()
      if (data.success) {
        setMode('chat')
        setMessages([{ role: 'claude', text: `👋 Agent Pro connected — ${modelLabel} is live. Ask me anything.`, id: genMessageId() }])
        onLoginSuccess?.()
      } else {
        setLoginErr(data.error ?? 'Could not reach Claude CLI. Is it authenticated?')
      }
    } catch {
      setLoginErr('Network error — make sure the Next.js server is running.')
    } finally { setSigning(false) }
  }

  /* ── Chat streaming ── */
  const sendMessage = async () => {
    const prompt = input.trim()
    if (!prompt || asking) return
    setInput('')
    setClaudeErr('')
    setMessages(prev => [...prev, { role: 'user', text: prompt, id: genMessageId() }])
    setAsking(true)
    const claudeId = genMessageId()
    setMessages(prev => [...prev, { role: 'claude', text: '', id: claudeId }])

    try {
      const res = await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, stream: true, model }),
      })
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}))
        setClaudeErr(err.error ?? 'Request failed.')
        setMessages(prev => prev.filter(m => m.id !== claudeId))
        return
      }
      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let   buffer  = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n')
        buffer = parts.pop() ?? ''
        for (const part of parts) {
          const line = part.trim()
          if (!line.startsWith('data: ')) continue
          try {
            const evt = JSON.parse(line.slice(6))
            if (evt.text) setMessages(prev => prev.map(m => m.id === claudeId ? { ...m, text: m.text + evt.text } : m))
            if (evt.error) setClaudeErr(evt.error)
          } catch { /* partial */ }
        }
      }
    } catch {
      setClaudeErr('Connection lost.')
      setMessages(prev => prev.filter(m => m.id !== claudeId))
    } finally { setAsking(false) }
  }

  const canDrag = !isMini && !maximized

  return (
    // Outer plain div owns enter/exit visibility via CSS transition (not framer-motion's
    // animate prop — see note in src/app/page.tsx). The inner motion.div below keeps
    // framer-motion only for drag, which doesn't conflict with this outer positioning.
    <div
      className="absolute right-10 top-1/2"
      style={{
        zIndex: 20,
        transform: 'translateY(-50%)',
        maxHeight: 'calc(100vh - 32px)',
        opacity: visible ? 1 : 0,
        transition: 'opacity 1s cubic-bezier(0.16,1,0.3,1) 0.3s',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
    <motion.div
      drag={canDrag}
      dragControls={dragControls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0.05}
      whileDrag={{ cursor: 'grabbing' }}
      onDragStart={() => { draggingRef.current = true }}
      onDragEnd={() => { requestAnimationFrame(() => { draggingRef.current = false }) }}
      onClick={(e) => {
        if (draggingRef.current) return
        e.stopPropagation()
        onFocus?.()
      }}
    >
      <AnimatePresence mode="wait">

        {/* ── MINIMIZED PILL (chat mode + globe shrunk) ── */}
        {isMini ? (
          <motion.div
            key="mini"
            initial={{ opacity: 0, x: 16, scale: 0.88 }}
            animate={{ opacity: 1, x: 0,  scale: 1 }}
            exit={{ opacity: 0,   x: 16, scale: 0.88 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center gap-3 px-3 py-5 rounded-2xl cursor-pointer select-none"
            style={PANEL_STYLE}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <motion.div
              className="w-2 h-2 rounded-full"
              style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
              animate={{ opacity: [1, 0.35, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <p
              className="text-[9px] tracking-[0.3em] font-semibold"
              style={{ color: `${accent}b3`, writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              CLAUDE
            </p>
            <svg className="w-3.5 h-3.5" style={{ color: `${accent}66` }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
            </svg>
          </motion.div>

        /* ── CHECKING CONNECTION (brief, avoids a login-screen flash if already connected) ── */
        ) : checkingConnection ? (
          <motion.div
            key="checking"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.3 }}
            className="w-80 rounded-2xl p-8 flex flex-col items-center gap-3"
            style={PANEL_STYLE}
          >
            <motion.span className="w-5 h-5 border-2 rounded-full"
              style={{ borderColor: `${accent}33`, borderTopColor: accent }}
              animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
            <p className="text-xs font-light" style={{ color: textSecondary }}>Checking Claude connection…</p>
          </motion.div>

        /* ── LOGIN MODE ── */
        ) : mode === 'login' ? (
          <motion.div
            key="login"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.4 }}
            className="w-80 rounded-2xl p-8 relative overflow-hidden"
            style={PANEL_STYLE}
          >
            {/* accent line */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-px"
              style={{ background: `linear-gradient(90deg,transparent,${accent}99,transparent)` }} />

            {/* header — also serves as drag handle */}
            <div
              className="mb-6 select-none"
              style={{ cursor: canDrag ? 'grab' : 'default' }}
              onPointerDown={canDrag ? (e) => { e.stopPropagation(); dragControls.start(e) } : undefined}
            >
              <p className="text-[10px] tracking-[.3em] mb-1 font-light" style={{ color: `${accent}99` }}>AGENT PRO</p>
              <h2 className="text-xl font-light tracking-wide" style={{ color: textPrimary, textShadow: `0 0 20px ${accent}4d` }}>
                Welcome Back
              </h2>
              <p className="text-xs mt-1 font-light" style={{ color: textSecondary }}>Sign in to launch Claude</p>
            </div>

            {/* SSO banner */}
            <div className="mb-5 flex items-center gap-2.5 px-3 py-2.5 rounded-xl" onPointerDown={e => e.stopPropagation()}
              style={{ background: accentDim, border: `1px solid ${accentBorder}` }}>
              <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: accent, boxShadow: `0 0 6px ${accent}` }} />
              <p className="text-[10px] font-light leading-relaxed" style={{ color: `${accent}cc` }}>
                Organisation SSO detected — no password required
              </p>
            </div>

            {/* Model picker */}
            <div className="mb-5" onPointerDown={e => e.stopPropagation()}>
              <label className="text-[10px] tracking-[.2em] font-light block mb-1.5" style={{ color: textSecondary }}>MODEL</label>
              <div className="relative">
                <button type="button"
                  onClick={e => { e.stopPropagation(); setShowModelMenu(v => !v) }}
                  className="w-full px-4 py-2.5 rounded-xl text-xs outline-none font-light text-left flex items-center justify-between"
                  style={{ background: inputBg, border: `1px solid ${accent}40`, color: textPrimary }}
                >
                  <span>{modelLabel}</span>
                  <svg className="w-3 h-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                <AnimatePresence>
                  {showModelMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 right-0 mt-1 rounded-xl overflow-hidden z-50"
                      style={{ background: isLight ? 'rgba(255,255,255,0.97)' : 'rgba(4,14,38,0.97)', border: `1px solid ${accentBorder}`, backdropFilter: 'blur(20px)' }}
                    >
                      {MODELS.map(m => (
                        <button key={m.id} type="button"
                          onClick={e => { e.stopPropagation(); setModel(m.id); setShowModelMenu(false) }}
                          className="w-full text-left px-4 py-2.5 text-xs transition-colors"
                          style={{ color: model === m.id ? accent : textSecondary, background: model === m.id ? accentDim : 'transparent' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = accentDim }}
                          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = model === m.id ? accentDim : 'transparent' }}
                        >
                          {m.label}{m.id === 'claude-sonnet-4-5' && <span className="ml-1.5 text-[9px] opacity-40">default</span>}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5 mb-5" onPointerDown={e => e.stopPropagation()}>
              <label className="text-[10px] tracking-[.2em] font-light" style={{ color: textSecondary }}>
                WORK EMAIL <span className="opacity-40">(optional)</span>
              </label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="you@accenture.com"
                className="w-full px-4 py-2.5 rounded-xl text-sm placeholder-slate-500/50 outline-none font-light transition-all"
                style={{ background: inputBg, border: `1px solid ${inputBorder}`, color: textPrimary }}
                onFocus={e => { e.currentTarget.style.borderColor = `${accent}66` }}
                onBlur={e  => { e.currentTarget.style.borderColor = inputBorder }} />
            </div>

            {loginErr && (
              <p className="text-[11px] text-red-400/80 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4 font-light leading-relaxed">
                {loginErr}
              </p>
            )}

            {/* Microsoft SSO */}
            <motion.button onClick={handleSignIn} disabled={signing} onPointerDown={e => e.stopPropagation()}
              className="w-full py-3.5 rounded-xl text-sm font-semibold tracking-widest flex items-center justify-center gap-3 mb-3"
              style={{
                background: signing ? accentDim : `linear-gradient(135deg,${accent}38,${accent}24)`,
                border: `1px solid ${accent}66`,
                color: accent,
                boxShadow: signing ? 'none' : `0 0 24px ${accent}26`,
                opacity: signing ? 0.7 : 1,
              }}
              whileHover={{ boxShadow: `0 0 36px ${accent}47` }}
              whileTap={{ scale: 0.98 }}>
              {signing ? (
                <>
                  <motion.span className="w-4 h-4 border-2 rounded-full"
                    style={{ borderColor: `${accent}4d`, borderTopColor: accent }}
                    animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
                  CONNECTING…
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                    <rect x="2"    y="2"    width="9.5" height="9.5" fill="#f25022"/>
                    <rect x="12.5" y="2"    width="9.5" height="9.5" fill="#7fba00"/>
                    <rect x="2"    y="12.5" width="9.5" height="9.5" fill="#00a4ef"/>
                    <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#ffb900"/>
                  </svg>
                  CONTINUE WITH MICROSOFT SSO
                </>
              )}
            </motion.button>

            {/* Google SSO */}
            <motion.button onClick={handleSignIn} disabled={signing} onPointerDown={e => e.stopPropagation()}
              className="w-full py-3 rounded-xl text-xs font-light tracking-wider flex items-center justify-center gap-3"
              style={{ background: inputBg, border: `1px solid ${inputBorder}`, color: textSecondary, opacity: signing ? 0.5 : 1 }}
              whileHover={{ borderColor: `${accent}40` }}
              whileTap={{ scale: 0.98 }}>
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </motion.button>

            <p className="text-center text-[9px] mt-5 tracking-wider" style={{ color: textSecondary, opacity: 0.5 }}>
              USES YOUR EXISTING CLAUDE CLI SESSION · NO API KEY
            </p>
          </motion.div>

        ) : (
          /* ── CHAT MODE (full) ── */
          <motion.div
            key="chat"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.4 }}
            className="rounded-2xl overflow-hidden flex flex-col"
            style={{
              ...PANEL_STYLE,
              width: maximized ? 'min(860px, 82vw)' : 384,
              height: maximized ? 'min(680px, 78vh)' : 'min(480px, calc(100vh - 80px))',
              transition: 'width 0.35s cubic-bezier(0.16,1,0.3,1), height 0.35s cubic-bezier(0.16,1,0.3,1)',
            }}
          >
            {/* header — also serves as drag handle */}
            <div
              className="flex items-center justify-between px-4 py-3 gap-2 select-none"
              style={{ borderBottom: `1px solid ${divider}`, cursor: canDrag ? 'grab' : 'default' }}
              onPointerDown={canDrag ? (e) => { e.stopPropagation(); dragControls.start(e) } : undefined}
            >
              <div className="flex items-center gap-2 shrink-0">
                <motion.div className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
                  animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 2, repeat: Infinity }} />
                <span className="text-[10px] font-medium tracking-wider" style={{ color: `${textPrimary}cc` }}>CLAUDE</span>
              </div>

              {/* Model dropdown */}
              <div className="relative flex-1 max-w-[140px]" onPointerDown={e => e.stopPropagation()}>
                <button type="button"
                  onClick={e => { e.stopPropagation(); setShowModelMenu(v => !v) }}
                  className="w-full px-2.5 py-1 rounded-lg text-[10px] flex items-center justify-between gap-1"
                  style={{ background: accentDim, border: `1px solid ${accent}33`, color: accent }}
                >
                  <span className="truncate">{modelLabel}</span>
                  <svg className="w-2.5 h-2.5 shrink-0 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                <AnimatePresence>
                  {showModelMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full right-0 mt-1 w-36 rounded-xl overflow-hidden z-50"
                      style={{ background: isLight ? 'rgba(255,255,255,0.97)' : 'rgba(4,14,38,0.97)', border: `1px solid ${accentBorder}`, backdropFilter: 'blur(20px)' }}
                    >
                      {MODELS.map(m => (
                        <button key={m.id} type="button"
                          onClick={e => { e.stopPropagation(); setModel(m.id); setShowModelMenu(false) }}
                          className="w-full text-left px-3.5 py-2 text-[11px] transition-colors"
                          style={{ color: model === m.id ? accent : textSecondary, background: model === m.id ? accentDim : 'transparent' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = accentDim }}
                          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = model === m.id ? accentDim : 'transparent' }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Maximise / Restore */}
              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setMaximized(v => !v) }}
                className="shrink-0 flex items-center justify-center w-5 h-5 rounded transition-colors"
                style={{ color: textSecondary, cursor: 'pointer' }}
                title={maximized ? 'Restore' : 'Maximise'}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = accent }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = textSecondary }}
              >
                {maximized ? (
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5M15 15l5.25 5.25M9 15H4.5M9 15v4.5M9 15l-5.25 5.25" />
                  </svg>
                ) : (
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                  </svg>
                )}
              </button>

              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={() => { setMode('login'); setShowModelMenu(false); setMaximized(false) }}
                className="text-[10px] tracking-wider transition-colors shrink-0"
                style={{ color: textSecondary, cursor: 'pointer' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = accent }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = textSecondary }}>
                ✕
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {messages.map(m => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[85%] text-xs leading-relaxed rounded-xl px-3.5 py-2.5 font-light"
                    style={m.role === 'user'
                      ? { background: userMsgBg,  border: `1px solid ${userMsgBorder}`, color: userMsgColor }
                      : { background: botMsgBg,   border: `1px solid ${botMsgBorder}`,  color: botMsgColor }
                    }>
                    {m.role === 'claude' && (
                      <p className="text-[9px] tracking-widest mb-1 font-normal" style={{ color: `${accent}99` }}>CLAUDE</p>
                    )}
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                </div>
              ))}

              {asking && messages.at(-1)?.text === '' && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl"
                    style={{ background: botMsgBg, border: `1px solid ${botMsgBorder}` }}>
                    {[0, 0.2, 0.4].map(d => (
                      <motion.div key={d} className="w-1.5 h-1.5 rounded-full"
                        style={{ background: accent }}
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 1.2, repeat: Infinity, delay: d }} />
                    ))}
                  </div>
                </div>
              )}

              {claudeErr && (
                <p className="text-[11px] text-red-400/80 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 font-light">
                  {claudeErr}
                </p>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="px-4 py-3" style={{ borderTop: `1px solid ${divider}` }}>
              <div className="flex gap-2">
                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder="Ask Claude anything…"
                  disabled={asking}
                  className="flex-1 px-3.5 py-2 rounded-xl text-xs placeholder-slate-500/50 outline-none font-light transition-all"
                  style={{ background: inputBg, border: `1px solid ${inputBorder}`, color: textPrimary }}
                  onFocus={e => { e.currentTarget.style.borderColor = `${accent}59` }}
                  onBlur={e  => { e.currentTarget.style.borderColor = inputBorder }}
                />
                <motion.button onClick={sendMessage} disabled={asking || !input.trim()}
                  className="px-3.5 py-2 rounded-xl flex items-center justify-center"
                  style={{ background: accentDim, border: `1px solid ${accent}4d`, color: accent, opacity: asking || !input.trim() ? 0.4 : 1 }}
                  whileTap={{ scale: 0.95 }}>
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                  </svg>
                </motion.button>
              </div>
              <p className="text-[9px] mt-1.5 text-center tracking-wider" style={{ color: textSecondary, opacity: 0.5 }}>
                ENTER · {modelLabel} · {email || 'local session'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
    </div>
  )
}
