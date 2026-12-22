"""infinity_ae.data_store - tiered data storage.

Research results are stored so humans can find and retrieve them. Access is
tiered: public results are discoverable; restricted results require
authorization; top-secret results (weaponry, sensitive dual-use) are sealed
with the highest classification - more secret than Area 51 - and are never
released without explicit human safety board sign-off.

Infinity Æ never fabricates access levels; it only enforces them.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping
import uuid


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


ACCESS_PUBLIC = "public"
ACCESS_RESTRICTED = "restricted"
ACCESS_TOP_SECRET = "top_secret"


@dataclass(frozen=True)
class DataRecord:
    record_id: str
    title: str
    content: Mapping
    access_level: str              # public | restricted | top_secret
    field: str
    classification_reason: str | None = None
    requires_safety_board: bool = False
    released: bool = False
    released_by: str | None = None
    released_at_utc: str | None = None
    created_at_utc: str = field(default_factory=_utc_now_iso)


class DataStore:
    """Append-only research data store with tiered access control."""

    def __init__(self) -> None:
        self._records: dict[str, DataRecord] = {}
        self._access_log: list[str] = []

    def store(
        self,
        *,
        title: str,
        content: Mapping,
        access_level: str = ACCESS_PUBLIC,
        field: str = "general",
        classification_reason: str | None = None,
        requires_safety_board: bool = False,
    ) -> DataRecord:
        record_id = "rec-" + uuid.uuid4().hex[:12]
        record = DataRecord(
            record_id=record_id,
            title=title,
            content=dict(content),
            access_level=access_level,
            field=field,
            classification_reason=classification_reason,
            requires_safety_board=requires_safety_board,
        )
        self._records[record_id] = record
        self._access_log.append(
            f"{_utc_now_iso()} STORED {record_id}: {title} "
            f"(access={access_level}, field={field})"
        )
        return record

    def retrieve(self, record_id: str, *, requester_clearance: str) -> DataRecord | None:
        record = self._records.get(record_id)
        if record is None:
            return None
        if not self._can_access(record.access_level, requester_clearance):
            self._access_log.append(
                f"{_utc_now_iso()} ACCESS_DENIED {record_id} by clearance={requester_clearance}"
            )
            return None
        self._access_log.append(
            f"{_utc_now_iso()} RETRIEVED {record_id} by clearance={requester_clearance}"
        )
        return record

    def _can_access(self, record_level: str, requester_clearance: str) -> bool:
        hierarchy = {ACCESS_PUBLIC: 0, ACCESS_RESTRICTED: 1, ACCESS_TOP_SECRET: 2}
        return hierarchy.get(requester_clearance, -1) >= hierarchy.get(record_level, 99)

    def release_top_secret(
        self,
        record_id: str,
        *,
        safety_board_name: str,
        authorization_phrase: str,
    ) -> bool:
        """Release a top-secret record only with safety board authorization."""
        record = self._records.get(record_id)
        if record is None:
            return False
        if record.access_level != ACCESS_TOP_SECRET:
            return False
        if not record.requires_safety_board:
            return False
        if authorization_phrase != "I authorize this bounded research step":
            return False
        object.__setattr__(record, "released", True)
        object.__setattr__(record, "released_by", safety_board_name)
        object.__setattr__(record, "released_at_utc", _utc_now_iso())
        self._access_log.append(
            f"{_utc_now_iso()} RELEASED_TOP_SECRET {record_id} by {safety_board_name}"
        )
        return True

    def list_public(self, field: str | None = None) -> tuple[DataRecord, ...]:
        records = [
            r for r in self._records.values()
            if r.access_level == ACCESS_PUBLIC and r.released
        ]
        if field:
            records = [r for r in records if r.field == field]
        return tuple(records)

    def list_accessible(self, requester_clearance: str) -> tuple[DataRecord, ...]:
        return tuple(
            r for r in self._records.values()
            if self._can_access(r.access_level, requester_clearance)
        )

    def audit_log(self) -> tuple[str, ...]:
        return tuple(self._access_log)


__all__ = [
    "DataRecord",
    "DataStore",
    "ACCESS_PUBLIC",
    "ACCESS_RESTRICTED",
    "ACCESS_TOP_SECRET",
]
