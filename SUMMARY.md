# Agent Pro — Build Summary

## v0.1 — Cinematic landing page + Claude CLI bridge

- 4-phase intro sequence: darkness → lamp → world (drag-to-activate portal) → interface
- UI components: `Stars`, `ParticleField`, `ActivationPortal` (draggable SVG thread activation), `Navbar`, `HUD` (top bar + live counters), `LoginCard` (SSO-styled sign-in, no password field, chat panel)
- 2D Canvas Earth (`EarthScene`) — cylindrical scrolling texture with radial-gradient sphere shading, rotating Accenture `>` logo at the center
- `/api/claude` Next.js route: spawns PowerShell → Claude CLI per request, prompt piped through a temp file to avoid shell injection
- Python `ClaudeRuntime` package (`runtime/`): `cli_executor`, `session_manager`, `queue_manager`, `health_monitor`, `response_parser`, `logger` — reuses the existing Claude CLI SSO session, no API key, no Anthropic SDK

## v0.2 — Scale-out backend, 3D globe, UX polish

**Backend / performance**
- FastAPI multi-agent server (`server/api_server.py`): thread-pool executor (20 parallel jobs), 500-job queue, WebSocket push for real-time job events, batch endpoint for firing 100+ agent jobs at once, in-memory agent registry
- Replaced PowerShell process spawn with direct stdin-piped `cmd.exe` execution (~10x faster per-request startup)
- Added SSE streaming so Claude's response renders token-by-token instead of waiting for the full reply

**UI**
- Chat window: draggable, maximizable, model picker (Sonnet 4.5 / Opus 4.5 / Haiku 4.5 / Sonnet 4), streaming message bubbles
- Login card: drag-enabled, centered vertically, fixed layout overflow on tall/short viewports
- Removed the dev-only settings icon and Next.js dev toolbar overlay from the shipped UI

**Globe**
- Replaced the 2D Canvas Earth with a real 3D `HoloGlobe` (Three.js / React Three Fiber): rotating glass-style sphere, lat/long grid lines, ~280 glowing continent nodes, 12 animated connection arcs with traveling data packets, layered atmosphere glow, subtle mouse-driven camera parallax
- Kept the cyber-security green/yellow palette and the purple Accenture emblem (rendered as a static, camera-facing billboard sprite, independent of globe rotation)
- Globe shrinks 60% and keeps rotating in place once SSO login completes; added a slow-breathing radial glow behind it for depth
- Fixed a CSS mask bug (luminance vs. alpha channel ambiguity) that was making the globe render fully invisible

## v0.2 continued — Phase 1 platform, service layer, testing, reliability (current working branch)

**Phase 1 platform — Agent Registry, Connector Hub, Database viewer**
- Local-only, no-auth design per spec: SQLite via `better-sqlite3` (`data/agentpro.db`, gitignored), zero external dependencies
- Clean service layer so no business logic lives in components or API routes:
  - `AgentRegistryService` — register/list/get/updateStatus/remove; auto-generates IDs as `<Name><8-digit code>`
  - `ClaudeConnectorService` — implements a pluggable `Connector` interface (`connect/disconnect/execute/health/configuration`) so future providers can be added without touching the registry, task execution, or UI
  - `ConnectorService` — the Connector Hub's registry of connectors (only Claude Code today)
  - `TaskExecutionService` — the full Agent → Connector → Claude Code CLI → Result flow, with activity logging
  - `DatabaseInspectorService` — read-only table browser; table names are always validated against the live `sqlite_master` list before use in SQL, closing an injection vector
  - `ActivityLogService` — append-only log backing the dashboard's "Recent Activity" feed
- New pages: `/dashboard` (system status, summaries, quick actions), `/agents` (registry table), `/connectors` (health card with recheck), `/database` (table list + row viewer) — all sharing a `DashboardShell` with tab navigation
- Sidebar renamed to match: **Workflows → Agent Registry**, **Terminal → Connector Hub**, **Data → Database**

**Testing**
- Added Vitest (no test framework existed before) — 66 tests across services, the Claude connector, and API routes, including a SQL-injection regression test and a concurrency regression test
- `db.ts` made test-safe: uses an in-memory SQLite instance under `NODE_ENV=test` instead of touching the real dev database

**Reliability fixes (found via testing, not just reported bugs)**
- Fixed a genuine concurrency bug in `ClaudeConnectorService.health()`: two requests racing on a cold cache could return `null` and crash `/api/connectors` — replaced a boolean "refreshing" flag with a shared in-flight promise so concurrent callers always get a real result
- Added `instrumentation.ts` to warm the Claude CLI health check once at server boot, plus stale-while-revalidate caching — `/api/dashboard` and `/api/connectors` went from 5–6s on a cold cache to a consistent ~1.2s, even past the 30s cache expiry
- Fixed a React Strict Mode dev-only double-invocation bug where effects that immediately change phase/state on mount (skip-intro, LoginCard's auto-connect check) could fire twice and leave an AnimatePresence exit transition stuck
- Simplified the intro/login skip logic into a single decision point (either play the darkness → lamp → drag-to-activate intro, or jump straight to the login page via `?enter=1`) so the two paths can no longer race
- LoginCard now silently checks Claude's connection on mount (reusing the same cached health check as the Connector Hub) and skips straight to the chat panel if already connected, instead of always showing the login form
- Fixed a duplicate React key crash in the chat: message IDs were `Date.now()`-based (millisecond resolution) and could collide between a user message and its Claude placeholder — replaced with a monotonic counter
- Fixed a Node.js `DEP0190` security warning: Claude CLI args were passed as an array under `shell:true` (unescaped by Node); now built into a single pre-quoted command string
