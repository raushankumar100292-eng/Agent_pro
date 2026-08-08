/**
 * server-guard.mjs — a tiny, LLM-free watchdog that keeps the Agent Pro dev
 * server alive and self-healing.
 *
 *   • Supervises `next dev -p <PORT>` as a child process.
 *   • Respawns it automatically if it exits/crashes (2s backoff).
 *   • Health-checks it every 10s; if it's alive but wedged (unresponsive for
 *     3 checks past a startup grace period), kills it to force a fresh respawn.
 *   • Exposes a control API on a SEPARATE, always-up port so a UI button can
 *     see status and trigger a restart even when the dev server is down:
 *         GET  /guard/health   -> { serverUp, supervising, restarts, ... }
 *         POST /guard/restart  -> bounce the dev server
 *
 * Run it INSTEAD of `npm run dev`:  `npm run guard`  (or double-click start-guard.bat)
 */
import { spawn } from 'node:child_process'
import http from 'node:http'

const DEV_PORT = Number(process.env.AGENT_PORT || 3031)
const CONTROL_PORT = Number(process.env.GUARD_PORT || 3099)
const HEALTH_PATH = '/api/dashboard'
const STARTUP_GRACE_MS = 45000 // next dev cold start is ~18-25s; don't kill during boot
const CHECK_EVERY_MS = 10000
const WEDGE_FAILS = 3

let child = null
let starting = false
let restarts = 0
let lastSpawnAt = 0
let lastRestartAt = null
let failStreak = 0

const ts = () => new Date().toISOString()
const log = (m) => console.log(`[guard ${ts()}] ${m}`)

async function startDev() {
  if (child || starting) return
  starting = true
  // Never spawn a duplicate: if something is already serving the port (a stray
  // dev server), just monitor it instead of hot-looping on EADDRINUSE.
  if (await pingDev()) {
    log(`:${DEV_PORT} already served by another process — monitoring, not spawning`)
    starting = false
    return
  }
  restarts++
  lastRestartAt = ts()
  lastSpawnAt = Date.now()
  failStreak = 0
  log(`starting Agent Pro dev server on :${DEV_PORT} (start #${restarts})`)
  const proc = spawn('npm', ['run', 'dev', '--', '-p', String(DEV_PORT)], { stdio: 'inherit', shell: true })
  child = proc
  proc.on('spawn', () => { starting = false; lastSpawnAt = Date.now() })
  proc.on('exit', (code) => {
    log(`dev server exited (code ${code}) — respawning in 2s`)
    child = null
    starting = false
    setTimeout(startDev, 2000)
  })
  proc.on('error', (e) => {
    log(`spawn error: ${e.message} — retrying in 3s`)
    child = null
    starting = false
    setTimeout(startDev, 3000)
  })
}

function pingDev() {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: DEV_PORT, path: HEALTH_PATH, timeout: 3500 }, (res) => {
      res.resume()
      resolve(res.statusCode >= 200 && res.statusCode < 500)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => { req.destroy(); resolve(false) })
  })
}

function killChild() {
  const proc = child
  if (!proc || !proc.pid) return
  if (process.platform === 'win32') {
    // child.kill() only kills the npm shell; the `next dev` grandchild survives
    // and keeps holding the port. Kill the whole process tree instead.
    try { spawn('taskkill', ['/pid', String(proc.pid), '/t', '/f'], { stdio: 'ignore' }) } catch { /* ignore */ }
  } else {
    try { proc.kill('SIGTERM') } catch { /* ignore */ }
  }
}

function bounce() {
  log('manual restart requested via control API')
  if (child) killChild()   // exit handler respawns
  else startDev()
}

// ── Control API (separate port, stays up even when the dev server is down) ──
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}
const control = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  const url = req.url || ''
  if (url.startsWith('/guard/health')) {
    const serverUp = await pingDev()
    res.writeHead(200, { 'Content-Type': 'application/json', ...CORS })
    return res.end(JSON.stringify({ serverUp, supervising: !!child || starting, restarts, lastRestartAt, port: DEV_PORT }))
  }
  if (url.startsWith('/guard/restart') && req.method === 'POST') {
    bounce()
    res.writeHead(202, { 'Content-Type': 'application/json', ...CORS })
    return res.end(JSON.stringify({ ok: true, restarting: true }))
  }
  res.writeHead(404, CORS)
  res.end(JSON.stringify({ error: 'not found' }))
})
control.on('error', (e) => log(`control API error: ${e.message} (dev supervision continues)`))
control.listen(CONTROL_PORT, () => log(`control API ready on http://localhost:${CONTROL_PORT}  (GET /guard/health · POST /guard/restart)`))

// ── Backstop health loop: restart a wedged (alive-but-unresponsive) server ──
setInterval(async () => {
  if (starting) return
  if (!child) { startDev(); return }
  if (Date.now() - lastSpawnAt < STARTUP_GRACE_MS) return // let it finish booting
  const up = await pingDev()
  if (up) { failStreak = 0; return }
  failStreak++
  log(`health check failed (${failStreak}/${WEDGE_FAILS})`)
  if (failStreak >= WEDGE_FAILS) {
    log('server unresponsive — killing to force a fresh respawn')
    failStreak = 0
    killChild() // exit handler respawns
  }
}, CHECK_EVERY_MS)

log(`guard starting — dev :${DEV_PORT}, control :${CONTROL_PORT}`)
startDev()
process.on('SIGINT', () => { log('shutting down'); if (child) { try { child.kill() } catch {} } process.exit(0) })
