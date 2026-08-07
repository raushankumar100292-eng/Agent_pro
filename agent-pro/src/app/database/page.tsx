'use client'
import { useEffect, useState } from 'react'
import DashboardShell from '@/components/dashboard/DashboardShell'
import TableList from '@/components/database/TableList'
import TableViewer from '@/components/database/TableViewer'
import { useDatabaseTables, type TableData } from '@/hooks/useDatabaseTables'

export default function DatabasePage() {
  const { tables, loading, loadTable } = useDatabaseTables()
  const [selected, setSelected] = useState<string | null>(null)
  const [tableData, setTableData] = useState<TableData | null>(null)
  const [tableLoading, setTableLoading] = useState(false)

  useEffect(() => {
    if (!selected && tables.length > 0) setSelected(tables[0].name)
  }, [tables, selected])

  useEffect(() => {
    if (!selected) return
    setTableLoading(true)
    loadTable(selected).then((data) => {
      setTableData(data)
      setTableLoading(false)
    })
  }, [selected, loadTable])

  return (
    <DashboardShell>
      <div className="mb-8">
        <h1 className="text-xl font-light text-white/90 tracking-wide">Database</h1>
        <p className="text-xs text-slate-500/70 mt-1">Local SQLite tables — read-only, Phase 1</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500/60">Loading tables…</p>
      ) : (
        <div className="grid grid-cols-[220px_1fr] gap-6 items-start">
          <TableList tables={tables} selected={selected} onSelect={setSelected} />
          <TableViewer table={tableData} loading={tableLoading} />
        </div>
      )}
    </DashboardShell>
  )
}
