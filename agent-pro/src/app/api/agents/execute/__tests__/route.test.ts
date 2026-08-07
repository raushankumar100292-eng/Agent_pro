import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { POST } from '../route'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

// These tests exercise the auth gate + validation only — they never reach the
// Claude CLI (an unauthenticated request is rejected first, and an authenticated
// request with a blank prompt is rejected before execution).

describe('POST /api/agents/execute — auth gate', () => {
  beforeEach(resetDb)

  it('returns 401 when no credentials are provided', async () => {
    const res = await POST(new Request('http://localhost/api/agents/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'hello' }),
    }))
    expect(res.status).toBe(401)
    expect((await res.json()).success).toBe(false)
  })

  it('returns 401 for a valid id but wrong secret', async () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'ExecBot' })
    const res = await POST(new Request('http://localhost/api/agents/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Id': agent.id,
        Authorization: 'Bearer apr_sk_wrong0000000000000000000000',
      },
      body: JSON.stringify({ prompt: 'hello' }),
    }))
    expect(res.status).toBe(401)
  })

  it('returns 400 when authenticated but prompt is missing (no CLI spawn)', async () => {
    const { agent, secretKey } = AgentRegistryService.registerWithCredentials({ name: 'ExecBot2' })
    const res = await POST(new Request('http://localhost/api/agents/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Id': agent.id,
        Authorization: `Bearer ${secretKey}`,
      },
      body: JSON.stringify({ prompt: '   ' }),
    }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('prompt')
  })
})
