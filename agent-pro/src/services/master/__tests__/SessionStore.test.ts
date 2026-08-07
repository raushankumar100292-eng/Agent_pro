import { describe, it, expect, beforeEach } from 'vitest'
import { SessionStore } from '../SessionStore'

describe('SessionStore', () => {
  beforeEach(() => SessionStore.clear())

  it('creates a session with an opaque id and timestamps', () => {
    const s = SessionStore.create('agt_ABC')
    expect(s.sessionId).toMatch(/^ses_[A-Za-z0-9]{24}$/)
    expect(s.agentId).toBe('agt_ABC')
    expect(new Date(s.connectedAt).getTime()).toBeGreaterThan(0)
    expect(s.lastSeenAt).toBe(s.connectedAt)
  })

  it('retrieves and lists sessions', () => {
    const a = SessionStore.create('agt_A')
    SessionStore.create('agt_B')
    expect(SessionStore.get(a.sessionId)?.agentId).toBe('agt_A')
    expect(SessionStore.list()).toHaveLength(2)
  })

  it('removes a session', () => {
    const s = SessionStore.create('agt_X')
    expect(SessionStore.remove(s.sessionId)).toBe(true)
    expect(SessionStore.get(s.sessionId)).toBeNull()
    expect(SessionStore.remove('ses_missing')).toBe(false)
  })

  it('issues distinct session ids', () => {
    const a = SessionStore.create('agt_A')
    const b = SessionStore.create('agt_A')
    expect(a.sessionId).not.toBe(b.sessionId)
  })
})
