import { describe, it, expect, vi, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'

const executeMock = vi.fn()

vi.mock('@/services/claude/ClaudeConnectorService', () => ({
  ClaudeConnectorService: {
    id: 'con_001',
    connect: vi.fn(),
    disconnect: vi.fn(),
    execute: executeMock,
    health: vi.fn(async () => ({ status: 'connected', cliInstalled: true, sessionValid: true, latencyMs: 1, checkedAt: new Date().toISOString() })),
    configuration: vi.fn(() => ({ id: 'con_001', provider: 'Claude Code', model: 'claude-sonnet-4-5', cliVersion: '1.0', workspaceAccess: true })),
  },
}))

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

describe('POST /api/tasks/execute', () => {
  beforeEach(() => {
    resetDb()
    executeMock.mockReset()
  })

  it('executes the prompt for a valid agent and returns the result', async () => {
    const { POST } = await import('../route')
    const agent = AgentRegistryService.register({ name: 'ExecRouteBot' })
    executeMock.mockResolvedValue({ success: true, response: 'done', durationMs: 5, tokens: 1 })

    const req = new Request('http://localhost/api/tasks/execute', {
      method: 'POST',
      body: JSON.stringify({ agentId: agent.id, prompt: 'test' }),
    })
    const res = await POST(req)
    const data = await res.json()

    expect(data.result.success).toBe(true)
    expect(data.result.response).toBe('done')
  })

  it('returns 400 when agentId is missing', async () => {
    const { POST } = await import('../route')
    const req = new Request('http://localhost/api/tasks/execute', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'test' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it('returns 400 when prompt is missing or blank', async () => {
    const { POST } = await import('../route')
    const req = new Request('http://localhost/api/tasks/execute', {
      method: 'POST',
      body: JSON.stringify({ agentId: 'someAgent', prompt: '   ' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })
})
