'use client'
import { useCallback, useEffect, useState } from 'react'
import type { Agent, AgentCredentials, RegisterAgentInput } from '@/types/agent'

/** Payload posted to POST /api/agents/register by the registration wizard. */
export interface RegisterAgentDraft {
  agentName: string
  description: string
  connector: string
  agentType: string
}

interface UseAgents {
  agents: Agent[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  register: (input: RegisterAgentInput) => Promise<Agent | null>
  registerAgent: (draft: RegisterAgentDraft) => Promise<AgentCredentials | null>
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

  const registerAgent = useCallback(
    async (draft: RegisterAgentDraft): Promise<AgentCredentials | null> => {
      try {
        const res = await fetch('/api/agents/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.success) {
          setError(data.error ?? 'Failed to register agent')
          return null
        }
        // Reload from the server so the new row appears with server-authoritative fields.
        await refresh()
        return { agentId: data.agentId, secretKey: data.secretKey }
      } catch {
        setError('Failed to register agent')
        return null
      }
    },
    [refresh],
  )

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

  return { agents, loading, error, refresh, register, registerAgent, remove }
}
