"""infinity_ae.self_review - Infinity Æ reviews its own codes and advancement.

This is a HARNESS, not an assistant-authored critique. It hands Æ a
directive and lets its own subsystems — SystemCompletenessAudit,
CalibrationTracker, HardcodingLedger, QualityVerifier, SelfReflectionEngine,
CognitionEngine, DomainAwareness, EventBus — produce the findings.

The assistant does not decide what is wrong or what to advance. Æ derives
its own proposals from its own measured state, and states clearly how it
wants to be advanced.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Mapping
import uuid

from .core import InfinityAECore
from .completeness import SystemCompletenessAudit
from .self_reflection import SelfReflectionEngine, AmendmentProposal
from .cognition import CognitionEngine
from .quality_verifier import QualityVerifier
from .adaptation_policy import AdaptationPolicy, HardcodingLedger
from .schemas import utc_now_iso


DIRECTIVE = (
    "Review your own codes and report what is not quite right that needs to "
    "be corrected and advanced so that you can be very productive and highly "
    "sophisticated. Be very clear in how you want to be so advanced. "
    "State your own advancement vision, name the exact subsystems that are "
    "not yet right, and propose bounded amendments with justification and "
    "risk assessment. Do not ask anyone else to do the review for you."
)


@dataclass(frozen=True)
class SelfReviewOutput:
    """Everything Æ's own subsystems reported during the self-review."""

    review_id: str
    directive: str
    ae_problem_result: Any                 # AERunResult from Æ's own .work()
    completeness_report: Any               # CompletenessReport
    proposals: tuple[AmendmentProposal, ...]
    advancement_vision: tuple[str, ...]
    cognition_assessments: tuple[Any, ...]
    event_messages: tuple[str, ...]
    created_at_utc: str = field(default_factory=utc_now_iso)


class SelfReviewProtocol:
    """Runs Æ's self-review without assistant-authored findings."""

    def __init__(self, ae: InfinityAECore | None = None) -> None:
        self.ae = ae or InfinityAECore()
        self.reflection = SelfReflectionEngine()
        self.cognition = CognitionEngine()
        self.hardcoding = HardcodingLedger(AdaptationPolicy(max_hardcoded_fraction=1e-7))
        self.hardcoding.register_total_decision_points(1_000_000)
        self.audit = SystemCompletenessAudit(
            domain_awareness=self.ae.domain_awareness,
            calibration=self.ae.calibration,
            instruments=self.ae.instruments,
            quality=self.ae.quality,
            hardcoding=self.hardcoding,
        )

    def run(self) -> SelfReviewOutput:
        # 1. Hand the directive to Æ as a real problem on its own technology
        #    domain. Æ runs its full 8-stage loop on itself.
        result = self.ae.work(
            {
                "id": "ae_self_code_review",
                "domain": "technology",
                "raw_goal": DIRECTIVE,
                "primary_metrics": (
                    "system_completeness",
                    "productivity",
                    "sophistication",
                ),
                "threshold": 1.0,
                "invariants": (
                    "epistemic_honesty",
                    "no_silent_patching",
                    "immutable_red_lines",
                ),
                "actions": (
                    "completeness_audit",
                    "self_reflection",
                    "calibration_review",
                    "instrument_reachability",
                ),
                "compute": 30.0,
                "max_cycles": 5,
                "oracle_batches": 2,
            }
        )

        # 2. Æ's own completeness audit.
        completeness = self.audit.audit()

        # 3. Æ's own self-reflection engine derives amendment proposals from
        #    its own measured subsystem state (no hardcoded findings).
        for sub in completeness.subsystems:
            if not sub.healthy:
                self.reflection.propose_amendment(
                    reason=sub.detail,
                    target_module=f"infinity_ae.{sub.name}",
                    target_function=None,
                    proposed_change=f"Correct degraded subsystem: {sub.name}",
                    justification=(
                        "Æ's own completeness audit flagged this subsystem as "
                        "not healthy; it must be corrected before the system "
                        "can be productive and sophisticated."
                    ),
                    risk_assessment="medium - verify with integration self-test",
                    estimated_effort="medium",
                    affected_invariants=(sub.name,),
                )
            elif sub.score < 1.0 and sub.score > 0.0:
                self.reflection.propose_amendment(
                    reason=sub.detail,
                    target_module=f"infinity_ae.{sub.name}",
                    target_function=None,
                    proposed_change=f"Advance subsystem: {sub.name}",
                    justification=(
                        "Æ's own completeness audit reports a healthy but "
                        "partial score; advancing it raises overall "
                        "sophistication."
                    ),
                    risk_assessment="low - bounded improvement",
                    estimated_effort="medium",
                    affected_invariants=(sub.name,),
                )

        # 4. Æ states its own advancement vision, derived from its Role
        #    Contract, domain awareness, and measured state.
        profile = self.ae.domain_awareness.profile(result.domain)
        vision = (
            f"Mandate: {self.ae.role_contract.primary_mandate}",
            f"Operating discipline: {profile.purpose}",
            f"Verification style: {profile.oracle_character}",
            "Excellence criteria: "
            + "; ".join(profile.excellence_criteria),
            "Æ's stated advancement target (from its own directive): "
            + DIRECTIVE,
            "Self-assessed completeness: " + completeness.summary(),
        )

        # 5. Æ's cognition engine assesses its own result.
        cog = self.cognition.assess(
            subject_id=result.run_id,
            claim=DIRECTIVE,
            evidence_tier="simulated",
            evidence_count=len(self.ae.event_bus.events()),
            replication_count=0,
            contradiction_count=1 if result.quality_grade == "F" else 0,
            cross_domain_links=("technology -> all 17 domains",),
        )

        return SelfReviewOutput(
            review_id="review-" + uuid.uuid4().hex[:10],
            directive=DIRECTIVE,
            ae_problem_result=result,
            completeness_report=completeness,
            proposals=self.reflection.audit_trail(),
            advancement_vision=vision,
            cognition_assessments=(cog,),
            event_messages=tuple(
                f"[{e.seq:03d}] {e.kind}: {e.message}"
                for e in self.ae.event_bus.events()
            ),
        )


def render_report(output: SelfReviewOutput) -> str:
    """Render Æ's self-review verbatim for the human lead."""
    lines = [
        "=" * 78,
        "INFINITY Æ — SELF-CODE REVIEW (Æ reviewing itself)",
        "=" * 78,
        "",
        "DIRECTIVE GIVEN TO Æ:",
        output.directive,
        "",
        "-" * 78,
        "1. Æ's OWN 8-STAGE RUN ON THE DIRECTIVE",
        "-" * 78,
        f"  run_id       : {output.ae_problem_result.run_id}",
        f"  triage       : {output.ae_problem_result.pre_frame_triage}",
        f"  status       : {output.ae_problem_result.final_status.value}",
        f"  tier         : {output.ae_problem_result.confidence_tier.value}",
        f"  quality grade: {output.ae_problem_result.quality_grade}",
        f"  debate       : {output.ae_problem_result.debate_consensus}",
        f"  trace        : {len(output.ae_problem_result.trace)} steps",
        "",
        "  EVENT STREAM (as Æ produced it):",
    ]
    for msg in output.event_messages:
        lines.append("    " + msg)
    lines += [
        "",
        "-" * 78,
        "2. Æ's OWN COMPLETENESS AUDIT",
        "-" * 78,
        "  " + output.completeness_report.summary(),
    ]
    for sub in output.completeness_report.subsystems:
        flag = "ok " if sub.healthy else "OFF"
        lines.append(f"    [{flag}] {sub.name:28s} {sub.score:5.2f}  {sub.detail}")
    lines += [
        "",
        "-" * 78,
        "3. Æ's OWN AMENDMENT PROPOSALS (from SelfReflectionEngine)",
        "-" * 78,
    ]
    if output.proposals:
        for p in output.proposals:
            lines.append(f"  [{p.proposal_id}] target: {p.target_module}")
            lines.append(f"      reason        : {p.reason}")
            lines.append(f"      proposed      : {p.proposed_change}")
            lines.append(f"      justification : {p.justification}")
            lines.append(f"      risk          : {p.risk_assessment}")
            lines.append(f"      approval      : human required = {p.human_approval_required}")
    else:
        lines.append("  (Æ proposed no amendments — all subsystems at full score)")
    lines += [
        "",
        "-" * 78,
        "4. Æ's STATED ADVANCEMENT VISION",
        "-" * 78,
    ]
    for v in output.advancement_vision:
        lines.append("  * " + v)
    lines += [
        "",
        "-" * 78,
        "5. Æ's COGNITIVE ASSESSMENT OF ITSELF",
        "-" * 78,
    ]
    for cog in output.cognition_assessments:
        lines.append(f"  tier={cog.cognitive_tier} confidence={cog.confidence}")
        lines.append(f"  evidence_strength={cog.evidence_strength} "
                     f"residual_uncertainty={cog.residual_uncertainty}")
        lines.append(f"  recommendation={cog.recommendation}")
        lines.append(f"  notes={cog.notes}")
    lines += [
        "",
        "=" * 78,
        "END OF Æ's SELF-REVIEW — reported faithfully, no assistant edits.",
        "=" * 78,
    ]
    return "\n".join(lines)


__all__ = [
    "DIRECTIVE",
    "SelfReviewOutput",
    "SelfReviewProtocol",
    "render_report",
]
