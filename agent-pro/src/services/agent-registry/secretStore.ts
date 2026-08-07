/**
 * secretStore.ts — the ONE place that decides how an agent secret is persisted.
 *
 * MVP stores the raw key: Agent Pro talks to a local Claude Code CLI and must
 * be able to present the key for local handshakes, so a reversible form is
 * required for now.
 *
 * To harden later (hashed at rest), change ONLY this file:
 *   - `forStorage` returns a one-way hash (e.g. scrypt/argon2), and
 *   - add `verify(candidate, stored)` for handshake checks.
 * No route, service, or component needs to change, because every write goes
 * through `forStorage` and the raw key is only ever returned to the client
 * once, at registration time.
 */
import { timingSafeEqual } from 'node:crypto'

export const SecretStore = {
  /** Transform a freshly generated secret into its stored representation. */
  forStorage(rawSecret: string): string {
    // TODO(auth-phase): return hashSecret(rawSecret)
    return rawSecret
  },

  /**
   * Check a candidate secret against the stored representation, in constant
   * time (guards against timing attacks). Today `stored` is the raw key; when
   * `forStorage` moves to hashing, hash the candidate here before comparing —
   * no caller changes required.
   */
  verify(candidate: string, stored: string | null | undefined): boolean {
    if (!stored) return false
    const a = Buffer.from(candidate)
    const b = Buffer.from(stored)
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  },
}
