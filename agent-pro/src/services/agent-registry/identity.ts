/**
 * identity.ts — secure generation of agent identifiers and secret keys.
 *
 * Both use a CSPRNG (node:crypto `randomInt`, which is unbiased) rather than
 * Math.random. Generation lives here — not in components or routes — so the
 * formats have a single source of truth and can evolve independently of callers.
 */
import { randomInt } from 'node:crypto'

/** Unambiguous uppercase + digits (no 0/O/1/I) — safe for humans to copy. */
const AGENT_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** Full base62 — maximises entropy for the machine-only secret. */
const SECRET_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export const AGENT_ID_PREFIX = 'agt_'
export const SECRET_KEY_PREFIX = 'apr_sk_'
export const SESSION_ID_PREFIX = 'ses_'
const AGENT_ID_LENGTH = 12
const SECRET_KEY_LENGTH = 32
const SESSION_ID_LENGTH = 24

function randomString(alphabet: string, length: number): string {
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)]
  return out
}

/** e.g. "agt_B7Q2M9XK4P1L" */
export function generateAgentId(): string {
  return AGENT_ID_PREFIX + randomString(AGENT_ID_ALPHABET, AGENT_ID_LENGTH)
}

/** e.g. "apr_sk_d8Fj39Ks..." (32 random chars) */
export function generateSecretKey(): string {
  return SECRET_KEY_PREFIX + randomString(SECRET_ALPHABET, SECRET_KEY_LENGTH)
}

/** Opaque session token issued on connect, e.g. "ses_9fK2...". */
export function generateSessionId(): string {
  return SESSION_ID_PREFIX + randomString(SECRET_ALPHABET, SESSION_ID_LENGTH)
}

export const TASK_ID_PREFIX = 'tsk_'
const TASK_ID_LENGTH = 12

/** Conversation/task id, e.g. "tsk_B7Q2M9XK4P1L". */
export function generateTaskId(): string {
  return TASK_ID_PREFIX + randomString(AGENT_ID_ALPHABET, TASK_ID_LENGTH)
}
