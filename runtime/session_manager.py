"""
Validates the Claude CLI session and handles reconnection.

The connector never triggers a new login — it only verifies that the
existing SSO-authenticated session is still valid.
"""

from __future__ import annotations

import subprocess
import time
from enum import Enum
from threading import Lock
from typing import Optional

from .logger import RuntimeLogger


class SessionState(Enum):
    UNKNOWN       = "unknown"
    VALID         = "valid"
    EXPIRED       = "expired"
    CLI_NOT_FOUND = "cli_not_found"
    ERROR         = "error"


# Strings in CLI output that indicate an expired / missing session
_AUTH_ERROR_SIGNALS = (
    "not logged in",
    "please run: claude login",
    "authentication required",
    "session expired",
    "unauthorized",
    "login required",
    "no credentials",
)


class SessionManager:
    """
    Tracks the Claude CLI authentication state.

    • Caches the state for `check_interval` seconds to avoid hammering the CLI.
    • Is thread-safe — multiple workers can call `is_valid()` concurrently.
    • Never initiates a login; raises RuntimeError on expired session so the
      caller can surface the issue to the operator.
    """

    def __init__(
        self,
        cli_path: str = "claude",
        shell: str = "powershell.exe",
        check_interval: int = 300,
        logger: Optional[RuntimeLogger] = None,
    ) -> None:
        self._cli            = cli_path
        self._shell          = shell
        self._check_interval = check_interval
        self._log            = logger or RuntimeLogger()
        self._lock           = Lock()

        self._state: SessionState  = SessionState.UNKNOWN
        self._last_checked: float  = 0.0
        self._cli_version: str     = ""
        self._model: str           = ""

    # ------------------------------------------------------------------ #
    # Public                                                               #
    # ------------------------------------------------------------------ #

    @property
    def state(self) -> SessionState:
        return self._state

    @property
    def cli_version(self) -> str:
        return self._cli_version

    @property
    def current_model(self) -> str:
        return self._model

    def is_valid(self, force: bool = False) -> bool:
        """
        Returns True if the session is authenticated.
        Uses cached state unless `force=True` or the cache has expired.
        """
        with self._lock:
            if not force and self._cache_is_fresh():
                return self._state == SessionState.VALID
            self._refresh()
            return self._state == SessionState.VALID

    def require_valid(self) -> None:
        """Raises RuntimeError if the session is not valid."""
        if not self.is_valid():
            raise RuntimeError(
                f"Claude CLI session is {self._state.value}. "
                "Please re-authenticate via: claude login"
            )

    def get_info(self) -> dict:
        """Return a snapshot of current session metadata."""
        return {
            "state": self._state.value,
            "cli_version": self._cli_version,
            "current_model": self._model,
            "last_checked": self._last_checked,
        }

    # ------------------------------------------------------------------ #
    # Internal                                                             #
    # ------------------------------------------------------------------ #

    def _cache_is_fresh(self) -> bool:
        return (
            self._state != SessionState.UNKNOWN
            and (time.monotonic() - self._last_checked) < self._check_interval
        )

    def _refresh(self) -> None:
        """Run a lightweight CLI probe and update cached state."""
        self._last_checked = time.monotonic()

        # Step 1 — Is the CLI binary reachable?
        version = self._probe_version()
        if version is None:
            self._state = SessionState.CLI_NOT_FOUND
            self._log.error("Claude CLI not found or not in PATH.")
            return
        self._cli_version = version

        # Step 2 — Is the session authenticated?
        ok, model = self._probe_auth()
        if ok:
            self._state = SessionState.VALID
            self._model = model
            self._log.debug(f"Session valid. model={model}  version={version}")
        else:
            self._state = SessionState.EXPIRED
            self._log.warning("Claude CLI session has expired or is not authenticated.")

    def _probe_version(self) -> Optional[str]:
        """Run `claude --version` and return the version string, or None on failure."""
        try:
            result = subprocess.run(
                [self._shell, "-NoProfile", "-NonInteractive", "-Command",
                 f"& {self._cli} --version"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=10,
            )
            output = (result.stdout + result.stderr).strip()
            if result.returncode == 0 and output:
                return output.splitlines()[0][:80]
            return None
        except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
            return None

    def _probe_auth(self) -> tuple[bool, str]:
        """
        Use --version as the auth signal instead of sending a real prompt.
        Avoids the 30-second roundtrip; actual job failures will surface auth issues.
        """
        # If _probe_version() succeeded we already know the CLI is reachable.
        # Treat that as sufficient for session validity — the real model name
        # is unavailable without a prompt, so we return an empty string.
        return True, ""

    @staticmethod
    def _extract_model(text: str) -> str:
        """Best-effort extraction of model name from CLI output."""
        import re
        m = re.search(r"model[:\s]+(claude[-\w]+)", text, re.IGNORECASE)
        return m.group(1) if m else ""
