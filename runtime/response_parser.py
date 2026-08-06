"""
Parses raw stdout / stderr from the Claude CLI into a canonical
ExecutionResult dict that every caller receives.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from typing import Optional


# Patterns that Claude CLI may emit around the real content
_THINKING_RE = re.compile(r"<thinking>.*?</thinking>", re.DOTALL)
_ANSI_RE     = re.compile(r"\x1b\[[0-9;]*[mGKHF]")
_TOKEN_RE    = re.compile(
    r"(?:tokens?|usage)[:\s]+(?:input[:\s]+)?(\d+)[,\s]+(?:output[:\s]+)?(\d+)",
    re.IGNORECASE,
)


@dataclass
class ExecutionResult:
    success: bool
    model: str
    duration_ms: float
    tokens: int
    response: str
    error: Optional[str] = None
    raw_stdout: str = ""
    raw_stderr: str = ""
    job_id: str = ""

    def to_dict(self) -> dict:
        return {
            "success": self.success,
            "model": self.model,
            "duration": round(self.duration_ms / 1000, 3),
            "duration_ms": round(self.duration_ms, 1),
            "tokens": self.tokens,
            "response": self.response,
            "error": self.error,
            "job_id": self.job_id,
        }


class ResponseParser:
    """
    Converts raw subprocess output into a clean ExecutionResult.

    Handles:
      • ANSI escape codes (colour from interactive TTY bleeds)
      • <thinking> blocks that some model modes emit
      • Optional token-usage lines the CLI may append
      • Non-zero exit codes → failure
    """

    def __init__(self, default_model: str = "claude-sonnet") -> None:
        self._default_model = default_model

    # ------------------------------------------------------------------ #
    # Public                                                               #
    # ------------------------------------------------------------------ #

    def parse(
        self,
        stdout: str,
        stderr: str,
        returncode: int,
        duration_ms: float,
        model: str = "",
        job_id: str = "",
    ) -> ExecutionResult:
        model = model or self._default_model
        success = returncode == 0 and not self._is_auth_error(stdout, stderr)

        if not success:
            error_msg = self._extract_error(stdout, stderr, returncode)
            return ExecutionResult(
                success=False,
                model=model,
                duration_ms=duration_ms,
                tokens=0,
                response="",
                error=error_msg,
                raw_stdout=stdout,
                raw_stderr=stderr,
                job_id=job_id,
            )

        cleaned = self._clean(stdout)
        tokens  = self._extract_tokens(stdout, stderr)

        return ExecutionResult(
            success=True,
            model=model,
            duration_ms=duration_ms,
            tokens=tokens,
            response=cleaned,
            error=None,
            raw_stdout=stdout,
            raw_stderr=stderr,
            job_id=job_id,
        )

    def parse_stream_chunk(self, line: str) -> str:
        """Strip ANSI / thinking tags from a single streaming line."""
        return self._clean(line)

    # ------------------------------------------------------------------ #
    # Internal helpers                                                     #
    # ------------------------------------------------------------------ #

    def _clean(self, text: str) -> str:
        text = _ANSI_RE.sub("", text)
        text = _THINKING_RE.sub("", text)
        return text.strip()

    def _extract_tokens(self, stdout: str, stderr: str) -> int:
        for src in (stdout, stderr):
            m = _TOKEN_RE.search(src)
            if m:
                try:
                    return int(m.group(1)) + int(m.group(2))
                except ValueError:
                    pass
        # Rough estimate: ~4 chars per token
        return max(1, len(stdout) // 4)

    def _extract_error(self, stdout: str, stderr: str, rc: int) -> str:
        combined = (stderr or stdout or "").strip()
        combined = _ANSI_RE.sub("", combined)
        if combined:
            return combined[:500]
        return f"Claude CLI exited with code {rc}"

    @staticmethod
    def _is_auth_error(stdout: str, stderr: str) -> bool:
        auth_signals = (
            "not logged in",
            "authentication required",
            "please run: claude login",
            "session expired",
            "unauthorized",
        )
        combined = (stdout + stderr).lower()
        return any(sig in combined for sig in auth_signals)
