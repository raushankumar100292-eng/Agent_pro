import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'events'
import type { ClaudeConnectorService as ClaudeConnectorServiceType } from '../ClaudeConnectorService'

vi.mock('child_process', () => ({ spawn: vi.fn() }))

/** Minimal fake ChildProcess: EventEmitter + stdin/stdout/stderr streams. */
class FakeProcess extends EventEmitter {
  stdin = { write: vi.fn(), end: vi.fn() }
  stdout = new EventEmitter()
  stderr = new EventEmitter()
  kill = vi.fn()
}

/** Schedules stdout/stderr data then a close event on the next tick, like a real async process. */
function resolveWith(proc: FakeProcess, { code = 0, stdout = '', stderr = '' }: { code?: number; stdout?: string; stderr?: string }) {
  queueMicrotask(() => {
    if (stdout) proc.stdout.emit('data', Buffer.from(stdout, 'utf8'))
    if (stderr) proc.stderr.emit('data', Buffer.from(stderr, 'utf8'))
    proc.emit('close', code)
  })
}

describe('ClaudeConnectorService', () => {
  let spawnMock: ReturnType<typeof vi.fn>
  let ClaudeConnectorService: typeof ClaudeConnectorServiceType

  beforeEach(async () => {
    vi.resetModules()
    const cp = await import('child_process')
    spawnMock = cp.spawn as unknown as ReturnType<typeof vi.fn>
    spawnMock.mockReset()
    ;({ ClaudeConnectorService } = await import('../ClaudeConnectorService'))
  })

  describe('configuration', () => {
    it('reports the Claude Code provider and default model', () => {
      const config = ClaudeConnectorService.configuration()
      expect(config.id).toBe('con_001')
      expect(config.provider).toBe('Claude Code')
      expect(config.model).toBe('claude-sonnet-4-5')
      expect(config.workspaceAccess).toBe(true)
    })
  })

  describe('health', () => {
    it('reports connected + cliInstalled when --version succeeds', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.health()
      resolveWith(proc, { code: 0, stdout: '2.1.223 (Claude Code)' })
      const health = await promise

      expect(health.status).toBe('connected')
      expect(health.cliInstalled).toBe(true)
      expect(health.sessionValid).toBe(true)
      expect(health.error).toBeUndefined()
    })

    it('reports error status when the CLI is not found', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.health()
      resolveWith(proc, { code: 1, stderr: 'command not found' })
      const health = await promise

      expect(health.status).toBe('error')
      expect(health.cliInstalled).toBe(false)
      expect(health.error).toContain('command not found')
    })

    it('shares one in-flight refresh across concurrent callers instead of returning null (regression)', async () => {
      // With no cache yet, two callers racing health() simultaneously must both
      // get the SAME real result from a single spawn — never a null/undefined
      // fall-through from the second caller.
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)

      const first = ClaudeConnectorService.health()
      const second = ClaudeConnectorService.health() // fires before the first spawn resolves
      resolveWith(proc, { code: 0, stdout: '2.1.223' })

      const [firstHealth, secondHealth] = await Promise.all([first, second])

      expect(firstHealth).not.toBeNull()
      expect(secondHealth).not.toBeNull()
      expect(secondHealth).toEqual(firstHealth)
      expect(spawnMock).toHaveBeenCalledTimes(1)
    })

    it('caches the result and does not re-spawn within the TTL', async () => {
      const proc1 = new FakeProcess()
      spawnMock.mockReturnValue(proc1)
      const first = ClaudeConnectorService.health()
      resolveWith(proc1, { code: 0, stdout: '2.1.223' })
      await first

      await ClaudeConnectorService.health() // should hit cache, not spawn again
      expect(spawnMock).toHaveBeenCalledTimes(1)
    })

    it('bypasses the cache when force=true', async () => {
      const proc1 = new FakeProcess()
      spawnMock.mockReturnValue(proc1)
      const first = ClaudeConnectorService.health()
      resolveWith(proc1, { code: 0, stdout: '2.1.223' })
      await first

      const proc2 = new FakeProcess()
      spawnMock.mockReturnValue(proc2)
      const second = ClaudeConnectorService.health(true)
      resolveWith(proc2, { code: 0, stdout: '2.1.223' })
      await second

      expect(spawnMock).toHaveBeenCalledTimes(2)
    })

    it('returns the stale cached value immediately once past the TTL, refreshing in the background instead of blocking', async () => {
      vi.useFakeTimers()
      try {
        const proc1 = new FakeProcess()
        spawnMock.mockReturnValue(proc1)
        const first = ClaudeConnectorService.health()
        resolveWith(proc1, { code: 0, stdout: 'v1' })
        const firstHealth = await first

        vi.advanceTimersByTime(31_000) // past the 30s TTL

        const proc2 = new FakeProcess()
        spawnMock.mockReturnValue(proc2)
        const second = await ClaudeConnectorService.health() // must not block on proc2

        expect(second).toEqual(firstHealth) // stale value returned immediately
        expect(spawnMock).toHaveBeenCalledTimes(2) // background refresh was still kicked off
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('execute', () => {
    it('returns the trimmed response on success', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.execute('hello')
      resolveWith(proc, { code: 0, stdout: '  Hi there  \n' })
      const result = await promise

      expect(result.success).toBe(true)
      expect(result.response).toBe('Hi there')
      expect(result.tokens).toBeGreaterThan(0)
      expect(proc.stdin.write).toHaveBeenCalledWith('hello', 'utf8')
    })

    it('passes --model when a model is specified', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.execute('hello', 'claude-opus-4-5')
      resolveWith(proc, { code: 0, stdout: 'ok' })
      await promise

      // Command args are now quoted into a single string (not an args array) to avoid
      // Node's DEP0190 warning about unescaped array args under shell:true.
      expect(spawnMock).toHaveBeenCalledWith('claude "--print" "--model" "claude-opus-4-5"', expect.anything())
    })

    it('reports a session-expired error distinctly from other failures', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.execute('hello')
      resolveWith(proc, { code: 1, stderr: 'Error: not logged in' })
      const result = await promise

      expect(result.success).toBe(false)
      expect(result.error).toContain('claude login')
    })

    it('surfaces stderr as the error on a non-session failure', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.execute('hello')
      resolveWith(proc, { code: 1, stderr: 'boom' })
      const result = await promise

      expect(result.success).toBe(false)
      expect(result.error).toBe('boom')
    })

    it('fails when the CLI exits 0 but produces no output', async () => {
      const proc = new FakeProcess()
      spawnMock.mockReturnValue(proc)
      const promise = ClaudeConnectorService.execute('hello')
      resolveWith(proc, { code: 0, stdout: '' })
      const result = await promise

      expect(result.success).toBe(false)
    })
  })
})
