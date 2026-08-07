import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { SessionStore } from '@/services/master/SessionStore'
import { POST as CONNECT, OPTIONS as CONNECT_OPTIONS } from '../connect/route'
import { POST as DISCONNECT } from '../disconnect/route'

function reset() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
  SessionStore.clear()
}

function req(url: string, body: unknown, origin = 'http://localhost:5173') {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  })
}

describe('POST /api/master/connect', () => {
  beforeEach(reset)

  it('connects with the secret key alone and returns a session', async () => {
    const { secretKey } = AgentRegistryService.registerWithCredentials({ name: 'StudioBot' })
    const res = await CONNECT(req('http://localhost/api/master/connect', { secretKey }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.connected).toBe(true)
    expect(data.sessionId).toMatch(/^ses_[A-Za-z0-9]{24}$/)
    expect(typeof data.connectedAt).toBe('string')
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    // session is actually registered
    expect(SessionStore.get(data.sessionId)?.agentId).toBeDefined()
  })

  it('ignores the reference-only masterAgentId (secret is authoritative)', async () => {
    const { agent, secretKey } = AgentRegistryService.registerWithCredentials({ name: 'RefBot' })
    const res = await CONNECT(req('http://localhost/api/master/connect', { masterAgentId: 'agt_WRONGREFERENCE', secretKey }))
    const data = await res.json()
    expect(data.connected).toBe(true)
    expect(SessionStore.get(data.sessionId)?.agentId).toBe(agent.id)
  })

  it('rejects an invalid secret with 401', async () => {
    const res = await CONNECT(req('http://localhost/api/master/connect', { secretKey: 'apr_sk_nope0000000000000000000000000' }))
    expect(res.status).toBe(401)
    expect((await res.json()).connected).toBe(false)
  })

  it('rejects a missing secret with 400', async () => {
    const res = await CONNECT(req('http://localhost/api/master/connect', {}))
    expect(res.status).toBe(400)
  })

  it('answers the CORS preflight', async () => {
    const res = await CONNECT_OPTIONS(new Request('http://localhost/api/master/connect', {
      method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' },
    }))
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
  })
})

describe('POST /api/master/disconnect', () => {
  beforeEach(reset)

  it('removes the session given in the body and reports success', async () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'DiscBot' })
    const session = SessionStore.create(agent.id)
    const res = await DISCONNECT(req('http://localhost/api/master/disconnect', { sessionId: session.sessionId }))
    expect(res.status).toBe(200)
    expect((await res.json()).disconnected).toBe(true)
    expect(SessionStore.get(session.sessionId)).toBeNull()
  })

  it('reports success even without a session id (idempotent client reset)', async () => {
    const res = await DISCONNECT(req('http://localhost/api/master/disconnect', {}))
    expect(res.status).toBe(200)
    expect((await res.json()).disconnected).toBe(true)
  })
})
