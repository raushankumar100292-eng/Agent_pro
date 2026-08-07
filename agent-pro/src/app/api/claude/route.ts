import { NextResponse } from 'next/server'
import { ClaudeConnectorService } from '@/services/claude/ClaudeConnectorService'

export const runtime    = 'nodejs'
export const maxDuration = 120

const BACKEND = process.env.AGENT_BACKEND ?? 'http://localhost:8000'

export async function POST(req: Request) {
  const body       = await req.json().catch(() => ({}))
  const prompt     = ((body.prompt ?? '') as string).trim()
  const agentName  = (body.agent_name ?? 'UI Agent') as string
  const wantStream = body.stream === true
  const model      = (body.model ?? '') as string

  if (!prompt) {
    return NextResponse.json({ success: false, error: 'Empty prompt' }, { status: 400 })
  }

  // ── 1. Try FastAPI backend (fastest when running) ────────────────────
  try {
    const backendRes = await fetch(`${BACKEND}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent_name: agentName, prompt, stream: false }),
      signal: AbortSignal.timeout(300),     // fast probe — fail immediately if backend is down
    })
    if (backendRes.ok) {
      const data = await backendRes.json()
      return NextResponse.json(data)
    }
  } catch {
    // Backend not running — fall through to direct CLI
  }

  // ── 2. Direct stdin pipe to Claude CLI via ClaudeConnectorService ────
  return wantStream ? streamCli(prompt, model) : callCli(prompt, model)
}

/* ── Streaming: SSE — tokens arrive as Claude generates them ────────── */
function streamCli(prompt: string, model: string): Response {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    start(controller) {
      let firstChunk = true
      ClaudeConnectorService.executeStream(
        prompt,
        model || undefined,
        (text) => {
          if (firstChunk) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ start: true })}\n\n`))
            firstChunk = false
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`))
        },
        (err) => {
          if (err) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: err })}\n\n`))
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`))
          controller.close()
        }
      )
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type':  'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection':    'keep-alive',
    },
  })
}

/* ── Non-streaming: wait for full response ──────────────────────────── */
async function callCli(prompt: string, model: string): Promise<Response> {
  const result = await ClaudeConnectorService.execute(prompt, model || undefined)
  return NextResponse.json(
    result.success
      ? { success: true, response: result.response }
      : { success: false, error: result.error }
  )
}
