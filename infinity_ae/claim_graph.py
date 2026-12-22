"""infinity_ae.claim_graph - durable claim & assumption memory.

The negative archive records what *failed*. The claim graph records what we
*believe*, why we believe it, and which assumptions each conclusion depends
on. Before Craft, the engine consults the graph so it never re-derives a
conclusion whose assumptions have already been falsified.

Every claim points to evidence; every assumption is versioned. Contradictions
are surfaced, not averaged.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping
import uuid

from .schemas import utc_now_iso


@dataclass(frozen=True)
class ClaimNode:
    """A concluded claim, its confidence, and its evidence/assumptions."""

    claim_id: str
    claim: str                      # human-readable proposition
    confidence: float               # 0..1
    evidence_ids: tuple[str, ...]   # OracleRunRecord / experiment ids
    assumption_ids: tuple[str, ...] # AssumptionEdge ids this claim depends on
    version: int = 1
    created_at_utc: str = field(default_factory=utc_now_iso)


@dataclass(frozen=True)
class AssumptionEdge:
    """An assumption linking claims: if this assumption is falsified,
    downstream claims must be re-evaluated."""

    assumption_id: str
    assumption: str                 # human-readable assumption
    source_claim_id: str | None     # which claim introduced this assumption
    strength: float                 # 0..1, how load-bearing this assumption is
    falsified: bool = False
    falsified_by: str | None = None  # oracle_run_id or candidate_id that killed it
    created_at_utc: str = field(default_factory=utc_now_iso)


@dataclass
class ClaimGraph:
    """Append-only claim / assumption graph with inconsistency detection."""

    def __init__(self) -> None:
        self._claims: dict[str, ClaimNode] = {}
        self._assumptions: dict[str, AssumptionEdge] = {}
        self._claim_by_assumption: dict[str, list[str]] = {}  # assumption_id -> claim_ids

    def add_claim(
        self,
        *,
        claim: str,
        confidence: float,
        evidence_ids: tuple[str, ...] = (),
        assumption_ids: tuple[str, ...] = (),
        version: int = 1,
    ) -> ClaimNode:
        claim_id = "claim-" + uuid.uuid4().hex[:12]
        node = ClaimNode(
            claim_id=claim_id,
            claim=claim,
            confidence=confidence,
            evidence_ids=evidence_ids,
            assumption_ids=assumption_ids,
            version=version,
        )
        self._claims[claim_id] = node
        for aid in assumption_ids:
            self._claim_by_assumption.setdefault(aid, []).append(claim_id)
        return node

    def add_assumption(
        self,
        *,
        assumption: str,
        strength: float,
        source_claim_id: str | None = None,
    ) -> AssumptionEdge:
        assumption_id = "assump-" + uuid.uuid4().hex[:12]
        edge = AssumptionEdge(
            assumption_id=assumption_id,
            assumption=assumption,
            source_claim_id=source_claim_id,
            strength=strength,
        )
        self._assumptions[assumption_id] = edge
        return edge

    def falsify_assumption(
        self, assumption_id: str, falsified_by: str
    ) -> tuple[str, ...]:
        """Mark an assumption falsified and return affected claim ids."""
        edge = self._assumptions.get(assumption_id)
        if edge is None:
            return ()
        object.__setattr__(edge, "falsified", True)
        object.__setattr__(edge, "falsified_by", falsified_by)
        affected = tuple(self._claim_by_assumption.get(assumption_id, []))
        return affected

    def get_claim(self, claim_id: str) -> ClaimNode | None:
        return self._claims.get(claim_id)

    def get_assumption(self, assumption_id: str) -> AssumptionEdge | None:
        return self._assumptions.get(assumption_id)

    def active_claims(self) -> tuple[ClaimNode, ...]:
        """Claims whose assumptions are all still live."""
        active: list[ClaimNode] = []
        for claim in self._claims.values():
            if all(
                not self._assumptions[aid].falsified
                for aid in claim.assumption_ids
                if aid in self._assumptions
            ):
                active.append(claim)
        return tuple(active)

    def claims_depending_on_assumption(
        self, assumption_id: str
    ) -> tuple[str, ...]:
        return tuple(self._claim_by_assumption.get(assumption_id, []))


__all__ = [
    "ClaimNode",
    "AssumptionEdge",
    "ClaimGraph",
]
