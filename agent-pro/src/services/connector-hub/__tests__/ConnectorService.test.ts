import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ConnectorHealth } from '@/types/connector'

const fakeHealth: ConnectorHealth = {
  status: 'connected',
  cliInstalled: true,
  sessionValid: true,
  latencyMs: 12,
  checkedAt: '2026-01-01T00:00:00.000Z',
}

vi.mock('@/services/claude/ClaudeConnectorService', () => ({
  ClaudeConnectorService: {
    id: 'con_001',
    connect: vi.fn(async () => fakeHealth),
    disconnect: vi.fn(async () => {}),
    execute: vi.fn(),
    health: vi.fn(async () => fakeHealth),
    configuration: vi.fn(() => ({
      id: 'con_001',
      provider: 'Claude Code',
      model: 'claude-sonnet-4-5',
      cliVersion: '2.1.223',
      workspaceAccess: true,
    })),
  },
}))

describe('ConnectorService', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists every registered connector as a summary', async () => {
    const { ConnectorService } = await import('../ConnectorService')
    const connectors = await ConnectorService.list()

    expect(connectors).toHaveLength(1)
    expect(connectors[0]).toMatchObject({
      id: 'con_001',
      provider: 'Claude Code',
      status: 'connected',
      model: 'claude-sonnet-4-5',
    })
  })

  it('gets a single connector summary by id', async () => {
    const { ConnectorService } = await import('../ConnectorService')
    const summary = await ConnectorService.get('con_001')
    expect(summary?.provider).toBe('Claude Code')
  })

  it('returns null for an unknown connector id', async () => {
    const { ConnectorService } = await import('../ConnectorService')
    expect(await ConnectorService.get('con_999')).toBeNull()
  })

  it('resolves the claude-code connector by name', async () => {
    const { ConnectorService } = await import('../ConnectorService')
    const connector = ConnectorService.resolveByName('claude-code')
    expect(connector?.id).toBe('con_001')
  })

  it('returns null for an unrecognized connector name', async () => {
    const { ConnectorService } = await import('../ConnectorService')
    expect(ConnectorService.resolveByName('openai')).toBeNull()
  })
})
