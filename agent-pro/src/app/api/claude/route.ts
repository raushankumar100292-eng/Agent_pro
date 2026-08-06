import { NextResponse } from 'next/server'
import { spawn }        from 'child_process'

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

  // ── 2. Direct stdin pipe to Claude CLI (no PowerShell) ───────────────
  return wantStream
    ? streamCli(prompt, model)
    : callCli(prompt, model)
}

/* ── Streaming: SSE — tokens arrive as Claude generates them ────────── */
function streamCli(prompt: string, model: string): Response {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    start(controller) {
      const args = model ? ['--print', '--model', model] : ['--print']
      const proc = spawn('claude', args, {
        shell: true,       // cmd.exe on Windows (~50 ms); bash on Linux/Mac
        stdio: ['pipe', 'pipe', 'pipe'],
      })

      proc.stdin!.write(prompt, 'utf8')
      proc.stdin!.end()

      let firstChunk = true

      proc.stdout!.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8')
        if (!text.trim()) return

        // SSE format: "data: <text>\n\n"
        const lines = text
          .replace(/<thinking>[\s\S]*?<\/thinking>/g, '')  // strip reasoning blocks
          .replace(/\x1b\[[0-9;]*m/g, '')                  // strip ANSI colour codes

        if (firstChunk) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ start: true })}\n\n`))
          firstChunk = false
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: lines })}\n\n`))
      })

      proc.stderr!.on('data', (chunk: Buffer) => {
        const err = chunk.toString('utf8').toLowerCase()
        if (['not logged in', 'session expired', 'claude login'].some(s => err.includes(s))) {
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({ error: 'Session expired. Run: claude login' })}\n\n`
          ))
        }
      })

      proc.on('close', () => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`))
        controller.close()
      })

      proc.on('error', (e) => {
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ error: e.message })}\n\n`
        ))
        controller.close()
      })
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
  const result = await new Promise<{ success: boolean; response?: string; error?: string }>(
    (resolve) => {
      const args = model ? ['--print', '--model', model] : ['--print']
      const proc = spawn('claude', args, {
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      })

      proc.stdin!.write(prompt, 'utf8')
      proc.stdin!.end()

      let out = '', err = ''
      proc.stdout!.on('data', (d: Buffer) => { out += d.toString('utf8') })
      proc.stderr!.on('data', (d: Buffer) => { err += d.toString('utf8') })

      const timer = setTimeout(() => {
        proc.kill()
        resolve({ success: false, error: 'Timeout after 115s' })
      }, 115_000)

      proc.on('close', (code) => {
        clearTimeout(timer)
        const combined = (out + err).toLowerCase()
        if (['not logged in', 'claude login', 'session expired'].some(s => combined.includes(s))) {
          resolve({ success: false, error: 'Claude CLI session expired. Run: claude login' })
          return
        }
        code === 0 && out.trim()
          ? resolve({ success: true, response: out.trim() })
          : resolve({ success: false, error: err.trim() || `Exit code ${code}` })
      })

      proc.on('error', (e) => { clearTimeout(timer); resolve({ success: false, error: e.message }) })
    }
  )
  return NextResponse.json(result)
}
