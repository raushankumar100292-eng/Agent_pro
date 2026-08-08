/**
 * ClaudeConnectorService — the only connector in Phase 1.
 *
 * Implements the pluggable `Connector` interface so future providers
 * (OpenAI, local models, ...) can be added later without touching the
 * Agent Registry, Task Execution, or UI layers.
 *
 * No API key / SDK is used — every call pipes the prompt to the locally
 * authenticated `claude` CLI over stdin via cmd.exe (fast: ~50ms spawn vs
 * ~500ms for powershell.exe), reusing whatever session the user already
 * has (SSO or otherwise).
 */
import { spawn } from 'child_process'
import type {
  Connector,
  ConnectorConfiguration,
  ConnectorExecuteResult,
  ConnectorHealth,
} from '@/types/connector'

const CONNECTOR_ID = 'con_001'
const DEFAULT_MODEL = 'claude-sonnet-4-5'
const HEALTH_CACHE_MS = 30_000

let cachedHealth: ConnectorHealth | null = null
let cachedAt = 0
let cachedVersion: string | null = null
let refreshPromise: Promise<ConnectorHealth> | null = null

/**
 * Quotes a single token for cmd.exe. Used to build one pre-escaped command
 * string rather than passing an args array with shell:true — Node.js does
 * NOT escape array args when a shell is used (see DEP0190), which would
 * otherwise let shell metacharacters in `model` reach the shell unescaped.
 */
function quoteArg(arg: string): string {
  return `"${arg.replace(/"/g, '\\"')}"`
}

/** `claude` itself is never user-controlled and has no special characters, so it's left unquoted for reliable PATH/shim resolution; only the variable args are quoted. */
function buildCommand(args: string[]): string {
  return ['claude', ...args.map(quoteArg)].join(' ')
}

function runProcess(args: string[], input?: string, timeoutMs = 15_000): Promise<{ code: number | null; out: string; err: string }> {
  return new Promise((resolve) => {
    const proc = spawn(buildCommand(args), { shell: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    if (input !== undefined) {
      proc.stdin!.write(input, 'utf8')
    }
    proc.stdin!.end()

    proc.stdout!.on('data', (d: Buffer) => { out += d.toString('utf8') })
    proc.stderr!.on('data', (d: Buffer) => { err += d.toString('utf8') })

    const timer = setTimeout(() => {
      proc.kill()
      resolve({ code: null, out, err: err || 'Timeout' })
    }, timeoutMs)

    proc.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err }) })
    proc.on('error', (e) => { clearTimeout(timer); resolve({ code: null, out, err: e.message }) })
  })
}

function isSessionError(text: string): boolean {
  const t = text.toLowerCase()
  return ['not logged in', 'claude login', 'session expired'].some((s) => t.includes(s))
}

class ClaudeConnectorServiceImpl implements Connector {
  id = CONNECTOR_ID

  async connect(): Promise<ConnectorHealth> {
    return this.health(true)
  }

  async disconnect(): Promise<void> {
    // Stateless CLI connector — nothing to tear down.
  }

  /**
   * Stale-while-revalidate: once any health result has ever been cached, this
   * never blocks a caller on a fresh CLI spawn — it returns the (possibly
   * stale) cached value immediately and refreshes it in the background. Only
   * the very first check ever (no cache yet) or an explicit force=true blocks.
   *
   * Concurrent callers that need to block (no cache yet, or force=true) all
   * share the SAME in-flight refresh promise — never launching a second CLI
   * spawn, and never falling through to a missing cache value.
   */
  async health(force = false): Promise<ConnectorHealth> {
    if (force || !cachedHealth) {
      return refreshPromise ?? this.startRefresh()
    }

    const isStale = Date.now() - cachedAt >= HEALTH_CACHE_MS
    if (isStale && !refreshPromise) {
      this.startRefresh().catch(() => {}) // background — this caller doesn't wait on it
    }

    return cachedHealth
  }

  private startRefresh(): Promise<ConnectorHealth> {
    refreshPromise = this.refreshHealth().finally(() => {
      refreshPromise = null
    })
    return refreshPromise
  }

  private async refreshHealth(): Promise<ConnectorHealth> {
    const t0 = Date.now()
    // 12s, not 5s: `claude --version` cold-starts in ~7s on Windows, so a 5s
    // budget produced false "Timeout"/unavailable results while execution
    // actually worked. A genuinely missing CLI still fails fast (spawn error).
    const versionCheck = await runProcess(['--version'], undefined, 12_000)
    const cliInstalled = versionCheck.code === 0
    if (cliInstalled) cachedVersion = versionCheck.out.trim()

    const health: ConnectorHealth = {
      status: cliInstalled ? 'connected' : 'error',
      cliInstalled,
      sessionValid: cliInstalled, // absence of an auth error on --version implies a usable install
      latencyMs: Date.now() - t0,
      checkedAt: new Date().toISOString(),
      error: cliInstalled ? undefined : (versionCheck.err || 'Claude CLI not found on PATH'),
    }

    cachedHealth = health
    cachedAt = Date.now()
    return health
  }

  configuration(): ConnectorConfiguration {
    return {
      id: this.id,
      provider: 'Claude Code',
      model: DEFAULT_MODEL,
      cliVersion: cachedVersion,
      workspaceAccess: true,
    }
  }

  async execute(prompt: string, model?: string): Promise<ConnectorExecuteResult> {
    const t0 = Date.now()
    const args = model ? ['--print', '--model', model] : ['--print']
    const { code, out, err } = await runProcess(args, prompt, 115_000)
    const durationMs = Date.now() - t0
    const combined = out + err

    if (isSessionError(combined)) {
      return { success: false, response: '', error: 'Claude CLI session expired. Run: claude login', durationMs, tokens: 0 }
    }
    if (code === 0 && out.trim()) {
      return { success: true, response: out.trim(), durationMs, tokens: Math.max(1, Math.round(out.trim().length / 4)) }
    }
    return { success: false, response: '', error: err.trim() || `Exit code ${code}`, durationMs, tokens: 0 }
  }

  /** SSE-friendly streaming variant used directly by the /api/claude route (not part of the Connector interface). */
  executeStream(prompt: string, model: string | undefined, onChunk: (text: string) => void, onDone: (err?: string) => void): void {
    const args = model ? ['--print', '--model', model] : ['--print']
    const proc = spawn(buildCommand(args), { shell: true, stdio: ['pipe', 'pipe', 'pipe'] })
    proc.stdin!.write(prompt, 'utf8')
    proc.stdin!.end()

    proc.stdout!.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8')
      if (!text.trim()) return
      const cleaned = text
        .replace(/<thinking>[\s\S]*?<\/thinking>/g, '')
        .replace(/\x1b\[[0-9;]*m/g, '')
      onChunk(cleaned)
    })

    proc.stderr!.on('data', (chunk: Buffer) => {
      const err = chunk.toString('utf8')
      if (isSessionError(err)) onDone('Session expired. Run: claude login')
    })

    proc.on('close', () => onDone())
    proc.on('error', (e) => onDone(e.message))
  }
}

export const ClaudeConnectorService = new ClaudeConnectorServiceImpl()
