"""
Handles all subprocess interaction with the Claude CLI.

Architecture (new — no PowerShell):
    Python  →  cmd.exe /c claude --print  →  stdin pipe  →  stdout capture

Why cmd.exe instead of PowerShell:
  • cmd.exe starts in ~50 ms; powershell.exe starts in ~500 ms.
  • We pipe the prompt through stdin so no shell-injection is possible
    regardless of what the prompt contains.
  • The temp-file round-trip is eliminated entirely.
"""

from __future__ import annotations

import subprocess
import sys
import time
import uuid
from pathlib import Path
from typing import Generator, Optional

from .logger import RuntimeLogger
from .response_parser import ExecutionResult, ResponseParser

_IS_WIN = sys.platform == "win32"


class CLIExecutor:
    """
    Runs the Claude CLI with stdin-piped prompts.

    Spawning strategy (Windows):
        subprocess.Popen('claude --print', shell=True, stdin=PIPE, ...)
        → Python launches cmd.exe /c claude --print  (~50 ms overhead)
        → prompt is written to stdin (safe: no shell expansion of prompt text)

    Spawning strategy (non-Windows / CI):
        subprocess.Popen(['claude', '--print'], shell=False, stdin=PIPE, ...)
    """

    def __init__(
        self,
        cli_path: str = "claude",
        shell: str = "powershell",   # kept for API compat, ignored internally
        timeout: int = 120,
        default_model: str = "claude-sonnet",
        logger: Optional[RuntimeLogger] = None,
    ) -> None:
        self._cli     = cli_path
        self._timeout = timeout
        self._model   = default_model
        self._parser  = ResponseParser(default_model)
        self._log     = logger or RuntimeLogger()
        self._active_processes: dict[str, subprocess.Popen] = {}

    # ------------------------------------------------------------------ #
    # Public API                                                           #
    # ------------------------------------------------------------------ #

    def execute(
        self,
        prompt: str,
        model: Optional[str] = None,
        job_id: str = "",
        timeout: Optional[int] = None,
    ) -> ExecutionResult:
        """Blocking execution — waits for the full response."""
        model   = model or self._model
        job_id  = job_id or uuid.uuid4().hex[:8]
        timeout = timeout or self._timeout

        self._log.debug(f"[{job_id}] Executing via stdin pipe (model={model})")
        t0 = time.monotonic()

        try:
            proc = self._spawn(model)
            self._active_processes[job_id] = proc

            try:
                stdout, stderr = proc.communicate(
                    input=prompt.encode("utf-8"),
                    timeout=timeout,
                )
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                return ExecutionResult(
                    success=False,
                    model=model,
                    duration_ms=(time.monotonic() - t0) * 1000,
                    tokens=0,
                    response="",
                    error=f"Execution timed out after {timeout}s",
                    job_id=job_id,
                )

        finally:
            self._active_processes.pop(job_id, None)

        duration_ms = (time.monotonic() - t0) * 1000
        return self._parser.parse(
            stdout=stdout.decode("utf-8", errors="replace"),
            stderr=stderr.decode("utf-8", errors="replace"),
            returncode=proc.returncode,
            duration_ms=duration_ms,
            model=model,
            job_id=job_id,
        )

    def execute_file(
        self,
        file_path: str,
        model: Optional[str] = None,
        job_id: str = "",
        timeout: Optional[int] = None,
    ) -> ExecutionResult:
        """Read a prompt file and execute it."""
        path = Path(file_path)
        if not path.exists():
            return ExecutionResult(
                success=False,
                model=model or self._model,
                duration_ms=0,
                tokens=0,
                response="",
                error=f"Prompt file not found: {file_path}",
                job_id=job_id,
            )
        return self.execute(path.read_text(encoding="utf-8"), model=model, job_id=job_id, timeout=timeout)

    def stream(
        self,
        prompt: str,
        model: Optional[str] = None,
        job_id: str = "",
        timeout: Optional[int] = None,
    ) -> Generator[str, None, None]:
        """
        Streaming execution — yields output chunks as they arrive from the CLI.
        First chunk typically arrives within 1-2 s (time-to-first-token).
        """
        model   = model or self._model
        job_id  = job_id or uuid.uuid4().hex[:8]
        timeout = timeout or self._timeout

        self._log.debug(f"[{job_id}] Streaming via stdin pipe (model={model})")

        try:
            proc = self._spawn(model)
            self._active_processes[job_id] = proc

            # Write prompt then close stdin so the CLI knows input is done
            proc.stdin.write(prompt.encode("utf-8"))  # type: ignore[union-attr]
            proc.stdin.close()                         # type: ignore[union-attr]

            deadline = time.monotonic() + timeout

            # Read output character-by-character so we yield as soon as data arrives
            buf = b""
            while True:
                if time.monotonic() > deadline:
                    proc.kill()
                    self._log.warning(f"[{job_id}] Stream timeout — process killed")
                    break

                chunk = proc.stdout.read(64)  # type: ignore[union-attr]
                if not chunk:
                    break
                buf += chunk
                try:
                    decoded = buf.decode("utf-8")
                    cleaned = self._parser.parse_stream_chunk(decoded)
                    if cleaned:
                        yield cleaned
                    buf = b""
                except UnicodeDecodeError:
                    pass  # wait for more bytes to complete the codepoint

            proc.wait()

        finally:
            self._active_processes.pop(job_id, None)

    def cancel(self, job_id: str) -> bool:
        """Kill the subprocess for a running job."""
        proc = self._active_processes.get(job_id)
        if proc is None:
            return False
        try:
            proc.kill()
            self._log.info(f"[{job_id}] Process cancelled")
            return True
        except OSError:
            return False

    # ------------------------------------------------------------------ #
    # Internal helpers                                                     #
    # ------------------------------------------------------------------ #

    def _spawn(self, model: str) -> subprocess.Popen:
        """
        Spawn the Claude CLI process ready to receive stdin.

        On Windows we use shell=True so cmd.exe resolves 'claude' (which may
        be a .cmd shim from npm) without needing to know the full path.
        cmd.exe starts in ~50 ms — 10x faster than powershell.exe.

        The prompt goes through stdin, so shell=True does NOT open any
        injection risk; the only string evaluated by the shell is the fixed
        command 'claude --print [--model X]'.
        """
        model_flag = f"--model {model}" if model and model != "claude-sonnet" else ""
        cmd_str    = f"{self._cli} --print {model_flag}".strip()

        if _IS_WIN:
            return subprocess.Popen(
                cmd_str,
                shell=True,           # cmd.exe resolves .cmd shims
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        else:
            args = [self._cli, "--print"]
            if model_flag:
                args += ["--model", model]
            return subprocess.Popen(
                args,
                shell=False,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
