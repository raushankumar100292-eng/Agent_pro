"""
Thread-safe job queue for the Claude CLI Runtime.

Each request becomes a Job with a unique ID.
A fixed-size worker-thread pool drains the queue concurrently
(bounded by `max_parallel_jobs`).
"""

from __future__ import annotations

import queue
import threading
import time
import uuid
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Callable, Dict, Optional


class JobStatus(Enum):
    QUEUED    = "queued"
    RUNNING   = "running"
    COMPLETED = "completed"
    FAILED    = "failed"
    CANCELLED = "cancelled"


@dataclass
class Job:
    job_id:      str
    agent_name:  str
    prompt:      str
    status:      JobStatus      = JobStatus.QUEUED
    stream:      bool           = False
    model:       str            = ""
    created_at:  datetime       = field(default_factory=lambda: datetime.now(timezone.utc))
    started_at:  Optional[datetime] = None
    completed_at: Optional[datetime] = None
    result:      Optional[dict] = None
    error:       Optional[str]  = None
    future:      Optional[Future] = field(default=None, repr=False, compare=False)


class QueueManager:
    """
    Manages a pool of worker threads and tracks every job lifecycle.

    Thread safety:
      • `_registry` (job store) is protected by `_registry_lock`.
      • `_pool` (ThreadPoolExecutor) is inherently thread-safe.
    """

    def __init__(
        self,
        max_parallel_jobs: int = 5,
        max_queue_size: int    = 100,
    ) -> None:
        self._max_parallel = max_parallel_jobs
        self._pool         = ThreadPoolExecutor(
            max_workers=max_parallel_jobs,
            thread_name_prefix="claude-worker",
        )
        self._registry:      Dict[str, Job] = {}
        self._registry_lock: threading.Lock = threading.Lock()
        self._queue_sem      = threading.Semaphore(max_queue_size)

    # ------------------------------------------------------------------ #
    # Public                                                               #
    # ------------------------------------------------------------------ #

    def submit(
        self,
        agent_name: str,
        prompt:     str,
        work_fn:    Callable[[Job], dict],
        stream:     bool = False,
        model:      str  = "",
    ) -> Job:
        """
        Enqueue a job and immediately schedule it on the thread pool.
        Returns the Job object (callers can poll `.status` or block on `.future`).
        """
        if not self._queue_sem.acquire(blocking=False):
            raise RuntimeError("Job queue is full — try again later.")

        job = Job(
            job_id=uuid.uuid4().hex,
            agent_name=agent_name,
            prompt=prompt,
            stream=stream,
            model=model,
        )

        with self._registry_lock:
            self._registry[job.job_id] = job

        future = self._pool.submit(self._run, job, work_fn)
        job.future = future
        return job

    def get_job(self, job_id: str) -> Optional[Job]:
        with self._registry_lock:
            return self._registry.get(job_id)

    def cancel(self, job_id: str) -> bool:
        """
        Attempt to cancel a queued or running job.
        Returns True if the job was found and cancellation was attempted.
        """
        job = self.get_job(job_id)
        if job is None:
            return False

        if job.status == JobStatus.QUEUED and job.future:
            cancelled = job.future.cancel()
            if cancelled:
                self._mark(job, JobStatus.CANCELLED, error="Cancelled by caller")
                self._queue_sem.release()
                return True

        # For RUNNING jobs the executor handles process-level kill externally.
        # We only flag the status here; CLIExecutor.cancel() kills the process.
        if job.status == JobStatus.RUNNING:
            self._mark(job, JobStatus.CANCELLED, error="Cancellation requested")
            return True

        return False

    def clear_queue(self) -> int:
        """
        Cancel all QUEUED (not yet started) jobs.
        Returns the number of jobs cancelled.
        """
        count = 0
        with self._registry_lock:
            for job in list(self._registry.values()):
                if job.status == JobStatus.QUEUED:
                    if job.future and job.future.cancel():
                        job.status = JobStatus.CANCELLED
                        job.error  = "Queue cleared"
                        self._queue_sem.release()
                        count += 1
        return count

    def snapshot(self) -> list[dict]:
        """Return a serialisable view of all known jobs."""
        with self._registry_lock:
            return [self._job_to_dict(j) for j in self._registry.values()]

    def stats(self) -> dict:
        with self._registry_lock:
            counts: Dict[str, int] = {}
            for j in self._registry.values():
                counts[j.status.value] = counts.get(j.status.value, 0) + 1
        return counts

    def shutdown(self, wait: bool = True) -> None:
        self._pool.shutdown(wait=wait, cancel_futures=True)

    # ------------------------------------------------------------------ #
    # Internal                                                             #
    # ------------------------------------------------------------------ #

    def _run(self, job: Job, work_fn: Callable[[Job], dict]) -> dict:
        """Worker entry point — executed inside the thread pool."""
        try:
            self._mark(job, JobStatus.RUNNING)
            job.started_at = datetime.now(timezone.utc)

            result = work_fn(job)

            job.result = result
            self._mark(
                job,
                JobStatus.COMPLETED if result.get("success") else JobStatus.FAILED,
                error=result.get("error"),
            )
            return result

        except Exception as exc:
            self._mark(job, JobStatus.FAILED, error=str(exc))
            return {
                "success": False, "model": job.model, "duration": 0,
                "tokens": 0, "response": "", "error": str(exc),
            }
        finally:
            job.completed_at = datetime.now(timezone.utc)
            self._queue_sem.release()

    def _mark(
        self,
        job:    Job,
        status: JobStatus,
        error:  Optional[str] = None,
    ) -> None:
        with self._registry_lock:
            job.status = status
            if error:
                job.error = error

    @staticmethod
    def _job_to_dict(job: Job) -> dict:
        return {
            "job_id":       job.job_id,
            "agent_name":   job.agent_name,
            "status":       job.status.value,
            "stream":       job.stream,
            "model":        job.model,
            "created_at":   job.created_at.isoformat(),
            "started_at":   job.started_at.isoformat()   if job.started_at   else None,
            "completed_at": job.completed_at.isoformat() if job.completed_at else None,
            "error":        job.error,
        }
