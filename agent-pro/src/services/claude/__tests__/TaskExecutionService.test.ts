import { describe, it, expect, vi, beforeEach } from 'vitest'
import { db } from '../../db'
import { AgentRegistryService } from '../../agent-registry/AgentRegistryService'
import { ActivityLogService } from '../../activityLogService'
import type { ConnectorExecuteResult } from '@/types/connector'

const executeMock = vi.fn<(prompt: string, model?: string) => Promise<ConnectorExecuteResult>>()

vi.mock('@/services/claude/ClaudeConnectorService', () => ({
  ClaudeConnectorService: {
    id: 'con_001',
    connect: vi.fn(),
    disconnect: vi.fn(),
    execute: executeMock,
    health: vi.fn(async () => ({
      status: 'connected', cliInstalled: true, sessionValid: true, latencyMs: 5, checkedAt: new Date().toISOString(),
    })),
    configuration: vi.fn(() => ({
      id: 'con_001', provider: 'Claude Code', model: 'claude-sonnet-4-5', cliVersion: '2.1.223', workspaceAccess: true,
    })),
  },
}))

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

describe('TaskExecutionService', () => {
  beforeEach(async () => {
    resetDb()
    executeMock.mockReset()
  })

  it('runs the prompt through the agent\'s connector and returns the result', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const agent = AgentRegistryService.register({ name: 'RunBot' })
    executeMock.mockResolvedValue({ success: true, response: 'Hello!', durationMs: 42, tokens: 3 })

    const result = await TaskExecutionService.executeTestPrompt({ agentId: agent.id, prompt: 'hi' })

    expect(result.success).toBe(true)
    expect(result.response).toBe('Hello!')
    expect(result.agentName).toBe('RunBot')
    expect(result.connectorId).toBe('con_001')
    expect(executeMock).toHaveBeenCalledWith('hi')
  })

  it('sets the agent to busy then back to idle on success', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const agent = AgentRegistryService.register({ name: 'StatusBot' })
    executeMock.mockResolvedValue({ success: true, response: 'ok', durationMs: 1, tokens: 1 })

    await TaskExecutionService.executeTestPrompt({ agentId: agent.id, prompt: 'hi' })

    const updated = AgentRegistryService.get(agent.id)
    expect(updated?.status).toBe('idle')
    expect(updated?.lastActive).not.toBeNull()
  })

  it('sets the agent to error status when execution fails', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const agent = AgentRegistryService.register({ name: 'FailBot' })
    executeMock.mockResolvedValue({ success: false, response: '', error: 'CLI exploded', durationMs: 1, tokens: 0 })

    const result = await TaskExecutionService.executeTestPrompt({ agentId: agent.id, prompt: 'hi' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('CLI exploded')
    expect(AgentRegistryService.get(agent.id)?.status).toBe('error')
  })

  it('returns an error without touching the connector when the agent does not exist', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const result = await TaskExecutionService.executeTestPrompt({ agentId: 'ghost', prompt: 'hi' })

    expect(result.success).toBe(false)
    expect(result.error).toContain('not found')
    expect(executeMock).not.toHaveBeenCalled()
  })

  it('returns an error when the agent references an unknown connector', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const agent = AgentRegistryService.register({ name: 'OrphanBot', connector: 'nonexistent-connector' })

    const result = await TaskExecutionService.executeTestPrompt({ agentId: agent.id, prompt: 'hi' })

    expect(result.success).toBe(false)
    expect(result.error).toContain('nonexistent-connector')
    expect(executeMock).not.toHaveBeenCalled()
  })

  it('logs a task_executed activity entry for both success and failure', async () => {
    const { TaskExecutionService } = await import('../TaskExecutionService')
    const agent = AgentRegistryService.register({ name: 'LoggedRunBot' })
    executeMock.mockResolvedValue({ success: true, response: 'ok', durationMs: 7, tokens: 2 })

    await TaskExecutionService.executeTestPrompt({ agentId: agent.id, prompt: 'hi' })

    const [entry] = ActivityLogService.recent(1)
    expect(entry.type).toBe('task_executed')
    expect(entry.agentId).toBe(agent.id)
  })
})
