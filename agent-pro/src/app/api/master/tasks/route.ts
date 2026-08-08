import { NextResponse } from 'next/server'
import { SessionStore } from '@/services/master/SessionStore'
import { TaskService } from '@/services/master/TaskService'
import { TaskContextService } from '@/services/master/TaskContextService'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'

/**
 * GET /api/master/tasks — list the connected agent's conversations.
 * GET /api/master/tasks?taskId=tsk_… — full transcript for one conversation.
 *
 * Auth: X-Session-Id header. Scoped to the session's agent.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function GET(req: Request) {
  const sessionId = req.headers.get('x-session-id') || undefined
  if (!sessionId) {
    return withCors(req, NextResponse.json({ error: 'Missing session id' }, { status: 401 }))
  }
  const session = SessionStore.get(sessionId)
  if (!session) {
    return withCors(req, NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 }))
  }
  SessionStore.touch(sessionId)

  const taskId = new URL(req.url).searchParams.get('taskId')?.trim()
  if (taskId) {
    const task = TaskService.get(taskId)
    if (!task || task.agentId !== session.agentId) {
      return withCors(req, NextResponse.json({ error: 'Task not found' }, { status: 404 }))
    }
    return withCors(req, NextResponse.json({ task, messages: TaskContextService.getMessages(taskId) }))
  }

  return withCors(req, NextResponse.json({ tasks: TaskService.list(session.agentId) }))
}
