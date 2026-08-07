'use client'
import { useCallback, useEffect, useState } from 'react'

export interface TableColumn { name: string; type: string; notNull: boolean; primaryKey: boolean }
export interface TableInfo { name: string; rowCount: number }
export interface TableData { name: string; columns: TableColumn[]; rows: Record<string, unknown>[]; totalRows: number; limited: boolean }

interface UseDatabaseTables {
  tables: TableInfo[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  loadTable: (name: string) => Promise<TableData | null>
}

export function useDatabaseTables(): UseDatabaseTables {
  const [tables, setTables] = useState<TableInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/database/tables')
      const data = await res.json()
      setTables(data.tables ?? [])
    } catch {
      setError('Failed to load tables')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTable = useCallback(async (name: string): Promise<TableData | null> => {
    try {
      const res = await fetch(`/api/database/tables/${encodeURIComponent(name)}`)
      if (!res.ok) return null
      const data = await res.json()
      return data.table as TableData
    } catch {
      return null
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { tables, loading, error, refresh, loadTable }
}
