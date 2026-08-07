import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/services/db'
import { GET, POST } from '../route'
import { GET as GET_ONE, PATCH, DELETE } from '../[id]/route'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('/api/agents', () => {
  beforeEach(resetDb)

  describe('GET', () => {
    it('returns an empty list when no agents are registered', async () => {
      const res = await GET()
      const data = await res.json()
      expect(data.agents).toEqual([])
    })

    it('returns registered agents', async () => {
      await POST(jsonRequest({ name: 'ListedBot' }))
      const res = await GET()
      const data = await res.json()
      expect(data.agents).toHaveLength(1)
      expect(data.agents[0].name).toBe('ListedBot')
    })
  })

  describe('POST', () => {
    it('registers an agent and returns 201', async () => {
      const res = await POST(jsonRequest({ name: 'NewBot', description: 'desc', capabilities: ['x'] }))
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data.agent.name).toBe('NewBot')
      expect(data.agent.id).toMatch(/^agt_[A-Z0-9]{12}$/)
    })

    it('rejects a missing name with 400', async () => {
      const res = await POST(jsonRequest({ description: 'no name here' }))
      expect(res.status).toBe(400)
      const data = await res.json()
      expect(data.error).toContain('name')
    })

    it('rejects a blank name with 400', async () => {
      const res = await POST(jsonRequest({ name: '   ' }))
      expect(res.status).toBe(400)
    })
  })
})

describe('/api/agents/[id]', () => {
  beforeEach(resetDb)

  async function registerAgent(name = 'DetailBot') {
    const res = await POST(jsonRequest({ name }))
    const data = await res.json()
    return data.agent.id as string
  }

  describe('GET', () => {
    it('returns the agent when found', async () => {
      const id = await registerAgent()
      const res = await GET_ONE(new Request('http://localhost'), { params: Promise.resolve({ id }) })
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.agent.id).toBe(id)
    })

    it('returns 404 for an unknown agent', async () => {
      const res = await GET_ONE(new Request('http://localhost'), { params: Promise.resolve({ id: 'ghost' }) })
      expect(res.status).toBe(404)
    })
  })

  describe('PATCH', () => {
    it('updates status when given a valid value', async () => {
      const id = await registerAgent()
      const res = await PATCH(
        new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ status: 'busy' }) }),
        { params: Promise.resolve({ id }) }
      )
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.agent.status).toBe('busy')
    })

    it('rejects an invalid status with 400', async () => {
      const id = await registerAgent()
      const res = await PATCH(
        new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ status: 'sleeping' }) }),
        { params: Promise.resolve({ id }) }
      )
      expect(res.status).toBe(400)
    })

    it('returns 404 for an unknown agent', async () => {
      const res = await PATCH(
        new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ status: 'busy' }) }),
        { params: Promise.resolve({ id: 'ghost' }) }
      )
      expect(res.status).toBe(404)
    })
  })

  describe('DELETE', () => {
    it('removes an existing agent', async () => {
      const id = await registerAgent()
      const res = await DELETE(new Request('http://localhost', { method: 'DELETE' }), { params: Promise.resolve({ id }) })
      expect(res.status).toBe(200)

      const check = await GET_ONE(new Request('http://localhost'), { params: Promise.resolve({ id }) })
      expect(check.status).toBe(404)
    })

    it('returns 404 when the agent does not exist', async () => {
      const res = await DELETE(new Request('http://localhost', { method: 'DELETE' }), { params: Promise.resolve({ id: 'ghost' }) })
      expect(res.status).toBe(404)
    })
  })
})
