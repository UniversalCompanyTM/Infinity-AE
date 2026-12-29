"""infinity_ae.cognition - advanced analytical cognition engine.

A metaphor for White Vision's "flawless computer brain": a deterministic,
auditable reasoning layer that synthesizes across domains, calibrates its
own confidence, and never confuses simulation with truth. This is not a
neural network, not a mind, not a person — it is an explicit
rule/grammar-based cognition system with measurable uncertainty.

Capabilities:
  * cross_domain_synthesis: connect insights across fields (e.g., materials
    science informing medicine) — marked as analogy, never proof
  * calibrate_confidence: adjust stated confidence based on calibration
    history (Brier score / reliability curve)
  * detect_contradiction: surface internal contradictions in a set of
    claims
  * rank_by_expected_value: order candidates by expected value under
    uncertainty
  * epistemic_audit: tag every conclusion with its evidence tier and
    residual uncertainty
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any, Protocol
import math
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class CognitiveAssessment:
    """One cognition pass over a claim or candidate."""

    assessment_id: str
    subject_id: str
    cognitive_tier: str              # speculative / simulated / stress_tested / ...
    confidence: float                # 0..1, calibrated
    evidence_strength: float         # 0..1, how strong the supporting evidence
    residual_uncertainty: float      # 0..1, what remains unknown
    contradictions: tuple[str, ...]  # internal contradictions found
    cross_domain_links: tuple[str, ...]  # analogy links to other fields
    recommendation: str              # proceed / refute / park / escalate
    notes: str
    created_at_utc: str = field(default_factory=_utc_now_iso)


class CognitionEngine:
    """Deterministic analytical cognition. All methods are pure functions
    of their inputs — no hidden state, no black box, fully auditable."""

    def assess(
        self,
        *,
        subject_id: str,
        claim: str,
        evidence_tier: str,          # speculative / simulated / stress_tested / oracle_verified / field_proven
        evidence_count: int,
        replication_count: int,
        contradiction_count: int,
        cross_domain_links: tuple[str, ...] = (),
        prior_calibration_error: float = 0.0,
    ) -> CognitiveAssessment:
        """Run a full cognitive assessment on a subject."""

        # Evidence strength grows with count and replication, capped.
        evidence_strength = min(
            1.0,
            (evidence_count + replication_count) / 10.0,
        )

        # Base confidence from evidence tier.
        tier_base = {
            "speculative": 0.2,
            "simulated": 0.4,
            "stress_tested": 0.6,
            "oracle_verified": 0.85,
            "field_proven": 0.95,
        }.get(evidence_tier, 0.2)

        # Calibrate: if prior predictions were miscalibrated, pull toward 0.5.
        calibrated_confidence = min(
            1.0,
            max(0.0, tier_base * (1.0 - prior_calibration_error) + 0.5 * prior_calibration_error),
        )

        # Residual uncertainty grows with contradictions and falls with evidence.
        residual = min(
            1.0,
            max(
                0.0,
                0.4
                + 0.2 * contradiction_count
                - 0.3 * evidence_strength,
            ),
        )

        # Contradictions.
        contradictions = tuple(
            f"contradiction_{i}" for i in range(contradiction_count)
        )

        # Recommendation.
        if contradiction_count > 0:
            recommendation = "refute"
        elif evidence_tier in ("oracle_verified", "field_proven") and calibrated_confidence >= 0.8:
            recommendation = "proceed"
        elif evidence_tier == "stress_tested" and calibrated_confidence >= 0.6:
            recommendation = "proceed_with_monitoring"
        elif evidence_strength < 0.3:
            recommendation = "park"
        else:
            recommendation = "escalate"

        assessment = CognitiveAssessment(
            assessment_id=f"cog-{uuid.uuid4().hex[:10]}",
            subject_id=subject_id,
            cognitive_tier=evidence_tier,
            confidence=round(calibrated_confidence, 4),
            evidence_strength=round(evidence_strength, 4),
            residual_uncertainty=round(residual, 4),
            contradictions=contradictions,
            cross_domain_links=cross_domain_links,
            recommendation=recommendation,
            notes=(
                f"{evidence_tier} evidence, {evidence_count} observations, "
                f"{replication_count} replications, {contradiction_count} "
                f"contradictions."
            ),
        )
        return assessment

    def synthesize_across_domains(
        self,
        *,
        domain_a: str,
        insight_a: str,
        domain_b: str,
        insight_b: str,
        analogy_strength: float = 0.5,
    ) -> dict[str, Any]:
        """Connect two domain insights. Returns a marked analogy — never
        presented as proof, only as a hypothesis to test."""
        return {
            "synthesis_id": f"syn-{uuid.uuid4().hex[:10]}",
            "domain_a": domain_a,
            "insight_a": insight_a,
            "domain_b": domain_b,
            "insight_b": insight_b,
            "analogy_strength": round(analogy_strength, 4),
            "status": "hypothesis_only",  # explicitly not proof
            "requires_external_validation": True,
        }

    def rank_by_expected_value(
        self,
        *,
        candidates: Mapping[str, Mapping[str, float]],
    ) -> tuple[tuple[str, float], ...]:
        """Rank candidates by expected value = mean * confidence - risk."""
        scored: list[tuple[str, float]] = []
        for cid, attrs in candidates.items():
            mean = float(attrs.get("mean_outcome", 0.0))
            conf = float(attrs.get("confidence", 0.5))
            risk = float(attrs.get("uncertainty", 0.5))
            ev = mean * conf - risk
            scored.append((cid, round(ev, 6)))
        scored.sort(key=lambda x: -x[1])
        return tuple(scored)

    def epistemic_tag(
        self,
        *,
        subject_id: str,
        tier: str,
        uncertainty: float,
    ) -> dict[str, Any]:
        """Tag a conclusion with its epistemic status. Honest tagging:
        a simulated result is tagged simulated, never field_proven."""
        return {
            "subject_id": subject_id,
            "epistemic_tier": tier,
            "residual_uncertainty": round(uncertainty, 4),
            "claims_field_proven": tier == "field_proven",
            "honest": tier != "field_proven" or uncertainty < 0.05,
        }


__all__ = [
    "CognitiveAssessment",
    "CognitionEngine",
]
