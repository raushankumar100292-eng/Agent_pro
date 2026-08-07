import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { AgentRegistryService } from '@/services/agent-registry/AgentRegistryService'
import { SessionStore } from '@/services/master/SessionStore'
import { POST } from '../route'

function reset() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
  SessionStore.clear()
}

function execReq(headers: Record<string, string>, body: unknown) {
  return new Request('http://localhost/api/master/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', ...headers },
    body: JSON.stringify(body),
  })
}

// These exercise the session gate + validation only — never the Claude CLI
// (missing session / invalid session / blank prompt all short-circuit first).
describe('POST /api/master/execute — session gate', () => {
  beforeEach(reset)

  it('returns 401 with no session id', async () => {
    const res = await POST(execReq({}, { prompt: 'hi' }))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toContain('session')
  })

  it('returns 401 for an unknown session id', async () => {
    const res = await POST(execReq({ 'X-Session-Id': 'ses_doesnotexist000000000' }, { prompt: 'hi' }))
    expect(res.status).toBe(401)
  })

  it('returns 400 when the session is valid but the prompt is blank', async () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'ExecSessBot' })
    const session = SessionStore.create(agent.id)
    const res = await POST(execReq({ 'X-Session-Id': session.sessionId }, { prompt: '   ' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('prompt')
  })

  it('accepts the session id from the body as a fallback', async () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'ExecBodyBot' })
    const session = SessionStore.create(agent.id)
    // blank prompt still short-circuits before the CLI, proving the session resolved
    const res = await POST(execReq({}, { sessionId: session.sessionId, prompt: '' }))
    expect(res.status).toBe(400)
  })
})
