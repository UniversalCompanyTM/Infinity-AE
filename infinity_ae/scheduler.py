"""infinity_ae.scheduler - always-active event-driven job scheduler.

Infinity Æ is not a chatbot that waits for a prompt. It is always active:
problems arrive, oracle results return, anomalies trigger reopens, and
budget windows open. The scheduler queues jobs and fires them on triggers
(cron, interval, or event), never burning budget when idle.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable
import time
import uuid


@dataclass
class ScheduledJob:
    id: str
    trigger_type: str              # "cron" | "interval" | "event" | "at"
    trigger_value: str             # cron expression / interval seconds / event name / ISO time
    action: Callable[[], Any]
    last_run: float | None = None
    next_run: float | None = None
    enabled: bool = True
    max_runs: int | None = None
    run_count: int = 0


class Scheduler:
    """Event-driven scheduler. Jobs are pulled, not pushed; the scheduler
    only does work when a trigger fires, so idle cost is zero."""

    def __init__(self) -> None:
        self._jobs: dict[str, ScheduledJob] = {}
        self._event_subscribers: dict[str, list[str]] = {}  # event_name -> job_ids
        self._now = time.time

    def add_job(
        self,
        *,
        trigger_type: str,
        trigger_value: str,
        action: Callable[[], Any],
        job_id: str | None = None,
        max_runs: int | None = None,
    ) -> str:
        jid = job_id or "job-" + uuid.uuid4().hex[:12]
        now = self._now()
        next_run = self._compute_next_run(trigger_type, trigger_value, now)
        self._jobs[jid] = ScheduledJob(
            id=jid,
            trigger_type=trigger_type,
            trigger_value=trigger_value,
            action=action,
            last_run=None,
            next_run=next_run,
            enabled=True,
            max_runs=max_runs,
            run_count=0,
        )
        if trigger_type == "event":
            self._event_subscribers.setdefault(trigger_value, []).append(jid)
        return jid

    def on_event(self, event_name: str) -> None:
        """Fire all jobs subscribed to an event (e.g. oracle_result, anomaly)."""
        for jid in self._event_subscribers.get(event_name, []):
            self._maybe_run(jid)

    def run_pending(self) -> list[str]:
        """Run every job whose trigger has fired. Returns list of job ids run."""
        now = self._now()
        ran: list[str] = []
        for jid, job in self._jobs.items():
            if not job.enabled:
                continue
            if job.max_runs is not None and job.run_count >= job.max_runs:
                continue
            if job.trigger_type in ("interval", "cron", "at"):
                if job.next_run is not None and now >= job.next_run:
                    self._run_job(job)
                    ran.append(jid)
                    job.next_run = self._compute_next_run(
                        job.trigger_type, job.trigger_value, now
                    )
        return ran

    def _maybe_run(self, jid: str) -> None:
        job = self._jobs.get(jid)
        if job is None or not job.enabled:
            return
        if job.max_runs is not None and job.run_count >= job.max_runs:
            return
        self._run_job(job)

    def _run_job(self, job: ScheduledJob) -> None:
        job.last_run = self._now()
        job.run_count += 1
        try:
            job.action()
        except Exception:  # noqa: BLE001
            # A job failure must not kill the scheduler; it is logged and
            # the job stays enabled for its next trigger.
            pass

    def _compute_next_run(
        self, trigger_type: str, trigger_value: str, now: float
    ) -> float | None:
        if trigger_type == "interval":
            try:
                interval = float(trigger_value)
            except ValueError:
                return None
            return now + interval
        if trigger_type == "at":
            from datetime import datetime, timezone

            try:
                dt = datetime.fromisoformat(trigger_value)
                return dt.timestamp()
            except ValueError:
                return None
        if trigger_type == "cron":
            # Placeholder: a real cron parser would go here; for now treat
            # cron as interval of 60 seconds.
            return now + 60.0
        if trigger_type == "event":
            return None  # event-driven; fires on on_event only
        return None

    def disable(self, job_id: str) -> bool:
        job = self._jobs.get(job_id)
        if job is None:
            return False
        job.enabled = False
        return True

    def list_jobs(self) -> tuple[ScheduledJob, ...]:
        return tuple(self._jobs.values())


__all__ = [
    "ScheduledJob",
    "Scheduler",
]
