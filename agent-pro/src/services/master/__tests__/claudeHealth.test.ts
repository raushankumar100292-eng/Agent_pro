import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../claude/ClaudeConnectorService', () => ({
  ClaudeConnectorService: { health: vi.fn() },
}))

import { ClaudeConnectorService } from '../../claude/ClaudeConnectorService'
import { getClaudeHealth } from '../claudeHealth'

const healthMock = ClaudeConnectorService.health as unknown as ReturnType<typeof vi.fn>

describe('getClaudeHealth', () => {
  beforeEach(() => healthMock.mockReset())

  it('maps a connected CLI to available:true', async () => {
    healthMock.mockResolvedValue({ status: 'connected', checkedAt: '2026-01-01T00:00:00Z' })
    const h = await getClaudeHealth()
    expect(h.available).toBe(true)
    expect(h.status).toBe('connected')
  })

  it('maps a downed CLI to available:false with the detail', async () => {
    healthMock.mockResolvedValue({ status: 'error', checkedAt: '2026-01-01T00:00:00Z', error: 'Claude CLI not found on PATH' })
    const h = await getClaudeHealth()
    expect(h.available).toBe(false)
    expect(h.status).toBe('error')
    expect(h.detail).toBe('Claude CLI not found on PATH')
  })
})
