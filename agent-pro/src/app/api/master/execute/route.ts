import { NextResponse } from 'next/server'
import { SessionStore } from '@/services/master/SessionStore'
import { TaskExecutionService } from '@/services/claude/TaskExecutionService'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * POST /api/master/execute — run a prompt over an open session.
 *
 * Session id: X-Session-Id header (preferred) or body.sessionId.
 * Body: { prompt }. Resolves the session → its agent → the agent's connector
 * (Claude Code CLI) and returns the response.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { sessionId?: string; prompt?: string }
  const sessionId = req.headers.get('x-session-id') || body.sessionId?.trim() || undefined

  if (!sessionId) {
    return withCors(req, NextResponse.json({ success: false, error: 'Missing session id' }, { status: 401 }))
  }
  const session = SessionStore.get(sessionId)
  if (!session) {
    return withCors(req, NextResponse.json({ success: false, error: 'Invalid or expired session' }, { status: 401 }))
  }

  const prompt = body.prompt?.trim()
  if (!prompt) {
    return withCors(req, NextResponse.json({ success: false, error: 'prompt is required' }, { status: 400 }))
  }

  SessionStore.touch(sessionId) // heartbeat
  const result = await TaskExecutionService.executeTestPrompt({ agentId: session.agentId, prompt })

  return withCors(
    req,
    NextResponse.json({
      success: result.success,
      response: result.response,
      error: result.error,
      agentName: result.agentName,
      durationMs: result.durationMs,
      tokens: result.tokens,
    }),
  )
}
