"""infinity_ae.live - real-time event bus for watching Infinity Æ work.

Every stage transition, crafted candidate, simulation elimination,
falsification, quality check, debate, and archive is emitted as a structured
event in real time. Subscribers can be:
  * in-memory callbacks (terminal / notebook)
  * JSON-lines log files (replay later)
  * the local live server (browser dashboard via Server-Sent Events)

This is the observability backbone. Nothing is hidden — if Æ did it, there
is an event for it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Mapping
import json
import threading
import uuid


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class AEvent:
    """One real-time event emitted by Æ."""

    event_id: str
    run_id: str
    seq: int
    kind: str                     # run_started | stage | craft | simulate | ...
    message: str
    data: Mapping[str, Any] = field(default_factory=dict)
    timestamp_utc: str = field(default_factory=_utc_now_iso)

    def to_json(self) -> str:
        return json.dumps(
            {
                "event_id": self.event_id,
                "run_id": self.run_id,
                "seq": self.seq,
                "kind": self.kind,
                "message": self.message,
                "data": dict(self.data),
                "timestamp_utc": self.timestamp_utc,
            },
            ensure_ascii=False,
        )


EventSubscriber = Callable[[AEvent], None]


class EventBus:
    """Thread-safe fan-out of Æ events to subscribers."""

    def __init__(self) -> None:
        self._subscribers: list[EventSubscriber] = []
        self._events: list[AEvent] = []
        self._seq: dict[str, int] = {}
        self._lock = threading.RLock()

    def subscribe(self, fn: EventSubscriber) -> Callable[[], None]:
        """Subscribe to events. Returns an unsubscribe function."""
        with self._lock:
            self._subscribers.append(fn)

        def _unsubscribe() -> None:
            with self._lock:
                if fn in self._subscribers:
                    self._subscribers.remove(fn)

        return _unsubscribe

    def emit(
        self,
        *,
        run_id: str,
        kind: str,
        message: str,
        data: Mapping[str, Any] | None = None,
    ) -> AEvent:
        with self._lock:
            seq = self._seq.get(run_id, 0) + 1
            self._seq[run_id] = seq
            event = AEvent(
                event_id=f"evt-{uuid.uuid4().hex[:10]}",
                run_id=run_id,
                seq=seq,
                kind=kind,
                message=message,
                data=dict(data or {}),
            )
            self._events.append(event)
            subscribers = list(self._subscribers)
        for fn in subscribers:
            try:
                fn(event)
            except Exception:  # noqa: BLE001
                # A broken subscriber must never stop Æ.
                pass
        return event

    def events(self, run_id: str | None = None) -> tuple[AEvent, ...]:
        with self._lock:
            if run_id is None:
                return tuple(self._events)
            return tuple(e for e in self._events if e.run_id == run_id)

    def tail(self, n: int = 50, run_id: str | None = None) -> tuple[AEvent, ...]:
        evs = self.events(run_id)
        return evs[-n:] if n > 0 else ()

    def clear(self) -> None:
        with self._lock:
            self._events.clear()
            self._seq.clear()


def json_lines_writer(path: str) -> EventSubscriber:
    """Return a subscriber that appends every event to a JSON-lines file."""
    def _write(event: AEvent) -> None:
        with open(path, "a", encoding="utf-8") as f:
            f.write(event.to_json() + "\n")
    return _write


def terminal_printer(*, show_data: bool = False) -> EventSubscriber:
    """Return a subscriber that prints events live to the terminal."""
    def _print(event: AEvent) -> None:
        line = f"[{event.seq:03d}] {event.kind:16s} {event.message}"
        if show_data and event.data:
            line += "  " + json.dumps(event.data, ensure_ascii=False)
        print(line, flush=True)
    return _print


__all__ = [
    "AEvent",
    "EventBus",
    "EventSubscriber",
    "json_lines_writer",
    "terminal_printer",
]
