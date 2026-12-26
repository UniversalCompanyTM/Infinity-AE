"""infinity_ae.quality_verifier - coded monitors that grade Æ's own output.

Æ does not need only human reviewers. It also runs a battery of *coded*
subsystems that check the quality of its work on measurable axes:
authenticity, efficiency, calibration, consistency, novelty, and
groundedness. These are the "verifiers of its work" that a human lead can
trust because they are deterministic, logged, and reproducible.

Each `Verifier` returns a `QualityReport` with a per-axis score in [0,1]
and a `grade` (A..F). The `QualityVerifier` runs them all and gates:
a candidate is only allowed to advance if it clears the configured
`quality_floor`.

This is a *monitor*, not an approver: it cannot promote a confidence tier
(only the router + external oracle can). It can, however, *block* an
advance when the quality floor is not met, which is its real power.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any, Protocol, runtime_checkable


_GRADE_BOUNDS: tuple[tuple[float, str], ...] = (
    (0.90, "A"),
    (0.80, "B"),
    (0.70, "C"),
    (0.55, "D"),
    (0.0, "F"),
)


def _grade(score: float) -> str:
    for bound, g in _GRADE_BOUNDS:
        if score >= bound:
            return g
    return "F"


@dataclass(frozen=True)
class QualityReport:
    report_id: str
    subject_id: str                # candidate_id / claim_id / run_id
    scores: Mapping[str, float]    # axis -> 0..1
    grade: str                     # overall letter grade
    failures: tuple[str, ...]      # axes below floor, if any
    notes: str = ""


class Verifier(Protocol):
    """A coded monitor that scores one quality axis. Subsystems implement
    this; humans may add their own without touching the engine."""

    axis_name: str

    def score(self, subject: Mapping[str, Any]) -> float: ...


class AuthenticityVerifier:
    """Checks that claims are grounded in traceable evidence, not
    confabulated. A high score means every claim points to a receipt."""

    axis_name = "authenticity"

    def score(self, subject: Mapping[str, Any]) -> float:
        evidence = subject.get("evidence_refs", ())
        claims = subject.get("claims", [])
        if not claims:
            return 1.0  # nothing claimed, nothing to be false
        grounded = sum(1 for c in claims if c.get("evidence_ref"))
        return grounded / len(claims)


class EfficiencyVerifier:
    """Checks compute / oracle cost against the value produced. A high
    score means the work was not wildly expensive for its result."""

    axis_name = "efficiency"

    def score(self, subject: Mapping[str, Any]) -> float:
        cost = float(subject.get("cost_units", 0.0))
        value = float(subject.get("value_units", 0.0))
        if cost <= 0:
            return 1.0
        if value <= 0:
            return 0.0
        # Value-to-cost ratio, saturated at 4.0x for a perfect 1.0.
        ratio = value / cost
        return min(1.0, ratio / 4.0)


class CalibrationVerifier:
    """Checks that predicted confidence matched actual outcomes. A high
    score means Æ's self-confidence was well calibrated."""

    axis_name = "calibration"

    def score(self, subject: Mapping[str, Any]) -> float:
        predicted = subject.get("predicted_confidence")
        actual = subject.get("actual_success")
        if predicted is None or actual is None:
            return 0.5  # not enough data to judge
        gap = abs(float(predicted) - (1.0 if actual else 0.0))
        return max(0.0, 1.0 - gap)


class ConsistencyVerifier:
    """Checks internal consistency: does the output contradict itself or
    the established evidence ledger? A high score means no contradictions."""

    axis_name = "consistency"

    def score(self, subject: Mapping[str, Any]) -> float:
        contradictions = len(subject.get("contradictions", ()))
        if contradictions == 0:
            return 1.0
        return max(0.0, 1.0 - 0.2 * contradictions)


class NoveltyVerifier:
    """Checks that the result is not a re-derivation of a known dead end.
    A high score means the candidate is genuinely new relative to the
    negative archive."""

    axis_name = "novelty"

    def score(self, subject: Mapping[str, Any]) -> float:
        if subject.get("repeats_dead_end", False):
            return 0.0
        return 1.0


class GroundednessVerifier:
    """Checks that claims are scoped to their evidence - no overclaim.
    A high score means the verdict tag matches the tier of proof."""

    axis_name = "groundedness"

    def score(self, subject: Mapping[str, Any]) -> float:
        if subject.get("overclaims", False):
            return 0.0
        if subject.get("stub_only") and subject.get("claims_field_proven", False):
            return 0.1
        return 1.0


@dataclass(frozen=True)
class QualityPolicy:
    quality_floor: float = 0.70
    blocking_axes: tuple[str, ...] = (
        "authenticity", "groundedness", "consistency", "novelty",
    )
    advisory_axes: tuple[str, ...] = ("efficiency", "calibration")


class QualityVerifier:
    """Runs the battery of coded monitors and gates on a quality floor."""

    def __init__(self, policy: QualityPolicy | None = None) -> None:
        self.policy = policy or QualityPolicy()
        self._verifiers: tuple[Verifier, ...] = (
            AuthenticityVerifier(),
            EfficiencyVerifier(),
            CalibrationVerifier(),
            ConsistencyVerifier(),
            NoveltyVerifier(),
            GroundednessVerifier(),
        )
        self._reports: list[QualityReport] = []

    def verify(self, subject_id: str, subject: Mapping[str, Any]) -> QualityReport:
        import uuid
        scores: dict[str, float] = {}
        for v in self._verifiers:
            scores[v.axis_name] = round(v.score(subject), 4)

        failures = tuple(
            axis for axis in self.policy.blocking_axes
            if scores.get(axis, 0.0) < self.policy.quality_floor
        )
        overall = sum(scores.values()) / len(scores) if scores else 0.0
        report = QualityReport(
            report_id=f"qual-{uuid.uuid4().hex[:10]}",
            subject_id=subject_id,
            scores=scores,
            grade=_grade(overall),
            failures=failures,
            notes=(
                "Below quality floor on: " + ", ".join(failures)
                if failures else "All blocking axes clear."
            ),
        )
        self._reports.append(report)
        return report

    def advances(self, report: QualityReport) -> bool:
        """A candidate may advance only if no blocking axis failed."""
        return not report.failures

    def all_reports(self) -> tuple[QualityReport, ...]:
        return tuple(self._reports)


__all__ = [
    "QualityReport",
    "QualityPolicy",
    "QualityVerifier",
    "Verifier",
    "AuthenticityVerifier",
    "EfficiencyVerifier",
    "CalibrationVerifier",
    "ConsistencyVerifier",
    "NoveltyVerifier",
    "GroundednessVerifier",
]
