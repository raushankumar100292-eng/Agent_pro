import { NextResponse } from 'next/server'
import { TaskExecutionService } from '@/services/claude/TaskExecutionService'
import { requireAgentAuth } from '@/services/http/agentAuth'
import { preflight, withCors } from '@/services/http/cors'

export const runtime = 'nodejs'
export const maxDuration = 120

/**
 * POST /api/agents/execute — authenticated prompt execution for external clients.
 *
 * Auth: Authorization: Bearer <secretKey> + X-Agent-Id: <agentId>.
 * Body: { prompt }. Runs the prompt through the authenticated agent's
 * connector (Claude Code CLI) and returns the result.
 */
export async function OPTIONS(req: Request) {
  return preflight(req)
}

export async function POST(req: Request) {
  const auth = requireAgentAuth(req)
  if (!auth.ok || !auth.agent) {
    return withCors(req, NextResponse.json({ success: false, error: auth.error ?? 'Unauthorized' }, { status: 401 }))
  }

  const body = (await req.json().catch(() => ({}))) as { prompt?: string }
  const prompt = body.prompt?.trim()
  if (!prompt) {
    return withCors(req, NextResponse.json({ success: false, error: 'prompt is required' }, { status: 400 }))
  }

  const result = await TaskExecutionService.executeTestPrompt({ agentId: auth.agent.id, prompt })
  return withCors(req, NextResponse.json({ success: result.success, result }))
}
