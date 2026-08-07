'use client'
import { useState } from 'react'
import type { RegisterAgentInput } from '@/types/agent'

interface Props {
  open: boolean
  onClose: () => void
  onSubmit: (input: RegisterAgentInput) => Promise<boolean>
}

export default function RegisterAgentModal({ open, onClose, onSubmit }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [capabilitiesText, setCapabilitiesText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Agent name is required'); return }
    setSubmitting(true)
    setError('')

    const capabilities = capabilitiesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)

    const ok = await onSubmit({ name: name.trim(), description: description.trim(), connector: 'claude-code', capabilities })
    setSubmitting(false)

    if (ok) {
      setName(''); setDescription(''); setCapabilitiesText('')
      onClose()
    } else {
      setError('Failed to register agent')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: 'rgba(5,15,35,0.92)', border: '1px solid rgba(91,192,255,0.2)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>
        <h3 className="text-sm font-medium tracking-wide text-white/90 mb-5">Register Agent</h3>

        <div className="space-y-4">
          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">NAME</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. TriageBot"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }} />
          </div>

          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">DESCRIPTION</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
              placeholder="What does this agent do?"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none resize-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }} />
          </div>

          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">CAPABILITIES (comma-separated)</label>
            <input value={capabilitiesText} onChange={(e) => setCapabilitiesText(e.target.value)} placeholder="triage, summarize, classify"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }} />
          </div>

          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">CONNECTOR</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-400/80"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              Claude Code (only connector available)
            </div>
          </div>
        </div>

        {error && <p className="text-[11px] text-red-400/80 mt-4">{error}</p>}

        <div className="flex gap-3 mt-6">
          <button type="button" onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-400/80"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            Cancel
          </button>
          <button type="submit" disabled={submitting}
            className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide"
            style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF', opacity: submitting ? 0.6 : 1 }}>
            {submitting ? 'Registering…' : 'Register'}
          </button>
        </div>
      </form>
    </div>
  )
}
