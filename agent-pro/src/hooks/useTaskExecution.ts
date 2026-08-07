'use client'
import { useCallback, useState } from 'react'
import type { TaskExecutionResult } from '@/types/task'

interface UseTaskExecution {
  running: boolean
  result: TaskExecutionResult | null
  error: string | null
  execute: (agentId: string, prompt: string) => Promise<TaskExecutionResult | null>
  reset: () => void
}

export function useTaskExecution(): UseTaskExecution {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<TaskExecutionResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const execute = useCallback(async (agentId: string, prompt: string) => {
    setRunning(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/tasks/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, prompt }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Execution failed')
        return null
      }
      setResult(data.result)
      return data.result as TaskExecutionResult
    } catch {
      setError('Execution failed — request could not be sent')
      return null
    } finally {
      setRunning(false)
    }
  }, [])

  const reset = useCallback(() => { setResult(null); setError(null) }, [])

  return { running, result, error, execute, reset }
}
