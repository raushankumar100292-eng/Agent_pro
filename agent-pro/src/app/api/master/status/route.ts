import { NextResponse } from 'next/server'
import { SessionStore } from '@/services/master/SessionStore'
import { getClaudeHealth } from '@/services/master/claudeHealth'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'

/**
 * GET /api/master/status — live health of an open connection.
 *
 * Auth: X-Session-Id header. Returns BOTH statuses independently:
 *   - session: is the Studio ↔ Agent Pro connection still valid?
 *   - claude:  is Agent Pro ↔ Claude Code CLI available right now?
 * The two are distinct on purpose — a valid session can coexist with a downed CLI.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function GET(req: Request) {
  const sessionId = req.headers.get('x-session-id') || undefined
  if (!sessionId) {
    return withCors(req, NextResponse.json({ connected: false, error: 'Missing session id' }, { status: 401 }))
  }
  const session = SessionStore.get(sessionId)
  if (!session) {
    return withCors(req, NextResponse.json({ connected: false, error: 'Invalid or expired session' }, { status: 401 }))
  }

  SessionStore.touch(sessionId)
  const claude = await getClaudeHealth()

  return withCors(
    req,
    NextResponse.json({
      connected: true,
      agentId: session.agentId,
      connectedAt: session.connectedAt,
      claude, // { available, status, detail?, checkedAt }
    }),
  )
}
