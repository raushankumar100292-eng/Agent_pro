'use client'
import { useState } from 'react'
import type { AgentCredentials } from '@/types/agent'

interface Props {
  credentials: AgentCredentials | null
  onDone: () => void
}

const READONLY_STYLE: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
}
const LABEL_CLASS = 'text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5'

export default function AgentRegisteredModal({ credentials, onDone }: Props) {
  const [copied, setCopied] = useState(false)

  if (!credentials) return null

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(credentials.secretKey)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: 'rgba(5,15,35,0.95)', border: '1px solid rgba(52,211,153,0.28)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}
      >
        <div className="flex items-center gap-2.5 mb-5">
          <span className="flex items-center justify-center w-7 h-7 rounded-full"
            style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.35)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <h3 className="text-sm font-medium tracking-wide text-white/90">Agent Registered Successfully</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>AGENT ID</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white/85 font-mono break-all" style={READONLY_STYLE}>
              {credentials.agentId}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>SECRET KEY</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono break-all"
              style={{ ...READONLY_STYLE, color: '#5BC0FF', background: 'rgba(91,192,255,0.06)', border: '1px solid rgba(91,192,255,0.2)' }}>
              {credentials.secretKey}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl px-3.5 py-3"
          style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.25)' }}>
          <p className="text-[11px] leading-relaxed text-amber-300/90">
            <span className="font-semibold">Save this Secret Key.</span> It is required for local Claude Code
            communication. This key will not be shown again.
          </p>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={copySecret}
            className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide"
            style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF' }}
          >
            {copied ? 'Copied ✓' : 'Copy Secret'}
          </button>
          <button
            type="button"
            onClick={onDone}
            className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-300/80"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
