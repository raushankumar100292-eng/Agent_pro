import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../../db'
import { AgentRegistryService } from '../AgentRegistryService'
import { ActivityLogService } from '../../activityLogService'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

describe('AgentRegistryService', () => {
  beforeEach(resetDb)

  describe('register', () => {
    it('generates an ID in the agt_<12 chars> format', () => {
      const agent = AgentRegistryService.register({ name: 'TriageBot' })
      expect(agent.id).toMatch(/^agt_[A-Z0-9]{12}$/)
    })

    it('generates an ID independent of the agent name', () => {
      const agent = AgentRegistryService.register({ name: 'Triage Bot #1!' })
      expect(agent.id).toMatch(/^agt_[A-Z0-9]{12}$/)
      expect(agent.id).not.toContain('Triage')
    })

    it('defaults connector to claude-code, agentType to worker, status to idle', () => {
      const agent = AgentRegistryService.register({ name: 'DefaultsBot' })
      expect(agent.connector).toBe('claude-code')
      expect(agent.agentType).toBe('worker')
      expect(agent.status).toBe('idle')
      expect(agent.lastActive).toBeNull()
    })

    it('stores the provided agentType', () => {
      const agent = AgentRegistryService.register({ name: 'PlannerBot', agentType: 'planner' })
      expect(agent.agentType).toBe('planner')
    })

    it('stores description and capabilities as provided', () => {
      const agent = AgentRegistryService.register({
        name: 'CapableBot',
        description: 'Does things',
        capabilities: ['triage', 'summarize'],
      })
      expect(agent.description).toBe('Does things')
      expect(agent.capabilities).toEqual(['triage', 'summarize'])
    })

    it('persists the agent so it can be retrieved by ID', () => {
      const agent = AgentRegistryService.register({ name: 'PersistedBot' })
      expect(AgentRegistryService.get(agent.id)).toEqual(agent)
    })

    it('logs an agent_registered activity entry', () => {
      const agent = AgentRegistryService.register({ name: 'LoggedBot' })
      const [entry] = ActivityLogService.recent(1)
      expect(entry.type).toBe('agent_registered')
      expect(entry.agentId).toBe(agent.id)
      expect(entry.message).toContain('LoggedBot')
    })

    it('generates distinct IDs for two agents registered with the same name', () => {
      const a = AgentRegistryService.register({ name: 'DupeBot' })
      const b = AgentRegistryService.register({ name: 'DupeBot' })
      expect(a.id).not.toBe(b.id)
    })
  })

  describe('registerWithCredentials', () => {
    it('returns a secret key in the apr_sk_<32 chars> format', () => {
      const { secretKey } = AgentRegistryService.registerWithCredentials({ name: 'SecretBot' })
      expect(secretKey).toMatch(/^apr_sk_[A-Za-z0-9]{32}$/)
    })

    it('never exposes the secret key on the persisted Agent shape', () => {
      const { agent } = AgentRegistryService.registerWithCredentials({ name: 'NoLeakBot' })
      expect((agent as unknown as Record<string, unknown>).secretKey).toBeUndefined()
      const fetched = AgentRegistryService.get(agent.id) as unknown as Record<string, unknown>
      expect(fetched.secretKey).toBeUndefined()
    })

    it('generates distinct secret keys per registration', () => {
      const a = AgentRegistryService.registerWithCredentials({ name: 'KeyA' })
      const b = AgentRegistryService.registerWithCredentials({ name: 'KeyB' })
      expect(a.secretKey).not.toBe(b.secretKey)
    })
  })

  describe('list', () => {
    it('returns an empty array when no agents exist', () => {
      expect(AgentRegistryService.list()).toEqual([])
    })

    it('returns all registered agents, most recently created first', () => {
      AgentRegistryService.register({ name: 'First' })
      AgentRegistryService.register({ name: 'Second' })
      const agents = AgentRegistryService.list()
      expect(agents).toHaveLength(2)
      expect(agents[0].name).toBe('Second')
    })
  })

  describe('get', () => {
    it('returns null for an unknown ID', () => {
      expect(AgentRegistryService.get('does-not-exist')).toBeNull()
    })
  })

  describe('updateStatus', () => {
    it('updates and returns the agent with the new status', () => {
      const agent = AgentRegistryService.register({ name: 'StatusBot' })
      const updated = AgentRegistryService.updateStatus(agent.id, 'busy')
      expect(updated?.status).toBe('busy')
    })

    it('returns null when updating an unknown agent', () => {
      expect(AgentRegistryService.updateStatus('nope', 'busy')).toBeNull()
    })
  })

  describe('touchLastActive', () => {
    it('sets lastActive to a current ISO timestamp', () => {
      const agent = AgentRegistryService.register({ name: 'TouchBot' })
      AgentRegistryService.touchLastActive(agent.id)
      const updated = AgentRegistryService.get(agent.id)
      expect(updated?.lastActive).not.toBeNull()
      expect(new Date(updated!.lastActive!).getTime()).toBeGreaterThan(0)
    })
  })

  describe('remove', () => {
    it('deletes the agent and returns true', () => {
      const agent = AgentRegistryService.register({ name: 'RemoveBot' })
      expect(AgentRegistryService.remove(agent.id)).toBe(true)
      expect(AgentRegistryService.get(agent.id)).toBeNull()
    })

    it('returns false when the agent does not exist', () => {
      expect(AgentRegistryService.remove('nope')).toBe(false)
    })

    it('logs an agent_removed activity entry', () => {
      const agent = AgentRegistryService.register({ name: 'RemoveLogBot' })
      AgentRegistryService.remove(agent.id)
      const [entry] = ActivityLogService.recent(1)
      expect(entry.type).toBe('agent_removed')
    })
  })

  describe('count', () => {
    it('tallies agents by status', () => {
      const a = AgentRegistryService.register({ name: 'A' })
      const b = AgentRegistryService.register({ name: 'B' })
      AgentRegistryService.register({ name: 'C' })
      AgentRegistryService.updateStatus(a.id, 'busy')
      AgentRegistryService.updateStatus(b.id, 'error')

      const counts = AgentRegistryService.count()
      expect(counts).toEqual({ total: 3, idle: 1, busy: 1, error: 1, disabled: 0 })
    })
  })
})
