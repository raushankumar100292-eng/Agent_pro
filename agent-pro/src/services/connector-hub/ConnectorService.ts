/**
 * ConnectorService — the Connector Hub's registry of available connectors.
 * Only Claude Code exists in Phase 1; new connectors register themselves
 * in the `CONNECTORS` map below without any other file needing to change.
 */
import { ClaudeConnectorService } from '../claude/ClaudeConnectorService'
import type { Connector, ConnectorSummary } from '@/types/connector'

const CONNECTORS: Record<string, Connector> = {
  [ClaudeConnectorService.id]: ClaudeConnectorService,
}

export const ConnectorService = {
  async list(): Promise<ConnectorSummary[]> {
    return Promise.all(Object.values(CONNECTORS).map(toSummary))
  },

  async get(id: string): Promise<ConnectorSummary | null> {
    const connector = CONNECTORS[id]
    return connector ? toSummary(connector) : null
  },

  resolve(id: string): Connector | null {
    return CONNECTORS[id] ?? null
  },

  /** Agents store a connector *name* (e.g. 'claude-code'), not the internal id — map it here. */
  resolveByName(name: string): Connector | null {
    if (name === 'claude-code') return ClaudeConnectorService
    return null
  },
}

async function toSummary(connector: Connector): Promise<ConnectorSummary> {
  const health = await connector.health()
  const config = connector.configuration()
  return {
    id: config.id,
    provider: config.provider,
    status: health.status,
    model: config.model,
    cliVersion: config.cliVersion,
    workspaceAccess: config.workspaceAccess,
    health,
  }
}
