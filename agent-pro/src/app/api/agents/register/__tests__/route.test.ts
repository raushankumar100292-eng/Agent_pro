import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { POST } from '../route'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

function registerRequest(body: unknown) {
  return new Request('http://localhost/api/agents/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('POST /api/agents/register', () => {
  beforeEach(resetDb)

  it('registers an agent and returns generated credentials', async () => {
    const res = await POST(registerRequest({
      agentName: 'WizardBot',
      description: 'Made via the wizard',
      connector: 'claude-code',
      agentType: 'planner',
    }))
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.agentId).toMatch(/^agt_[A-Z0-9]{12}$/)
    expect(data.secretKey).toMatch(/^apr_sk_[A-Za-z0-9]{32}$/)
  })

  it('persists the agent with the chosen type and idle status', async () => {
    const res = await POST(registerRequest({ agentName: 'PersistBot', connector: 'claude-code', agentType: 'research' }))
    const { agentId } = await res.json()
    const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId) as {
      agent_type: string; status: string; secret_key: string; last_active: string | null
    }
    expect(row.agent_type).toBe('research')
    expect(row.status).toBe('idle')
    expect(row.secret_key).toMatch(/^apr_sk_/)
    expect(row.last_active).toBeNull()
  })

  it('defaults an unknown agentType to worker', async () => {
    const res = await POST(registerRequest({ agentName: 'FallbackBot', connector: 'claude-code', agentType: 'bogus' }))
    const { agentId } = await res.json()
    const row = db.prepare('SELECT agent_type FROM agents WHERE id = ?').get(agentId) as { agent_type: string }
    expect(row.agent_type).toBe('worker')
  })

  it('rejects a missing agent name with 400', async () => {
    const res = await POST(registerRequest({ connector: 'claude-code' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.success).toBe(false)
    expect(data.error).toContain('name')
  })

  it('rejects a missing connector with 400', async () => {
    const res = await POST(registerRequest({ agentName: 'NoConnectorBot' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toContain('Connector')
  })
})
