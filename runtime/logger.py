"""
Structured logger for the Claude CLI Runtime.
Writes to both a rotating file (logs/) and the console.
"""

from __future__ import annotations

import logging
import os
import time
from datetime import datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional


_LOG_FORMAT = "%(asctime)s  [%(levelname)-8s]  %(name)s — %(message)s"
_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


class RuntimeLogger:
    """
    Thin wrapper around the stdlib `logging` module.

    Provides:
      • File handler  — rotating, max 10 MB per file, 5 backups kept
      • Console handler — INFO+ in dev, WARNING+ when quiet=True
      • Helpers for structured request / response records
    """

    def __init__(
        self,
        name: str = "claude.runtime",
        log_dir: str = "logs",
        level: str = "INFO",
        enabled: bool = True,
    ) -> None:
        self.enabled = enabled
        self._log_dir = Path(log_dir)
        self._log_dir.mkdir(parents=True, exist_ok=True)

        self._logger = logging.getLogger(name)
        self._logger.setLevel(getattr(logging, level.upper(), logging.INFO))
        self._logger.propagate = False

        if not self._logger.handlers:
            self._add_file_handler()
            self._add_console_handler()

    # ------------------------------------------------------------------ #
    # Handler setup                                                        #
    # ------------------------------------------------------------------ #

    def _add_file_handler(self) -> None:
        log_path = self._log_dir / f"runtime_{datetime.now().strftime('%Y%m%d')}.log"
        fh = RotatingFileHandler(
            log_path, maxBytes=10 * 1024 * 1024, backupCount=5, encoding="utf-8"
        )
        fh.setFormatter(logging.Formatter(_LOG_FORMAT, _DATE_FORMAT))
        fh.setLevel(logging.DEBUG)
        self._logger.addHandler(fh)

    def _add_console_handler(self) -> None:
        ch = logging.StreamHandler()
        ch.setFormatter(logging.Formatter(_LOG_FORMAT, _DATE_FORMAT))
        ch.setLevel(logging.INFO)
        self._logger.addHandler(ch)

    # ------------------------------------------------------------------ #
    # Core log methods                                                     #
    # ------------------------------------------------------------------ #

    def debug(self, msg: str, **kw: object) -> None:
        if self.enabled:
            self._logger.debug(msg, extra=kw or None)

    def info(self, msg: str, **kw: object) -> None:
        if self.enabled:
            self._logger.info(msg, extra=kw or None)

    def warning(self, msg: str, **kw: object) -> None:
        if self.enabled:
            self._logger.warning(msg, extra=kw or None)

    def error(self, msg: str, **kw: object) -> None:
        if self.enabled:
            self._logger.error(msg, extra=kw or None)

    def critical(self, msg: str, **kw: object) -> None:
        if self.enabled:
            self._logger.critical(msg, extra=kw or None)

    # ------------------------------------------------------------------ #
    # Structured helpers                                                   #
    # ------------------------------------------------------------------ #

    def log_request(
        self,
        job_id: str,
        agent_name: str,
        prompt_size: int,
        model: str,
        stream: bool,
    ) -> None:
        self.info(
            f"REQUEST  job={job_id}  agent={agent_name!r}  "
            f"prompt_chars={prompt_size}  model={model}  stream={stream}"
        )

    def log_response(
        self,
        job_id: str,
        agent_name: str,
        status: str,
        duration_ms: float,
        response_size: int,
        error: Optional[str] = None,
    ) -> None:
        if error:
            self.error(
                f"RESPONSE job={job_id}  agent={agent_name!r}  "
                f"status={status}  duration={duration_ms:.0f}ms  error={error!r}"
            )
        else:
            self.info(
                f"RESPONSE job={job_id}  agent={agent_name!r}  "
                f"status={status}  duration={duration_ms:.0f}ms  "
                f"response_chars={response_size}"
            )

    def log_health(self, report: dict) -> None:
        status = report.get("status", "unknown")
        latency = report.get("latency_ms", -1)
        self.info(f"HEALTH   status={status}  latency={latency:.0f}ms  {report}")
