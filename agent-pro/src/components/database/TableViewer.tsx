'use client'
import type { TableData } from '@/hooks/useDatabaseTables'

interface Props {
  table: TableData | null
  loading: boolean
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export default function TableViewer({ table, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <p className="text-sm text-slate-400/70">Loading table…</p>
      </div>
    )
  }

  if (!table) {
    return (
      <div className="rounded-2xl p-10 text-center" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <p className="text-sm text-slate-400/70">Select a table to view its rows.</p>
      </div>
    )
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div>
          <h3 className="text-sm font-medium text-white/90">{table.name}</h3>
          <p className="text-[10px] text-slate-500/60 mt-0.5">
            {table.totalRows} row{table.totalRows === 1 ? '' : 's'}
            {table.limited && ` · showing first ${table.rows.length}`}
          </p>
        </div>
      </div>

      {table.rows.length === 0 ? (
        <p className="text-xs text-slate-500/60 px-5 py-8 text-center">This table is empty.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] tracking-[0.1em] text-slate-500/70" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {table.columns.map((c) => (
                  <th key={c.name} className="px-4 py-2.5 font-medium whitespace-nowrap">
                    {c.name}
                    {c.primaryKey && <span className="ml-1 text-[#5BC0FF]/70">PK</span>}
                    <span className="ml-1.5 text-slate-600 font-normal normal-case">{c.type}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  {table.columns.map((c) => (
                    <td key={c.name} className="px-4 py-2.5 text-xs text-slate-300/80 whitespace-nowrap max-w-xs truncate">
                      {formatCell(row[c.name])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
