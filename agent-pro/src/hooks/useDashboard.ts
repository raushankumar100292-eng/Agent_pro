'use client'
import { useCallback, useEffect, useState } from 'react'
import type { ConnectorSummary } from '@/types/connector'
import type { ActivityEntry } from '@/types/task'

interface AgentCounts { total: number; idle: number; busy: number; error: number; disabled: number }

interface DashboardData {
  agentCounts: AgentCounts
  connectors: ConnectorSummary[]
  recentActivity: ActivityEntry[]
}

interface UseDashboard {
  data: DashboardData | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

const EMPTY: DashboardData = {
  agentCounts: { total: 0, idle: 0, busy: 0, error: 0, disabled: 0 },
  connectors: [],
  recentActivity: [],
}

export function useDashboard(): UseDashboard {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/dashboard')
      const json = await res.json()
      setData({ ...EMPTY, ...json })
    } catch {
      setError('Failed to load dashboard')
      setData(EMPTY)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { data, loading, error, refresh }
}
