"""
ClaudeRuntime — main facade for all agent interactions.

Usage (minimal):
    from runtime import ClaudeRuntime

    rt = ClaudeRuntime()
    rt.connect()

    result = rt.execute(agent_name="MITRE Agent", prompt="Summarise MITRE ATT&CK T1566")
    print(result["response"])

    rt.disconnect()
"""

from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path
from typing import Callable, Generator, Optional

from .cli_executor    import CLIExecutor
from .health_monitor  import HealthMonitor
from .logger          import RuntimeLogger
from .queue_manager   import Job, JobStatus, QueueManager
from .session_manager import SessionManager

_DEFAULT_CONFIG = Path(__file__).parent.parent / "config" / "claude_runtime.json"


class ClaudeRuntime:
    """
    Singleton-friendly runtime that every agent must use.

    No agent should call PowerShell or the CLI directly — all requests
    go through this class so logging, queueing, retries, and session
    management are applied uniformly.

    Thread-safe:
      • `execute()` submits to the thread-pool queue — safe to call from
        multiple agent threads simultaneously.
      • `stream()` blocks the calling thread until completion.
      • Internal state is protected by `_lock`.
    """

    # Shared singleton (optional — callers can also instantiate directly)
    _instance:     Optional["ClaudeRuntime"] = None
    _instance_lock: threading.Lock           = threading.Lock()

    # ------------------------------------------------------------------ #
    # Construction                                                         #
    # ------------------------------------------------------------------ #

    def __init__(self, config_path: Optional[str] = None) -> None:
        self._cfg  = self._load_config(config_path or str(_DEFAULT_CONFIG))
        self._lock = threading.Lock()

        # Components
        self._log = RuntimeLogger(
            log_dir=self._cfg.get("log_dir", "logs"),
            level=self._cfg.get("log_level", "INFO"),
            enabled=self._cfg.get("logging", True),
        )
        self._session = SessionManager(
            cli_path=self._cfg["cli_path"],
            shell=self._resolve_shell(self._cfg["shell"]),
            check_interval=self._cfg.get("session_check_interval", 300),
            logger=self._log,
        )
        self._executor = CLIExecutor(
            cli_path=self._cfg["cli_path"],
            shell=self._cfg["shell"],
            timeout=self._cfg["timeout"],
            default_model=self._cfg["default_model"],
            logger=self._log,
        )
        self._queue = QueueManager(
            max_parallel_jobs=self._cfg["max_parallel_jobs"],
            max_queue_size=self._cfg.get("max_queue_size", 100),
        )
        self._health_monitor = HealthMonitor(
            session_manager=self._session,
            cli_path=self._cfg["cli_path"],
            shell=self.resolve_shell(self._cfg["shell"]),
            interval=self._cfg.get("health_check_interval", 60),
            logger=self._log,
            on_unhealthy=self._handle_unhealthy,
        )

        self._connected: bool = False
        self._log.info("ClaudeRuntime initialised.")

    # ------------------------------------------------------------------ #
    # Singleton helper                                                     #
    # ------------------------------------------------------------------ #

    @classmethod
    def get_instance(cls, config_path: Optional[str] = None) -> "ClaudeRuntime":
        """Return the shared singleton, creating it on first call."""
        if cls._instance is None:
            with cls._instance_lock:
                if cls._instance is None:
                    cls._instance = cls(config_path)
        return cls._instance

    # ------------------------------------------------------------------ #
    # Lifecycle                                                            #
    # ------------------------------------------------------------------ #

    def connect(self) -> dict:
        """
        Validate the CLI session and start background health monitoring.
        Must be called before `execute()`.
        """
        with self._lock:
            if self._connected:
                return {"status": "already_connected"}

            self._log.info("Connecting to Claude CLI…")
            report = self._health_monitor.check(force_session=True)

            if not report["cli_installed"]:
                raise RuntimeError("Claude CLI not found. Install it and ensure it is in PATH.")

            if not report["session_valid"]:
                raise RuntimeError(
                    f"Claude CLI session invalid ({report['session_state']}). "
                    "Re-authenticate with: claude login"
                )

            self._health_monitor.start_background()
            self._connected = True
            self._log.info(
                f"Connected. model={report['current_model'] or 'default'}  "
                f"version={report['cli_version']}  latency={report['latency_ms']:.0f}ms"
            )
            return report

    def disconnect(self) -> None:
        """Shut down the worker pool and background monitor."""
        with self._lock:
            if not self._connected:
                return
            self._health_monitor.stop_background()
            self._queue.shutdown(wait=True)
            self._connected = False
            self._log.info("ClaudeRuntime disconnected.")

    # ------------------------------------------------------------------ #
    # Execution API                                                        #
    # ------------------------------------------------------------------ #

    def execute(
        self,
        agent_name: str,
        prompt:     str,
        stream:     bool      = False,
        model:      str       = "",
        timeout:    Optional[int] = None,
    ) -> dict:
        """
        Execute a prompt and return a structured result dict.

        Enqueues the job on the thread pool, blocks until it completes,
        then returns the result.  Retries on transient failures.
        """
        self._require_connected()
        model   = model or self._cfg["default_model"]
        timeout = timeout or self._cfg["timeout"]
        retries = self._cfg.get("retry", 3)

        self._log.log_request(
            job_id="(pending)",
            agent_name=agent_name,
            prompt_size=len(prompt),
            model=model,
            stream=stream,
        )

        last_error: str = ""
        for attempt in range(1, retries + 1):
            def work_fn(job: Job) -> dict:
                return self._executor.execute(
                    prompt=prompt,
                    model=job.model or model,
                    job_id=job.job_id,
                    timeout=timeout,
                ).to_dict()

            job = self._queue.submit(
                agent_name=agent_name,
                prompt=prompt,
                work_fn=work_fn,
                stream=stream,
                model=model,
            )

            # Block until the future resolves
            assert job.future is not None
            result: dict = job.future.result()

            self._log.log_response(
                job_id=job.job_id,
                agent_name=agent_name,
                status="success" if result.get("success") else "error",
                duration_ms=result.get("duration_ms", 0),
                response_size=len(result.get("response", "")),
                error=result.get("error"),
            )

            if result.get("success"):
                result["job_id"] = job.job_id
                return result

            last_error = result.get("error", "Unknown error")
            if attempt < retries:
                delay = self._cfg.get("retry_delay", 2) * attempt
                self._log.warning(
                    f"Attempt {attempt}/{retries} failed: {last_error}. "
                    f"Retrying in {delay}s…"
                )
                time.sleep(delay)

        return {
            "success":  False,
            "model":    model,
            "duration": 0,
            "duration_ms": 0,
            "tokens":   0,
            "response": "",
            "error":    f"All {retries} attempts failed. Last: {last_error}",
            "job_id":   "",
        }

    def execute_file(
        self,
        agent_name: str,
        file_path:  str,
        model:      str = "",
        timeout:    Optional[int] = None,
    ) -> dict:
        """Read a prompt from a file and execute it."""
        path = Path(file_path)
        if not path.exists():
            return {
                "success": False, "model": model, "duration": 0,
                "duration_ms": 0, "tokens": 0, "response": "",
                "error": f"Prompt file not found: {file_path}",
            }
        prompt = path.read_text(encoding="utf-8")
        return self.execute(agent_name=agent_name, prompt=prompt, model=model, timeout=timeout)

    def stream(
        self,
        agent_name: str,
        prompt:     str,
        callback:   Optional[Callable[[str], None]] = None,
        model:      str = "",
        timeout:    Optional[int] = None,
    ) -> Generator[str, None, None]:
        """
        Streaming execution — yields chunks as they arrive from the CLI.
        Optionally calls `callback(chunk)` for each chunk (useful for WebSocket push).
        """
        self._require_connected()
        model   = model or self._cfg["default_model"]
        timeout = timeout or self._cfg["timeout"]

        self._log.log_request(
            job_id="stream",
            agent_name=agent_name,
            prompt_size=len(prompt),
            model=model,
            stream=True,
        )

        for chunk in self._executor.stream(prompt=prompt, model=model, timeout=timeout):
            if callback:
                callback(chunk)
            yield chunk

    # ------------------------------------------------------------------ #
    # Job management                                                       #
    # ------------------------------------------------------------------ #

    def cancel(self, job_id: str) -> dict:
        """Cancel a queued or running job."""
        cancelled = self._queue.cancel(job_id)
        if cancelled:
            self._executor.cancel(job_id)
        return {
            "job_id":    job_id,
            "cancelled": cancelled,
        }

    def queue(self) -> list[dict]:
        """Return a serialisable snapshot of all jobs."""
        return self._queue.snapshot()

    def queue_stats(self) -> dict:
        """Return job counts by status."""
        return self._queue.stats()

    def clear_queue(self) -> dict:
        """Cancel all pending (QUEUED) jobs."""
        count = self._queue.clear_queue()
        self._log.info(f"Queue cleared — {count} jobs cancelled.")
        return {"cancelled": count}

    def get_job(self, job_id: str) -> Optional[dict]:
        """Retrieve a job by ID."""
        job = self._queue.get_job(job_id)
        if job is None:
            return None
        return {
            "job_id":       job.job_id,
            "agent_name":   job.agent_name,
            "status":       job.status.value,
            "model":        job.model,
            "stream":       job.stream,
            "created_at":   job.created_at.isoformat(),
            "started_at":   job.started_at.isoformat()   if job.started_at   else None,
            "completed_at": job.completed_at.isoformat() if job.completed_at else None,
            "error":        job.error,
            "result":       job.result,
        }

    # ------------------------------------------------------------------ #
    # Health                                                               #
    # ------------------------------------------------------------------ #

    def health(self, force: bool = False) -> dict:
        """
        Return a health report.
        Uses cached result unless `force=True`.
        """
        if force or not self._health_monitor.last_report:
            return self._health_monitor.check(force_session=force)
        return self._health_monitor.last_report

    # ------------------------------------------------------------------ #
    # Context manager support                                              #
    # ------------------------------------------------------------------ #

    def __enter__(self) -> "ClaudeRuntime":
        self.connect()
        return self

    def __exit__(self, *_: object) -> None:
        self.disconnect()

    # ------------------------------------------------------------------ #
    # Internal helpers                                                     #
    # ------------------------------------------------------------------ #

    def _require_connected(self) -> None:
        if not self._connected:
            raise RuntimeError(
                "ClaudeRuntime is not connected. Call connect() first."
            )

    def _handle_unhealthy(self, report: dict) -> None:
        self._log.warning(
            f"Health degraded: {report.get('details', 'unknown reason')}"
        )

    @staticmethod
    def _load_config(path: str) -> dict:
        try:
            with open(path, encoding="utf-8") as f:
                cfg = json.load(f)
        except FileNotFoundError:
            cfg = {}
        # Apply defaults for any missing keys
        defaults = {
            "cli_path":              "claude",
            "shell":                 "powershell",
            "timeout":               120,
            "max_parallel_jobs":     5,
            "retry":                 3,
            "retry_delay":           2,
            "stream":                True,
            "default_model":         "claude-sonnet",
            "logging":               True,
            "log_level":             "INFO",
            "log_dir":               "logs",
            "session_check_interval": 300,
            "health_check_interval": 60,
            "max_queue_size":        100,
        }
        for k, v in defaults.items():
            cfg.setdefault(k, v)
        return cfg

    @staticmethod
    def _resolve_shell(shell: str) -> str:
        name = shell.lower().strip()
        if name in ("powershell", "powershell.exe"):
            return "powershell.exe"
        if name in ("pwsh", "pwsh.exe"):
            return "pwsh.exe"
        return shell

    # Expose as both instance and static method
    resolve_shell = staticmethod(_resolve_shell.__func__)  # type: ignore[attr-defined]
