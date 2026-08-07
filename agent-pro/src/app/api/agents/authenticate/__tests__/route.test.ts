import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { POST, OPTIONS } from '../route'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

function authRequest(body: unknown, origin = 'http://localhost:5173') {
  return new Request('http://localhost/api/agents/authenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  })
}

describe('POST /api/agents/authenticate', () => {
  beforeEach(resetDb)

  it('authenticates a valid agentId + secretKey and returns the profile (no secret)', async () => {
    const { agent, secretKey } = AgentRegistryService.registerWithCredentials({ name: 'ConnBot', agentType: 'worker' })
    const res = await POST(authRequest({ agentId: agent.id, secretKey }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.agent.id).toBe(agent.id)
    expect(data.agent.name).toBe('ConnBot')
    expect(data.agent.secretKey).toBeUndefined()
    // CORS header echoes the allow-listed origin
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
  })

  it('rejects an invalid secret with 401', async () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'BadBot' })
    const res = await POST(authRequest({ agentId: agent.id, secretKey: 'apr_sk_wrong0000000000000000000000' }))
    expect(res.status).toBe(401)
    expect((await res.json()).success).toBe(false)
  })

  it('rejects missing credentials with 400', async () => {
    const res = await POST(authRequest({ agentId: 'agt_ABC' }))
    expect(res.status).toBe(400)
  })

  it('answers the CORS preflight with 204 and allow headers', async () => {
    const res = await OPTIONS(new Request('http://localhost/api/agents/authenticate', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173' },
    }))
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    expect(res.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')
  })
})
