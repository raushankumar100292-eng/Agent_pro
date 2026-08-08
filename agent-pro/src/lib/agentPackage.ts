/**
 * agentPackage.ts — dynamically builds a downloadable "Agent Pro client" ZIP
 * for a freshly registered agent, entirely in the browser.
 *
 * Agent Pro never generates, stores, or logs this ZIP: the browser already
 * holds the { agentId, secretKey } from the registration response, JSZip runs
 * client-side (dynamically imported on demand), and the Blob is discarded after
 * the download. Nothing is persisted server-side — no file, no DB row, no path.
 *
 * The generated client reuses the EXISTING Agent Pro API contract
 * (/api/master/connect → session → /api/master/execute). No second auth scheme.
 */

export interface AgentPackageInfo {
  agentId: string
  secretKey: string
  agentName: string
  agentType: string
  connector: string
  /** Agent Pro base URL (defaults to the current origin). */
  agentProUrl?: string
}

/** Filesystem-safe slug for the folder / zip name, e.g. "Detection Engineer" -> "detection-engineer". */
export function sanitizeName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'agent'
  )
}

// ── Generated client source (static; secret is never hardcoded here) ─────────

const CONNECTION_TS = `export interface ConnectResult {
  connected: boolean
  sessionId?: string
  connectedAt?: string
  agent?: { id: string; name: string; connector: string; agentType: string; status: string }
  error?: string
}

/** Authenticate with Agent Pro using the secret key (POST /api/master/connect). */
export async function connect(baseUrl: string, secretKey: string): Promise<ConnectResult> {
  const res = await fetch(baseUrl + '/api/master/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secretKey }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) return { connected: false, error: data.error || ('HTTP ' + res.status) }
  return data as ConnectResult
}

/** End the session (POST /api/master/disconnect). */
export async function disconnect(baseUrl: string, sessionId: string): Promise<void> {
  await fetch(baseUrl + '/api/master/disconnect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  }).catch(() => {})
}
`

const SESSION_TS = `/** Live health of the connection (GET /api/master/status). */
export async function status(baseUrl: string, sessionId: string): Promise<unknown | null> {
  const res = await fetch(baseUrl + '/api/master/status', { headers: { 'X-Session-Id': sessionId } })
  return res.ok ? res.json() : null
}
`

const TASK_TS = `export interface ExecuteResult {
  success: boolean
  response?: string
  error?: string
  taskId?: string
  turns?: number
}

/** Run a prompt over the session (POST /api/master/execute). Pass taskId to
 *  continue a conversation; omit it to start a new one. */
export async function execute(baseUrl: string, sessionId: string, prompt: string, taskId?: string): Promise<ExecuteResult> {
  const res = await fetch(baseUrl + '/api/master/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Id': sessionId },
    body: JSON.stringify(taskId ? { prompt, taskId } : { prompt }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) return { success: false, error: data.error || ('HTTP ' + res.status) }
  return data as ExecuteResult
}

/** List this agent's conversations (GET /api/master/tasks). */
export async function listTasks(baseUrl: string, sessionId: string): Promise<unknown[]> {
  const res = await fetch(baseUrl + '/api/master/tasks', { headers: { 'X-Session-Id': sessionId } })
  if (!res.ok) return []
  const data = await res.json().catch(() => ({}))
  return data.tasks || []
}
`

const CLIENT_TS = `import { connect, disconnect } from './connection'
import { execute, listTasks, type ExecuteResult } from './task'
import { status } from './session'

export interface AgentProConfig {
  baseUrl: string
  agentId: string
  secret: string
}

/**
 * Minimal, reusable Agent Pro client. The secret is read from the environment
 * (never hardcode it in source). Reuses the existing Agent Pro API contract.
 */
export class AgentProClient {
  private sessionId: string | null = null
  constructor(private cfg: AgentProConfig) {}

  /** Build a client from AGENT_PRO_URL / AGENT_ID / AGENT_SECRET env vars. */
  static fromEnv(): AgentProClient {
    const baseUrl = process.env.AGENT_PRO_URL || ''
    const agentId = process.env.AGENT_ID || ''
    const secret = process.env.AGENT_SECRET || ''
    if (!baseUrl || !secret) throw new Error('Missing AGENT_PRO_URL or AGENT_SECRET in environment')
    return new AgentProClient({ baseUrl, agentId, secret })
  }

  get connected(): boolean {
    return this.sessionId !== null
  }

  /** Authenticate and open a session. */
  async connect(): Promise<void> {
    const r = await connect(this.cfg.baseUrl, this.cfg.secret)
    if (!r.connected || !r.sessionId) throw new Error(r.error || 'Authentication failed')
    this.sessionId = r.sessionId
  }

  private session(): string {
    if (!this.sessionId) throw new Error('Not connected — call connect() first')
    return this.sessionId
  }

  /** Run a prompt (optionally continuing a conversation by taskId). */
  run(prompt: string, taskId?: string): Promise<ExecuteResult> {
    return execute(this.cfg.baseUrl, this.session(), prompt, taskId)
  }

  tasks(): Promise<unknown[]> {
    return listTasks(this.cfg.baseUrl, this.session())
  }

  getStatus(): Promise<unknown | null> {
    return status(this.cfg.baseUrl, this.session())
  }

  async disconnect(): Promise<void> {
    if (this.sessionId) {
      await disconnect(this.cfg.baseUrl, this.sessionId)
      this.sessionId = null
    }
  }
}
`

const EXAMPLE_TS = `import 'dotenv/config'
import { AgentProClient } from './agent-pro/client'

/** Quick demo: connect, run one prompt, print the response, disconnect. */
async function main() {
  const client = AgentProClient.fromEnv()
  console.log('Connecting to Agent Pro...')
  await client.connect()
  console.log('Connected. Running a test prompt...')
  const result = await client.run('Reply with exactly: AGENT_ONLINE')
  console.log(result.success ? 'Response: ' + result.response : 'Error: ' + result.error)
  await client.disconnect()
  console.log('Disconnected.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
`

function packageJson(slug: string, name: string): string {
  return JSON.stringify(
    {
      name: `${slug}-agent-pro`,
      version: '1.0.0',
      private: true,
      type: 'module',
      description: `Agent Pro connection client for "${name}"`,
      scripts: { start: 'tsx example.ts' },
      dependencies: { dotenv: '^16.4.5' },
      devDependencies: { tsx: '^4.19.0', typescript: '^5.5.4' },
    },
    null,
    2,
  )
}

function readme(name: string, url: string): string {
  return `# ${name} — Agent Pro Client

Connection client for the **${name}** agent, generated by Agent Pro.
It authenticates with your Secret Key and talks to Agent Pro over the existing
\`/api/master/*\` contract.

## 1. Extract
Unzip this package.

## 2. Install dependencies
\`\`\`bash
npm install
\`\`\`

## 3. Review configuration
- \`.env\` — connection settings: \`AGENT_PRO_URL\`, \`AGENT_ID\`, \`AGENT_SECRET\`.
  Keep \`AGENT_SECRET\` private; it authenticates as this agent.
- \`config/agent.config.json\` — non-secret metadata (id, name, type, connector).

## 4. Start / integrate
Run the demo:
\`\`\`bash
npm start
\`\`\`
…or import \`AgentProClient\` from \`agent-pro/client.ts\` into your own app.

## 5. Authenticate
The client presents your secret to \`POST /api/master/connect\`, receives a
session id, and sends it as \`X-Session-Id\` on every subsequent call
(\`/api/master/execute\`, \`/api/master/tasks\`, \`/api/master/status\`).

---
Agent Pro URL: \`${url}\`
Agent: **${name}**
`
}

/** Build the Agent Pro client package as an in-memory ZIP Blob. */
export async function buildAgentPackageZip(info: AgentPackageInfo): Promise<Blob> {
  const { default: JSZip } = await import('jszip') // load on demand — keeps the page bundle small
  const url = info.agentProUrl || 'http://localhost:3031'
  const slug = sanitizeName(info.agentName)

  const zip = new JSZip()
  const root = zip.folder(`${slug}-agent-pro`)!

  const lib = root.folder('agent-pro')!
  lib.file('client.ts', CLIENT_TS)
  lib.file('connection.ts', CONNECTION_TS)
  lib.file('session.ts', SESSION_TS)
  lib.file('task.ts', TASK_TS)

  root.folder('config')!.file(
    'agent.config.json',
    JSON.stringify(
      { agentId: info.agentId, agentName: info.agentName, agentType: info.agentType, connector: info.connector || 'claude-code' },
      null,
      2,
    ),
  )

  // Secret lives only in .env (never in TS source, never in the README).
  root.file('.env', `AGENT_PRO_URL=${url}\nAGENT_ID=${info.agentId}\nAGENT_SECRET=${info.secretKey}\n`)
  root.file('example.ts', EXAMPLE_TS)
  root.file('package.json', packageJson(slug, info.agentName))
  root.file('README.md', readme(info.agentName, url))

  return zip.generateAsync({ type: 'blob' })
}

/** Build the ZIP and trigger a browser download, then discard it. */
export async function downloadAgentPackage(info: AgentPackageInfo): Promise<void> {
  const blob = await buildAgentPackageZip(info)
  const filename = `${sanitizeName(info.agentName)}-agent-pro.zip`
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1500)
}
