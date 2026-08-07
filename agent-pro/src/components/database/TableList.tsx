'use client'
import type { TableInfo } from '@/hooks/useDatabaseTables'

interface Props {
  tables: TableInfo[]
  selected: string | null
  onSelect: (name: string) => void
}

export default function TableList({ tables, selected, onSelect }: Props) {
  return (
    <div className="rounded-2xl p-3 space-y-1" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <p className="text-[10px] tracking-[0.2em] text-slate-500/60 px-2 py-1.5">TABLES</p>
      {tables.map((t) => {
        const active = t.name === selected
        return (
          <button key={t.name} onClick={() => onSelect(t.name)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors"
            style={{
              background: active ? 'rgba(91,192,255,0.1)' : 'transparent',
              border: active ? '1px solid rgba(91,192,255,0.25)' : '1px solid transparent',
            }}>
            <span className="text-xs font-medium" style={{ color: active ? '#5BC0FF' : 'rgba(226,232,240,0.85)' }}>
              {t.name}
            </span>
            <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded"
              style={{ color: 'rgba(148,163,184,0.7)', background: 'rgba(255,255,255,0.04)' }}>
              {t.rowCount}
            </span>
          </button>
        )
      })}
      {tables.length === 0 && (
        <p className="text-xs text-slate-500/60 px-2 py-3">No tables found.</p>
      )}
    </div>
  )
}
