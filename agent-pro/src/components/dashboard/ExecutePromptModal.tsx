'use client'
import { useState } from 'react'
import { useTaskExecution } from '@/hooks/useTaskExecution'
import type { Agent } from '@/types/agent'

interface Props {
  open: boolean
  onClose: () => void
  agents: Agent[]
}

export default function ExecutePromptModal({ open, onClose, agents }: Props) {
  const [agentId, setAgentId] = useState('')
  const [prompt, setPrompt] = useState('')
  const { running, result, error, execute, reset } = useTaskExecution()

  if (!open) return null

  const handleClose = () => { reset(); setPrompt(''); onClose() }

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agentId || !prompt.trim()) return
    await execute(agentId, prompt.trim())
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={handleClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl p-6"
        style={{ background: 'rgba(5,15,35,0.92)', border: '1px solid rgba(91,192,255,0.2)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>
        <h3 className="text-sm font-medium tracking-wide text-white/90 mb-5">Execute Test Prompt</h3>

        <form onSubmit={handleRun} className="space-y-4">
          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">AGENT</label>
            <select value={agentId} onChange={(e) => setAgentId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <option value="" disabled>Select an agent…</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}
            </select>
            {agents.length === 0 && (
              <p className="text-[10px] text-amber-400/70 mt-1.5">No agents registered yet — register one first.</p>
            )}
          </div>

          <div>
            <label className="text-[10px] tracking-[0.2em] text-slate-400/70 block mb-1.5">PROMPT</label>
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3}
              placeholder="Ask something to test the connector…"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white outline-none resize-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }} />
          </div>

          {result && (
            <div className="rounded-xl px-4 py-3 max-h-48 overflow-y-auto"
              style={{ background: result.success ? 'rgba(52,211,153,0.06)' : 'rgba(248,113,113,0.06)', border: `1px solid ${result.success ? 'rgba(52,211,153,0.2)' : 'rgba(248,113,113,0.2)'}` }}>
              <p className="text-[9px] tracking-widest mb-1.5" style={{ color: result.success ? '#34D399' : '#F87171' }}>
                {result.success ? `SUCCESS · ${result.durationMs}ms · ${result.tokens} tok` : 'FAILED'}
              </p>
              <p className="text-xs text-slate-200/85 whitespace-pre-wrap font-light">
                {result.success ? result.response : result.error}
              </p>
            </div>
          )}
          {error && <p className="text-[11px] text-red-400/80">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={handleClose}
              className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide text-slate-400/80"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              Close
            </button>
            <button type="submit" disabled={running || !agentId || !prompt.trim()}
              className="flex-1 py-2.5 rounded-xl text-xs font-medium tracking-wide"
              style={{ background: 'rgba(91,192,255,0.15)', border: '1px solid rgba(91,192,255,0.35)', color: '#5BC0FF', opacity: running || !agentId || !prompt.trim() ? 0.5 : 1 }}>
              {running ? 'Running…' : 'Execute'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
