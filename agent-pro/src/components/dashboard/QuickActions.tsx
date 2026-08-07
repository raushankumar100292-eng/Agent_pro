'use client'
import Link from 'next/link'

interface Props {
  onRegisterAgent: () => void
  onExecutePrompt: () => void
}

const ICONS = {
  register: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
    </svg>
  ),
  connector: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
    </svg>
  ),
  execute: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 010 1.972l-11.54 6.347a1.125 1.125 0 01-1.667-.986V5.653z" />
    </svg>
  ),
  logs: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
}

export default function QuickActions({ onRegisterAgent, onExecutePrompt }: Props) {
  const btnStyle = {
    background: 'rgba(91,192,255,0.06)',
    border: '1px solid rgba(91,192,255,0.18)',
    color: '#5BC0FF',
  }

  return (
    <section className="rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <h2 className="text-sm font-medium tracking-wide text-white/85 mb-4">Quick Actions</h2>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={onRegisterAgent} className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium tracking-wide transition-colors hover:bg-[#5BC0FF]/10" style={btnStyle}>
          {ICONS.register} Register Agent
        </button>
        <Link href="/connectors" className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium tracking-wide transition-colors hover:bg-[#5BC0FF]/10" style={btnStyle}>
          {ICONS.connector} Open Connector
        </Link>
        <button onClick={onExecutePrompt} className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium tracking-wide transition-colors hover:bg-[#5BC0FF]/10" style={btnStyle}>
          {ICONS.execute} Execute Test Prompt
        </button>
        <Link href="/agents" className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium tracking-wide transition-colors hover:bg-[#5BC0FF]/10" style={btnStyle}>
          {ICONS.logs} View Logs
        </Link>
      </div>
    </section>
  )
}
