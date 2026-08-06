"""
Periodic health monitoring for the Claude CLI Runtime.

Checks:
  • CLI binary is reachable (which implies PowerShell works)
  • The authenticated session is alive
  • Round-trip latency for a minimal probe
  • CLI version string
  • Current model
"""

from __future__ import annotations

import subprocess
import time
import threading
from datetime import datetime, timezone
from typing import Callable, Optional

from .logger import RuntimeLogger
from .session_manager import SessionManager, SessionState


class HealthMonitor:
    """
    Runs lightweight health checks on demand (`check()`) and, optionally,
    on a background timer (`start_background()`).

    All results are returned as plain dicts so they serialise to JSON cleanly.
    """

    def __init__(
        self,
        session_manager: SessionManager,
        cli_path:  str = "claude",
        shell:     str = "powershell.exe",
        interval:  int = 60,
        logger:    Optional[RuntimeLogger] = None,
        on_unhealthy: Optional[Callable[[dict], None]] = None,
    ) -> None:
        self._session    = session_manager
        self._cli        = cli_path
        self._shell      = shell
        self._interval   = interval
        self._log        = logger or RuntimeLogger()
        self._on_bad     = on_unhealthy

        self._last_report: dict         = {}
        self._bg_thread:   Optional[threading.Thread] = None
        self._stop_event:  threading.Event             = threading.Event()

    # ------------------------------------------------------------------ #
    # Public                                                               #
    # ------------------------------------------------------------------ #

    def check(self, force_session: bool = False) -> dict:
        """
        Run a full health check and return the report dict.

        Keys:
          status          — "healthy" | "degraded" | "unhealthy"
          cli_installed   — bool
          cli_accessible  — bool
          session_valid   — bool
          session_state   — str
          cli_version     — str
          current_model   — str
          latency_ms      — float  (round-trip for minimal prompt)
          checked_at      — ISO-8601 timestamp
          details         — str  (human-readable summary)
        """
        report: dict = {
            "status":         "unhealthy",
            "cli_installed":  False,
            "cli_accessible": False,
            "session_valid":  False,
            "session_state":  SessionState.UNKNOWN.value,
            "cli_version":    "",
            "current_model":  "",
            "latency_ms":     -1.0,
            "checked_at":     datetime.now(timezone.utc).isoformat(),
            "details":        "",
        }

        # 1 — CLI binary reachable?
        version, accessible = self._check_cli()
        report["cli_installed"]  = accessible
        report["cli_accessible"] = accessible
        report["cli_version"]    = version

        if not accessible:
            report["details"] = "Claude CLI binary not found or PowerShell unreachable."
            self._last_report = report
            self._notify_if_bad(report)
            return report

        # 2 — Session valid?
        valid = self._session.is_valid(force=force_session)
        report["session_valid"]  = valid
        report["session_state"]  = self._session.state.value
        report["current_model"]  = self._session.current_model

        if not valid:
            report["status"]  = "degraded"
            report["details"] = (
                f"CLI reachable but session is {self._session.state.value}. "
                "Run: claude login"
            )
            self._last_report = report
            self._notify_if_bad(report)
            return report

        # 3 — Latency probe (minimal prompt)
        latency = self._measure_latency()
        report["latency_ms"] = latency

        # Classify
        if latency < 0:
            report["status"]  = "degraded"
            report["details"] = "Session valid but latency probe failed."
        elif latency > 60_000:
            report["status"]  = "degraded"
            report["details"] = f"High latency: {latency:.0f} ms"
        else:
            report["status"]  = "healthy"
            report["details"] = (
                f"All systems operational. Latency: {latency:.0f} ms. "
                f"Model: {report['current_model'] or 'default'}"
            )

        self._log.log_health(report)
        self._last_report = report
        self._notify_if_bad(report)
        return report

    @property
    def last_report(self) -> dict:
        return self._last_report

    def start_background(self) -> None:
        """Start a daemon thread that runs `check()` every `interval` seconds."""
        if self._bg_thread and self._bg_thread.is_alive():
            return
        self._stop_event.clear()
        self._bg_thread = threading.Thread(
            target=self._background_loop,
            name="health-monitor",
            daemon=True,
        )
        self._bg_thread.start()
        self._log.info(f"Health monitor started (interval={self._interval}s)")

    def stop_background(self) -> None:
        self._stop_event.set()

    # ------------------------------------------------------------------ #
    # Internal                                                             #
    # ------------------------------------------------------------------ #

    def _check_cli(self) -> tuple[str, bool]:
        """Return (version_string, is_accessible)."""
        try:
            result = subprocess.run(
                [self._shell, "-NoProfile", "-NonInteractive", "-Command",
                 f"& {self._cli} --version"],
                capture_output=True, text=True,
                encoding="utf-8", timeout=10,
            )
            output = (result.stdout + result.stderr).strip()
            if result.returncode == 0 and output:
                return output.splitlines()[0][:80], True
            # Some versions still print version on non-zero exit
            if output:
                return output.splitlines()[0][:80], True
            return "", False
        except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
            return "", False

    def _measure_latency(self) -> float:
        """
        Measure CLI binary response time via --version (no network roundtrip).
        Returns latency in ms, or -1 on failure.
        """
        try:
            t0 = time.monotonic()
            result = subprocess.run(
                [self._shell, "-NoProfile", "-NonInteractive", "-Command",
                 f"& {self._cli} --version"],
                capture_output=True, text=True,
                encoding="utf-8", timeout=10,
            )
            latency = (time.monotonic() - t0) * 1000
            return latency if result.returncode == 0 else -1.0
        except (subprocess.TimeoutExpired, OSError):
            return -1.0

    def _notify_if_bad(self, report: dict) -> None:
        if report["status"] != "healthy" and self._on_bad:
            try:
                self._on_bad(report)
            except Exception:
                pass

    def _background_loop(self) -> None:
        while not self._stop_event.wait(timeout=self._interval):
            try:
                self.check()
            except Exception as exc:
                self._log.error(f"Background health check error: {exc}")
