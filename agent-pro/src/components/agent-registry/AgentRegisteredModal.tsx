'use client'
import { useState } from 'react'
import { downloadAgentPackage, type AgentPackageInfo } from '@/lib/agentPackage'

interface Props {
  /** Full package info (id + secret + non-secret metadata). Null hides the modal. */
  pkg: AgentPackageInfo | null
  onDone: () => void
}

const READONLY_STYLE: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
}
const LABEL_CLASS = 'text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5'
const DIVIDER = 'my-5 h-px w-full' as const

export default function AgentRegisteredModal({ pkg, onDone }: Props) {
  const [copied, setCopied] = useState<'id' | 'secret' | null>(null)
  const [downloading, setDownloading] = useState(false)

  if (!pkg) return null

  const copy = async (value: string, which: 'id' | 'secret') => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(which)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(null)
    }
  }

  const handleDownload = async () => {
    setDownloading(true)
    try {
      await downloadAgentPackage({
        ...pkg,
        agentProUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4 py-8 overflow-auto"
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
          <div className="flex items-center justify-between">
            <span className={LABEL_CLASS + ' mb-0'}>AGENT</span>
            <span className="text-sm font-medium text-white/90">{pkg.agentName}</span>
          </div>

          <div>
            <label className={LABEL_CLASS}>AGENT ID</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white/85 font-mono break-all" style={READONLY_STYLE}>
              {pkg.agentId}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>SECRET KEY</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono break-all"
              style={{ ...READONLY_STYLE, color: '#5BC0FF', background: 'rgba(91,192,255,0.06)', border: '1px solid rgba(91,192,255,0.2)' }}>
              {pkg.secretKey}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl px-3.5 py-3"
          style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.25)' }}>
          <p className="text-[11px] leading-relaxed text-amber-300/90">
            <span className="font-semibold">Save this Secret Key.</span> It is required to connect this agent to
            Agent Pro. This key will not be shown again.
          </p>
        </div>

        <div className={DIVIDER} style={{ background: 'rgba(255,255,255,0.08)' }} />

        {/* ── Connection ── */}
        <p className="text-[10px] tracking-[0.2em] uppercase text-slate-400/70 mb-3">Connection</p>

        {/* Manual setup */}
        <div className="mb-4">
          <p className="text-xs font-medium text-white/85">Manual Setup</p>
          <p className="text-[11px] text-slate-500/70 mt-0.5 mb-2.5">Use the Agent ID + Secret Key manually.</p>
          <div className="flex gap-2.5">
            <button type="button" onClick={() => copy(pkg.agentId, 'id')}
              className="flex-1 py-2 rounded-lg text-[11px] font-medium tracking-wide text-slate-300/85"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
              {copied === 'id' ? 'Copied ✓' : 'Copy Agent ID'}
            </button>
            <button type="button" onClick={() => copy(pkg.secretKey, 'secret')}
              className="flex-1 py-2 rounded-lg text-[11px] font-medium tracking-wide"
              style={{ background: 'rgba(91,192,255,0.12)', border: '1px solid rgba(91,192,255,0.3)', color: '#5BC0FF' }}>
              {copied === 'secret' ? 'Copied ✓' : 'Copy Secret'}
            </button>
          </div>
        </div>

        <div className={DIVIDER} style={{ background: 'rgba(255,255,255,0.06)' }} />

        {/* Agent Pro package */}
        <div className="mb-1">
          <p className="text-xs font-medium text-white/85">Agent Pro Package</p>
          <p className="text-[11px] text-slate-500/70 mt-0.5 mb-2.5">
            Download a ready-to-run client (config + <span className="font-mono">.env</span>) pre-filled for this agent.
          </p>
          <button type="button" onClick={handleDownload} disabled={downloading}
            className="w-full py-2.5 rounded-lg text-xs font-medium tracking-wide flex items-center justify-center gap-2"
            style={{ background: 'rgba(52,211,153,0.14)', border: '1px solid rgba(52,211,153,0.35)', color: '#34D399', opacity: downloading ? 0.6 : 1 }}>
            {downloading ? (
              <>
                <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
                Building package…
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
                Download Agent Package
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onDone}
          className="w-full mt-5 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-300/80"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
        >
          Done
        </button>
      </div>
    </div>
  )
}
