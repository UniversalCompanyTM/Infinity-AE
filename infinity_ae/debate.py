"""infinity_ae.debate - multi-judge verification debate.

Verification is not a single stamp. It is a structured debate among
independent judges (adversarial critics, domain experts, formal provers,
and the human lead) who examine Infinity Æ's work, challenge assumptions,
and render judgment. Promotion requires consensus, not a single receipt.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class JudgePosition:
    judge_id: str
    judge_type: str           # "adversarial_critic", "domain_expert", "formal_prover", "human_lead"
    position: str             # "support", "oppose", "abstain", "require_more_evidence"
    reasoning: str
    evidence_refs: tuple[str, ...]
    confidence: float         # 0..1, how confident the judge is
    timestamp_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class DebateRound:
    round_id: str
    topic: str                # what is being debated (candidate, claim, tier promotion)
    positions: tuple[JudgePosition, ...]
    consensus: str            # "promote", "reject", "refine", "deadlock"
    winning_confidence: ConfidenceTier | None
    summary: str
    created_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class DebateVerdict:
    topic: str
    rounds: tuple[DebateRound, ...]
    final_consensus: str
    final_confidence: ConfidenceTier
    promoted: bool
    dissenting_opinions: tuple[str, ...]  # judge_ids who dissented
    verdict_utc: str = field(default_factory=_utc_now_iso)


class DebatePortal:
    """Conducts structured verification debates before any tier promotion."""

    def __init__(self) -> None:
        self._rounds: dict[str, DebateRound] = {}
        self._verdicts: dict[str, DebateVerdict] = {}

    def open_debate(
        self,
        *,
        topic: str,
        judge_positions: tuple[JudgePosition, ...],
    ) -> DebateRound:
        round_id = "debate-" + uuid.uuid4().hex[:12]
        consensus, winning_confidence = self._deliberate(judge_positions)
        round_obj = DebateRound(
            round_id=round_id,
            topic=topic,
            positions=judge_positions,
            consensus=consensus,
            winning_confidence=winning_confidence,
            summary=self._summarize(judge_positions, consensus),
        )
        self._rounds[round_id] = round_obj
        return round_obj

    def _deliberate(
        self, positions: tuple[JudgePosition, ...]
    ) -> tuple[str, ConfidenceTier | None]:
        from .schemas import ConfidenceTier

        supports = [p for p in positions if p.position == "support"]
        opposes = [p for p in positions if p.position == "oppose"]
        abstains = [p for p in positions if p.position == "abstain"]
        more_evidence = [p for p in positions if p.position == "require_more_evidence"]

        if more_evidence:
            return "require_more_evidence", None

        if not supports:
            return "reject", None

        if opposes and len(opposes) >= len(supports):
            return "deadlock", None

        # Supports outweigh opposes -> determine tier
        best_tier = ConfidenceTier.SPECULATIVE
        for p in supports:
            if p.confidence >= 0.9:
                best_tier = ConfidenceTier.ORACLE_VERIFIED
            elif p.confidence >= 0.7 and best_tier != ConfidenceTier.ORACLE_VERIFIED:
                best_tier = ConfidenceTier.STRESS_TESTED
            elif p.confidence >= 0.5 and best_tier not in (
                ConfidenceTier.STRESS_TESTED,
                ConfidenceTier.ORACLE_VERIFIED,
            ):
                best_tier = ConfidenceTier.SIMULATED

        return "promote", best_tier

    def _summarize(
        self, positions: tuple[JudgePosition, ...], consensus: str
    ) -> str:
        n_support = sum(1 for p in positions if p.position == "support")
        n_oppose = sum(1 for p in positions if p.position == "oppose")
        return (
            f"{n_support} judges support, {n_oppose} oppose; "
            f"consensus: {consensus}."
        )

    def render_verdict(self, topic: str) -> DebateVerdict:
        topic_rounds = tuple(r for r in self._rounds.values() if r.topic == topic)
        if not topic_rounds:
            raise KeyError(f"No debate rounds for topic: {topic}")
        final = topic_rounds[-1]
        dissenting = tuple(
            p.judge_id
            for p in final.positions
            if p.position in ("oppose", "require_more_evidence")
        )
        promoted = final.consensus == "promote" and final.winning_confidence is not None
        final_confidence = final.winning_confidence or __import__(
            "infinity_ae.schemas", fromlist=["ConfidenceTier"]
        ).ConfidenceTier.SPECULATIVE
        verdict = DebateVerdict(
            topic=topic,
            rounds=topic_rounds,
            final_consensus=final.consensus,
            final_confidence=final_confidence,
            promoted=promoted,
            dissenting_opinions=dissenting,
        )
        self._verdicts[topic] = verdict
        return verdict

    def get_verdict(self, topic: str) -> DebateVerdict | None:
        return self._verdicts.get(topic)


__all__ = [
    "JudgePosition",
    "DebateRound",
    "DebateVerdict",
    "DebatePortal",
]
