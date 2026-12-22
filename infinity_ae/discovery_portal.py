"""infinity_ae.discovery_portal - cross-field discovery engine.

Infinity Æ surveys all fields (medicine, engineering, agriculture, energy,
materials, formal math, and beyond) and identifies gaps: what has been
tried, what has failed, what has never been attempted, and where the
slowest clock is. It presents these as discovery opportunities, not answers.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class GapOpportunity:
    """A discovered gap: something missing or not yet discovered."""

    gap_id: str
    field: str
    domain: Domain | None
    title: str
    description: str
    why_missing: str               # what has prevented progress
    attempted_before: bool
    prior_failures: tuple[str, ...]  # negative archive refs
    potential_impact: str          # qualitative
    estimated_clock_speed: str     # fast / medium / slow
    confidence: float              # 0..1, how well we understand the gap
    suggested_first_step: str
    discovered_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class CrossFieldInsight:
    """An insight connecting two or more fields."""

    insight_id: str
    source_field: str
    target_field: str
    connection: str                # the isomorphism / analogy
    evidence_strength: float       # 0..1
    hypothesis: str                # testable, not proof
    discovered_at_utc: str = field(default_factory=_utc_now_iso)


class DiscoveryPortal:
    """Maintains a map of known work, failures, and gaps across fields."""

    def __init__(self) -> None:
        self._gaps: dict[str, GapOpportunity] = {}
        self._insights: dict[str, CrossFieldInsight] = {}
        self._known_failures: dict[str, tuple[str, ...]] = {}  # field -> failure refs

    def register_gap(
        self,
        *,
        field: str,
        title: str,
        description: str,
        why_missing: str,
        domain: Domain | None = None,
        attempted_before: bool = False,
        prior_failures: tuple[str, ...] = (),
        potential_impact: str = "unknown",
        estimated_clock_speed: str = "medium",
        confidence: float = 0.5,
        suggested_first_step: str = "survey the literature",
    ) -> GapOpportunity:
        gap_id = "gap-" + uuid.uuid4().hex[:12]
        gap = GapOpportunity(
            gap_id=gap_id,
            field=field,
            domain=domain,
            title=title,
            description=description,
            why_missing=why_missing,
            attempted_before=attempted_before,
            prior_failures=prior_failures,
            potential_impact=potential_impact,
            estimated_clock_speed=estimated_clock_speed,
            confidence=confidence,
            suggested_first_step=suggested_first_step,
        )
        self._gaps[gap_id] = gap
        return gap

    def register_insight(
        self,
        *,
        source_field: str,
        target_field: str,
        connection: str,
        evidence_strength: float,
        hypothesis: str,
    ) -> CrossFieldInsight:
        insight_id = "insight-" + uuid.uuid4().hex[:12]
        insight = CrossFieldInsight(
            insight_id=insight_id,
            source_field=source_field,
            target_field=target_field,
            connection=connection,
            evidence_strength=evidence_strength,
            hypothesis=hypothesis,
        )
        self._insights[insight_id] = insight
        return insight

    def record_failure(self, field: str, failure_ref: str) -> None:
        self._known_failures.setdefault(field, ())
        self._known_failures[field] = (*self._known_failures[field], failure_ref)

    def gaps_by_field(self, field: str) -> tuple[GapOpportunity, ...]:
        return tuple(g for g in self._gaps.values() if g.field == field)

    def all_gaps(self) -> tuple[GapOpportunity, ...]:
        return tuple(self._gaps.values())

    def all_insights(self) -> tuple[CrossFieldInsight, ...]:
        return tuple(self._insights.values())

    def get_gap(self, gap_id: str) -> GapOpportunity | None:
        return self._gaps.get(gap_id)


__all__ = [
    "GapOpportunity",
    "CrossFieldInsight",
    "DiscoveryPortal",
]
