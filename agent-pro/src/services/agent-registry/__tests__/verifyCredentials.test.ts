import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../../db'
import { AgentRegistryService } from '../AgentRegistryService'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

describe('AgentRegistryService.verifyCredentials', () => {
  beforeEach(resetDb)

  it('returns the agent for a correct id + secret', () => {
    const { agent, secretKey } = AgentRegistryService.registerWithCredentials({ name: 'AuthBot' })
    const verified = AgentRegistryService.verifyCredentials(agent.id, secretKey)
    expect(verified?.id).toBe(agent.id)
  })

  it('rejects a wrong secret', () => {
    const { agent } = AgentRegistryService.registerWithCredentials({ name: 'WrongSecretBot' })
    expect(AgentRegistryService.verifyCredentials(agent.id, 'apr_sk_not_the_real_key_000000000')).toBeNull()
  })

  it('rejects an unknown agent id', () => {
    AgentRegistryService.registerWithCredentials({ name: 'SomeBot' })
    expect(AgentRegistryService.verifyCredentials('agt_DOESNOTEXIST', 'apr_sk_whatever')).toBeNull()
  })

  it('never leaks the secret on the returned agent', () => {
    const { agent, secretKey } = AgentRegistryService.registerWithCredentials({ name: 'NoLeakAuthBot' })
    const verified = AgentRegistryService.verifyCredentials(agent.id, secretKey) as unknown as Record<string, unknown>
    expect(verified.secretKey).toBeUndefined()
    expect(verified.secret_key).toBeUndefined()
  })
})
