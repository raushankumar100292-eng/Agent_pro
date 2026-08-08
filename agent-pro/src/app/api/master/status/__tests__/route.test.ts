import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { SessionStore } from '@/services/master/SessionStore'
import { GET, OPTIONS } from '../route'

function reset() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
  SessionStore.clear()
}

// Only the session gate is exercised here (the valid-session path probes the
// real Claude CLI, which we don't spawn in unit tests).
describe('GET /api/master/status — session gate', () => {
  beforeEach(reset)

  it('returns 401 with no session id', async () => {
    const res = await GET(new Request('http://localhost/api/master/status'))
    expect(res.status).toBe(401)
  })

  it('returns 401 for an unknown session id', async () => {
    const res = await GET(new Request('http://localhost/api/master/status', { headers: { 'X-Session-Id': 'ses_nope000000000000000000' } }))
    expect(res.status).toBe(401)
  })

  it('answers the CORS preflight allowing GET', async () => {
    const res = await OPTIONS(new Request('http://localhost/api/master/status', {
      method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' },
    }))
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('GET')
  })
})
