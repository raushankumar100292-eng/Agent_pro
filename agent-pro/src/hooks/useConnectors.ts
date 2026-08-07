'use client'
import { useCallback, useEffect, useState } from 'react'
import type { ConnectorSummary } from '@/types/connector'

interface UseConnectors {
  connectors: ConnectorSummary[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  checkHealth: (id: string) => Promise<void>
}

export function useConnectors(): UseConnectors {
  const [connectors, setConnectors] = useState<ConnectorSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/connectors')
      const data = await res.json()
      setConnectors(data.connectors ?? [])
    } catch {
      setError('Failed to load connectors')
    } finally {
      setLoading(false)
    }
  }, [])

  const checkHealth = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/connectors/${id}/health`)
      const data = await res.json()
      if (data.health) {
        setConnectors((prev) => prev.map((c) => (c.id === id ? { ...c, health: data.health, status: data.health.status } : c)))
      }
    } catch {
      // leave stale state on transient failure
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { connectors, loading, error, refresh, checkHealth }
}
