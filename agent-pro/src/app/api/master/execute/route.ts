import { NextResponse } from 'next/server'
import { SessionStore } from '@/services/master/SessionStore'
import { TaskContextService } from '@/services/master/TaskContextService'
import { TaskService } from '@/services/master/TaskService'
import { TaskExecutionService } from '@/services/claude/TaskExecutionService'
import { generateTaskId } from '@/services/agent-registry/identity'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * POST /api/master/execute — run a prompt over an open session, WITH
 * conversation memory.
 *
 * Session id: X-Session-Id header (preferred) or body.sessionId.
 * Body: { prompt, taskId? }.
 *
 * The Master Agent owns the Task/Conversation Context: it loads the task's
 * prior turns, replays them into the CLI prompt (so the stateless CLI #N sees
 * the history), runs it, then saves the new user+assistant turns. A missing
 * taskId starts a new conversation; the taskId is returned so the client can
 * continue the thread on the next prompt.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { sessionId?: string; prompt?: string; taskId?: string }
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

  // ── Task/Conversation Context ──────────────────────────────────────────
  const taskId = body.taskId?.trim() || generateTaskId()
  // Register the task (first turn seeds the title from the prompt) so the id
  // always refers to a real, listable conversation; bumps updated_at otherwise.
  TaskService.ensureTask(taskId, session.agentId, prompt)
  const cliPrompt = TaskContextService.buildPrompt(taskId, prompt) // history + new turn

  const result = await TaskExecutionService.executeTestPrompt({ agentId: session.agentId, prompt: cliPrompt })

  // Persist the raw turns (not the rebuilt prompt) only on success, so context
  // stays clean and replayable.
  if (result.success) {
    TaskContextService.appendMessage(taskId, session.agentId, 'user', prompt)
    TaskContextService.appendMessage(taskId, session.agentId, 'assistant', result.response)
    TaskService.touch(taskId)
  }

  return withCors(
    req,
    NextResponse.json({
      success: result.success,
      response: result.response,
      error: result.error,
      agentName: result.agentName,
      durationMs: result.durationMs,
      tokens: result.tokens,
      taskId,
      turns: TaskContextService.count(taskId),
    }),
  )
}
