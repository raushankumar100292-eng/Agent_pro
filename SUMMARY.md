# Agent Pro — Build Summary

## v0.1 — Cinematic landing page + Claude CLI bridge

- 4-phase intro sequence: darkness → lamp → world (drag-to-activate portal) → interface
- UI components: `Stars`, `ParticleField`, `ActivationPortal` (draggable SVG thread activation), `Navbar`, `HUD` (top bar + live counters), `LoginCard` (SSO-styled sign-in, no password field, chat panel)
- 2D Canvas Earth (`EarthScene`) — cylindrical scrolling texture with radial-gradient sphere shading, rotating Accenture `>` logo at the center
- `/api/claude` Next.js route: spawns PowerShell → Claude CLI per request, prompt piped through a temp file to avoid shell injection
- Python `ClaudeRuntime` package (`runtime/`): `cli_executor`, `session_manager`, `queue_manager`, `health_monitor`, `response_parser`, `logger` — reuses the existing Claude CLI SSO session, no API key, no Anthropic SDK

## v0.2 — Scale-out backend, 3D globe, UX polish (current working branch)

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
