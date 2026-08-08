@echo off
REM One-click self-healing Agent Pro server.
REM Keeps `next dev` alive (auto-restart) + control API on :3099.
cd /d "%~dp0"
echo Starting Agent Pro guard (dev :3031, control :3099). Press Ctrl+C to stop.
node scripts/server-guard.mjs
pause
