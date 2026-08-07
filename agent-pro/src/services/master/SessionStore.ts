/**
 * SessionStore — in-memory registry of live external connections to the Master
 * Agent. This is the seed of the multi-agent control plane: one entry per
 * connected client, keyed by an opaque session id.
 *
 * Intentionally lightweight (a Map, no DB table) for Phase 1. It's where
 * heartbeat (`lastSeenAt`), per-session rate limits, and dispatch will later
 * attach. Kept on `globalThis` so it survives Next.js dev hot-reloads (same
 * pattern as the DB singleton). Not durable across a full server restart —
 * acceptable for a local platform.
 */
import { generateSessionId } from '../agent-registry/identity'

export interface MasterSession {
  sessionId: string
  agentId: string
  connectedAt: string // ISO
  lastSeenAt: string // ISO
}

declare global {
  // eslint-disable-next-line no-var
  var __agentProSessions: Map<string, MasterSession> | undefined
}

const sessions: Map<string, MasterSession> = globalThis.__agentProSessions ?? new Map()
if (process.env.NODE_ENV !== 'production') globalThis.__agentProSessions = sessions

export const SessionStore = {
  /** Open a new session for an authenticated agent. */
  create(agentId: string): MasterSession {
    const now = new Date().toISOString()
    const session: MasterSession = { sessionId: generateSessionId(), agentId, connectedAt: now, lastSeenAt: now }
    sessions.set(session.sessionId, session)
    return session
  },

  get(sessionId: string): MasterSession | null {
    return sessions.get(sessionId) ?? null
  },

  /** Heartbeat hook — refresh liveness for a session (used by later phases). */
  touch(sessionId: string): void {
    const session = sessions.get(sessionId)
    if (session) session.lastSeenAt = new Date().toISOString()
  },

  remove(sessionId: string): boolean {
    return sessions.delete(sessionId)
  },

  list(): MasterSession[] {
    return [...sessions.values()]
  },

  /** Test/maintenance helper. */
  clear(): void {
    sessions.clear()
  },
}
