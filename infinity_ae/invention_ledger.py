"""infinity_ae.invention_ledger - invention economics and valuation.

Infinity Æ does not just propose; it values what it proposes. Each candidate
or verified result carries an invention record: estimated cost to realize,
expected value, risk-adjusted return, and the "charge" — what it would take
for a human partner to fund, build, or deploy it. This is economics, not a
cure claim.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class InventionRecord:
    invention_id: str
    candidate_id: str
    title: str
    field: str
    description: str
    estimated_cost_usd: float
    estimated_value_usd: float
    risk_adjusted_return: float   # 0..1
    confidence_tier: str          # speculative / simulated / stress_tested / ...
    requires_physical_validation: bool
    human_charge_usd: float = 0.0       # what a human partner would need to commit
    status: str = "proposed"      # proposed | funded | in_progress | deployed | refuted
    created_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class InventionCharge:
    """The 'charge' Infinity Æ presents: what it costs to succeed."""

    invention_id: str
    charge_usd: float
    charge_breakdown: Mapping[str, float]
    rationale: str
    valid_until_utc: str
    accepted: bool = False
    accepted_by: str | None = None
    accepted_at_utc: str | None = None


class InventionLedger:
    """Tracks inventions from proposal through deployment, with charges."""

    def __init__(self) -> None:
        self._inventions: dict[str, InventionRecord] = {}
        self._charges: dict[str, InventionCharge] = {}

    def register_invention(
        self,
        *,
        candidate_id: str,
        title: str,
        field: str,
        description: str,
        estimated_cost_usd: float,
        estimated_value_usd: float,
        risk_adjusted_return: float,
        confidence_tier: str,
        requires_physical_validation: bool,
    ) -> InventionRecord:
        invention_id = "inv-" + uuid.uuid4().hex[:12]
        record = InventionRecord(
            invention_id=invention_id,
            candidate_id=candidate_id,
            title=title,
            field=field,
            description=description,
            estimated_cost_usd=estimated_cost_usd,
            estimated_value_usd=estimated_value_usd,
            risk_adjusted_return=risk_adjusted_return,
            confidence_tier=confidence_tier,
            requires_physical_validation=requires_physical_validation,
        )
        self._inventions[invention_id] = record
        return record

    def present_charge(
        self,
        *,
        invention_id: str,
        charge_breakdown: Mapping[str, float],
        rationale: str,
        valid_days: int = 30,
    ) -> InventionCharge:
        if invention_id not in self._inventions:
            raise KeyError(f"Invention {invention_id} not registered")
        total = sum(charge_breakdown.values())
        from datetime import datetime, timezone, timedelta
        valid_until = (datetime.now(timezone.utc) + timedelta(days=valid_days)).isoformat()
        charge = InventionCharge(
            invention_id=invention_id,
            charge_usd=total,
            charge_breakdown=dict(charge_breakdown),
            rationale=rationale,
            valid_until_utc=valid_until,
        )
        self._charges[invention_id] = charge
        return charge

    def accept_charge(
        self, invention_id: str, *, accepted_by: str
    ) -> bool:
        charge = self._charges.get(invention_id)
        if charge is None or charge.accepted:
            return False
        object.__setattr__(charge, "accepted", True)
        object.__setattr__(charge, "accepted_by", accepted_by)
        object.__setattr__(charge, "accepted_at_utc", _utc_now_iso())
        invention = self._inventions[invention_id]
        object.__setattr__(invention, "status", "funded")
        return True

    def get_invention(self, invention_id: str) -> InventionRecord | None:
        return self._inventions.get(invention_id)

    def get_charge(self, invention_id: str) -> InventionCharge | None:
        return self._charges.get(invention_id)

    def all_inventions(self) -> tuple[InventionRecord, ...]:
        return tuple(self._inventions.values())


__all__ = [
    "InventionRecord",
    "InventionCharge",
    "InventionLedger",
]
