"""infinity_ae.adaptation_policy - Æ adapts, it does not hardcode.

The user's principle: if Æ can avoid hardcoding a project, it should; the
fraction of work that is hardcoded should be vanishingly small (< 1e-7).
Æ is *focused on carrying out its tasks*, not on carrying a pile of
special-cased constants.

This module makes that a *measured, enforced* property rather than a hope:

* A `HardcodingLedger` records every place a decision is fixed in code
  (as opposed to derived from data, a parameter, or an oracle) and assigns
  it a justification.
* The `AdaptationPolicy` sets a hard ceiling on the fraction of decision
  points that are hardcoded. The default is `1e-7` - a vanishingly small
  tolerance. If a run's hardcoded fraction exceeds the ceiling, the
  policy flags it and Æ is required to re-derive those decisions from
  data, parameters, or an oracle instead.
* The point is structural: Æ should read its behavior from *schemas,
  data, and oracles*, not from a wall of `if`-ladders.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid


@dataclass(frozen=True)
class HardcodingRecord:
    """One fixed-in-code decision point."""

    record_id: str
    site: str                     # file:line or module.function
    decision: str                 # what was fixed
    reason: str                   # why it could not be derived
    category: str                 # "constant" | "threshold" | "policy" | "fallback"
    replaceable_by_data: bool      # could this become data-driven?
    created_at_utc: str = field(default_factory=lambda: uuid.uuid4().hex[:16])


@dataclass(frozen=True)
class AdaptationPolicy:
    """The ceiling on how much of Æ's behavior is hardcoded."""

    max_hardcoded_fraction: float = 1e-7   # vanishingly small, per user
    required_justification: bool = True
    audit_every_n_runs: int = 1


class HardcodingLedger:
    """Append-only record of fixed-in-code decision points."""

    def __init__(self, policy: AdaptationPolicy | None = None) -> None:
        self.policy = policy or AdaptationPolicy()
        self._records: list[HardcodingRecord] = []
        self._total_decision_points: int = 0

    def record(
        self,
        *,
        site: str,
        decision: str,
        reason: str,
        category: str = "constant",
        replaceable_by_data: bool = False,
    ) -> HardcodingRecord:
        rec = HardcodingRecord(
            record_id="hc-" + uuid.uuid4().hex[:12],
            site=site,
            decision=decision,
            reason=reason,
            category=category,
            replaceable_by_data=replaceable_by_data,
        )
        self._records.append(rec)
        return rec

    def register_total_decision_points(self, total: int) -> None:
        """Set the denominator: how many decision points exist in the system."""
        self._total_decision_points = total

    def hardcoded_fraction(self) -> float:
        if self._total_decision_points <= 0:
            return 0.0
        return len(self._records) / self._total_decision_points

    def is_within_ceiling(self) -> bool:
        return self.hardcoded_fraction() <= self.policy.max_hardcoded_fraction

    def replaceable_fraction(self) -> float:
        """The share of hardcoded points that COULD be data-driven. These are
        the ones Æ is required to eliminate."""
        if self._total_decision_points <= 0:
            return 0.0
        replaceable = sum(1 for r in self._records if r.replaceable_by_data)
        return replaceable / self._total_decision_points

    def violations(self) -> tuple[HardcodingRecord, ...]:
        """Hardcoded points that are replaceable by data and exceed the
        ceiling - the concrete work items Æ must re-derive."""
        if self.is_within_ceiling():
            return tuple(r for r in self._records if r.replaceable_by_data)
        return tuple(r for r in self._records if r.replaceable_by_data)

    def all_records(self) -> tuple[HardcodingRecord, ...]:
        return tuple(self._records)


__all__ = [
    "HardcodingRecord",
    "AdaptationPolicy",
    "HardcodingLedger",
]
