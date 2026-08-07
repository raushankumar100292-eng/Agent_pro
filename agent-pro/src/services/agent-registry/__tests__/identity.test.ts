import { describe, it, expect } from 'vitest'
import { generateAgentId, generateSecretKey } from '../identity'

describe('identity', () => {
  describe('generateAgentId', () => {
    it('matches the agt_<12 unambiguous chars> format', () => {
      expect(generateAgentId()).toMatch(/^agt_[A-HJ-NP-Z2-9]{12}$/)
    })

    it('is collision-free across a large sample', () => {
      const ids = new Set(Array.from({ length: 5000 }, () => generateAgentId()))
      expect(ids.size).toBe(5000)
    })
  })

  describe('generateSecretKey', () => {
    it('matches the apr_sk_<32 base62 chars> format', () => {
      expect(generateSecretKey()).toMatch(/^apr_sk_[A-Za-z0-9]{32}$/)
    })

    it('is unique across a large sample', () => {
      const keys = new Set(Array.from({ length: 5000 }, () => generateSecretKey()))
      expect(keys.size).toBe(5000)
    })
  })
})
