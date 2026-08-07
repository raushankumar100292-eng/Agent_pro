import { NextResponse } from 'next/server'
import { SessionStore } from '@/services/master/SessionStore'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'

/**
 * POST /api/master/disconnect — ends a session.
 *
 * The session id may arrive in the body ({ sessionId }) or the X-Session-Id
 * header. It's optional: disconnect is always reported as successful so the
 * client can reset its state cleanly even if the session was already gone.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { sessionId?: string }
  const sessionId = body.sessionId?.trim() || req.headers.get('x-session-id') || undefined
  if (sessionId) SessionStore.remove(sessionId)
  return withCors(req, NextResponse.json({ disconnected: true }))
}
