/**
 * Runs once when the Next.js server process starts (dev and prod alike).
 * Used to warm the Claude CLI health-check cache so the first real request
 * to /api/dashboard or /api/connectors doesn't block for several seconds
 * waiting on a cold `claude --version` spawn.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ClaudeConnectorService } = await import('./src/services/claude/ClaudeConnectorService')
    ClaudeConnectorService.health().catch(() => {
      // Non-fatal — the first real request will simply pay the cold-start cost instead.
    })
  }
}
