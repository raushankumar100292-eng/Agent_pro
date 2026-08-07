'use client'
import { useState } from 'react'
import type { AgentType } from '@/types/agent'
import type { RegisterAgentDraft } from '@/hooks/useAgents'
import {
  AGENT_TYPE_OPTIONS,
  CONNECTOR_OPTIONS,
  DEFAULT_AGENT_TYPE,
  DEFAULT_CONNECTOR,
} from './registryOptions'

interface Props {
  open: boolean
  onClose: () => void
  /** Returns true once the agent is registered (parent surfaces credentials). */
  onSubmit: (draft: RegisterAgentDraft) => Promise<boolean>
}

const FIELD_STYLE: React.CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.08)',
}
const READONLY_STYLE: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.06)',
}
const LABEL_CLASS = 'text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5'

export default function RegisterAgentWizard({ open, onClose, onSubmit }: Props) {
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [connector, setConnector] = useState<string>(DEFAULT_CONNECTOR)
  const [agentType, setAgentType] = useState<AgentType>(DEFAULT_AGENT_TYPE)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const reset = () => {
    setStep(1)
    setName('')
    setDescription('')
    setConnector(DEFAULT_CONNECTOR)
    setAgentType(DEFAULT_AGENT_TYPE)
    setSubmitting(false)
    setError('')
  }

  const close = () => {
    reset()
    onClose()
  }

  const goNext = () => {
    if (!name.trim()) { setError('Agent Name is required'); return }
    if (!connector) { setError('Connector is required'); return }
    setError('')
    setStep(2)
  }

  const handleRegister = async () => {
    setSubmitting(true)
    setError('')
    const ok = await onSubmit({
      agentName: name.trim(),
      description: description.trim(),
      connector,
      agentType,
    })
    setSubmitting(false)
    if (ok) reset()
    else setError('Failed to register agent')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: 'rgba(5,15,35,0.92)', border: '1px solid rgba(91,192,255,0.2)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}
      >
        {/* Header + step indicator */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-medium tracking-wide text-white/90">
            {step === 1 ? 'Basic Information' : 'Identity'}
          </h3>
          <div className="flex items-center gap-1.5">
            {[1, 2].map((s) => (
              <span
                key={s}
                className="w-6 h-1 rounded-full transition-colors"
                style={{ background: s <= step ? '#5BC0FF' : 'rgba(255,255,255,0.12)' }}
              />
            ))}
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLASS}>AGENT NAME *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                placeholder="e.g. TriageBot"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none"
                style={FIELD_STYLE}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>DESCRIPTION</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="What does this agent do?"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none resize-none"
                style={FIELD_STYLE}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>CONNECTOR *</label>
              <select
                value={connector}
                onChange={(e) => setConnector(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none appearance-none"
                style={FIELD_STYLE}
              >
                {CONNECTOR_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value} style={{ background: '#0A1730' }}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLASS}>AGENT ID</label>
              <div className="w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-400/70 flex items-center justify-between" style={READONLY_STYLE}>
                <span>Auto-generated</span>
                <span className="text-[9px] tracking-widest text-slate-500/60">ON REGISTRATION</span>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>SECRET KEY</label>
              <div className="w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-400/70 flex items-center justify-between" style={READONLY_STYLE}>
                <span>Auto-generated</span>
                <span className="text-[9px] tracking-widest text-slate-500/60">ON REGISTRATION</span>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>AGENT TYPE</label>
              <select
                value={agentType}
                onChange={(e) => setAgentType(e.target.value as AgentType)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none appearance-none"
                style={FIELD_STYLE}
              >
                {AGENT_TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value} style={{ background: '#0A1730' }}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {error && <p className="text-[11px] text-red-400/80 mt-4">{error}</p>}

        <div className="flex gap-3 mt-6">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={close}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-400/80"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={goNext}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide"
                style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF' }}
              >
                Next
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => { setError(''); setStep(1) }}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-400/80"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', opacity: submitting ? 0.6 : 1 }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleRegister}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide"
                style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF', opacity: submitting ? 0.6 : 1 }}
              >
                {submitting ? 'Registering…' : 'Register Agent'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
