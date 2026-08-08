/**
 * cors.ts — CORS for the external connection API only (authenticate / execute).
 *
 * The internal same-origin UI never needs these headers; they exist so an
 * external client on a different origin (e.g. the Prompt Engineering Studio at
 * http://localhost:5173) can call the Master Agent from the browser.
 *
 * Allowed origins come from AGENT_ALLOWED_ORIGINS (comma-separated); defaults to
 * the local Studio dev origin. Credentials are carried in the Authorization
 * header (not cookies), so Allow-Credentials is intentionally not enabled.
 */
import type { NextResponse } from 'next/server'

const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:5173']

function allowedOrigins(): string[] {
  const env = process.env.AGENT_ALLOWED_ORIGINS
  if (env) return env.split(',').map((s) => s.trim()).filter(Boolean)
  return DEFAULT_ALLOWED_ORIGINS
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = allowedOrigins()
  // Echo the caller's origin only if it's allow-listed; otherwise send the
  // first configured origin, which won't match the caller and so is denied.
  const allowOrigin = origin && allowed.includes(origin) ? origin : allowed[0]
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Agent-Id, X-Session-Id',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

/** Preflight (OPTIONS) responder for the external endpoints. */
export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get('origin')) })
}

/** Attach CORS headers to a JSON response before returning it. */
export function withCors(req: Request, res: NextResponse): NextResponse {
  const headers = corsHeaders(req.headers.get('origin'))
  for (const [key, value] of Object.entries(headers)) res.headers.set(key, value)
  return res
}
