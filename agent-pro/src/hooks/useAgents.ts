'use client'
import { useCallback, useEffect, useState } from 'react'
import type { Agent, RegisterAgentInput } from '@/types/agent'

interface UseAgents {
  agents: Agent[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  register: (input: RegisterAgentInput) => Promise<Agent | null>
  remove: (id: string) => Promise<boolean>
}

export function useAgents(): UseAgents {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/agents')
      const data = await res.json()
      setAgents(data.agents ?? [])
    } catch {
      setError('Failed to load agents')
    } finally {
      setLoading(false)
    }
  }, [])

  const register = useCallback(async (input: RegisterAgentInput): Promise<Agent | null> => {
    try {
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? 'Failed to register agent')
        return null
      }
      const data = await res.json()
      setAgents((prev) => [data.agent, ...prev])
      return data.agent as Agent
    } catch {
      setError('Failed to register agent')
      return null
    }
  }, [])

  const remove = useCallback(async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/agents/${id}`, { method: 'DELETE' })
      if (!res.ok) return false
      setAgents((prev) => prev.filter((a) => a.id !== id))
      return true
    } catch {
      return false
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { agents, loading, error, refresh, register, remove }
}
