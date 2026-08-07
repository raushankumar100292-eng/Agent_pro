import { NextResponse } from 'next/server'
import { TaskExecutionService } from '@/services/claude/TaskExecutionService'
import type { ExecuteTestPromptInput } from '@/types/task'

export const runtime    = 'nodejs'
export const maxDuration = 120

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({})) as Partial<ExecuteTestPromptInput>

  if (!body.agentId || !body.prompt?.trim()) {
    return NextResponse.json({ error: 'agentId and prompt are required' }, { status: 400 })
  }

  const result = await TaskExecutionService.executeTestPrompt({
    agentId: body.agentId,
    prompt: body.prompt.trim(),
  })

  return NextResponse.json({ result })
}
