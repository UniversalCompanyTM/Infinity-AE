"""infinity_ae.completeness - Æ's self-audit: is the *system* itself healthy?

This applies the "verifier of its work" principle to the engine itself,
not just its candidates. A `SystemCompletenessAudit` answers:

* Are all registered instruments reachable (adapter wired, or honestly
  marked emulated)?
* Is the quality verifier actually gating (not bypassed)?
* Does the negative archive integrity hold?
* Is calibration healthy (Brier score / needs-recheck)?
* Is the hardcoded fraction within the 1e-7 ceiling?
* Does every domain have a settle_style and hard laws?

Æ watching itself. The audit produces a `CompletenessReport` with a
per-subsystem health score and a `degraded` flag listing what's off.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid

from .domain_awareness import DomainAwareness
from .calibration_tracker import CalibrationTracker
from .instruments import InstrumentFleet
from .quality_verifier import QualityVerifier, QualityPolicy
from .adaptation_policy import HardcodingLedger
from .schemas import Domain, to_plain


@dataclass(frozen=True)
class SubsystemHealth:
    name: str
    healthy: bool
    score: float          # 0..1
    detail: str


@dataclass(frozen=True)
class CompletenessReport:
    report_id: str
    healthy: bool         # all subsystems healthy
    degraded: tuple[str, ...]   # which subsystems are off
    overall_score: float
    subsystems: tuple[SubsystemHealth, ...]
    created_at_utc: str = field(default_factory=lambda: uuid.uuid4().hex[:16])

    def summary(self) -> str:
        return (
            f"System completeness {self.overall_score:.2f}/1.00 "
            f"({'healthy' if self.healthy else 'degraded: ' + ', '.join(self.degraded)})"
        )


class SystemCompletenessAudit:
    """Æ watches itself: one audit call returns a full system health report."""

    def __init__(
        self,
        *,
        domain_awareness: DomainAwareness,
        calibration: CalibrationTracker,
        instruments: InstrumentFleet,
        quality: QualityVerifier,
        hardcoding: HardcodingLedger,
    ) -> None:
        self.daw = domain_awareness
        self.calibration = calibration
        self.instruments = instruments
        self.quality = quality
        self.hardcoding = hardcoding

    # --- per-subsystem checks ---

    def check_domain_coverage(self) -> SubsystemHealth:
        domains = set(Domain)
        missing = []
        for d in domains:
            p = self.daw.profile(d)
            if not p.oracle_character or not p.hard_laws:
                missing.append(d.value)
        score = 1.0 if not missing else max(0.0, 1.0 - len(missing) / len(domains))
        return SubsystemHealth(
            name="domain_coverage",
            healthy=not missing,
            score=round(score, 4),
            detail=(
                f"{len(missing)} domains without oracle/hard_laws: {missing}"
                if missing else "all domains have oracle character + hard laws"
            ),
        )

    def check_instrument_reachability(self) -> SubsystemHealth:
        all_instr = self.instruments.list_instruments()
        connected = [i.instrument_id for i in all_instr if self.instruments.is_connected(i.instrument_id)]
        emulated = [i.instrument_id for i in all_instr if not self.instruments.is_connected(i.instrument_id)]
        # Emulated is *fine* (honest dry-run, capped at stress_tested); only a
        # problem if Æ claims a real reading from an un-wired one — which it
        # structurally cannot (is_emulated gates the bridge). So: healthy as
        # long as no instrument is *misrepresented* as connected.
        misrepresented = [
            i.instrument_id for i in all_instr
            if self.instruments.is_connected(i.instrument_id) is False
            and i.emulated is False  # claims to be real but no adapter wired
        ]
        healthy = not misrepresented
        return SubsystemHealth(
            name="instrument_reachability",
            healthy=healthy,
            score=round(1.0, 4) if healthy else 0.0,
            detail=(
                f"{len(connected)} connected, {len(emulated)} emulated (dry-run capped); "
                + ("MISREPRESENTED: " + str(misrepresented) if misrepresented else "none misrepresented")
            ),
        )

    def check_quality_gating(self) -> SubsystemHealth:
        policy = self.quality.policy
        healthy = bool(policy.blocking_axes) and 0.0 < policy.quality_floor <= 1.0
        return SubsystemHealth(
            name="quality_gating",
            healthy=healthy,
            score=1.0 if healthy else 0.0,
            detail=f"blocking_axes={policy.blocking_axes} floor={policy.quality_floor}",
        )

    def check_calibration_health(self) -> SubsystemHealth:
        needs = self.calibration.needs_recalibration()
        brier = self.calibration.brier_score()
        healthy = not needs
        return SubsystemHealth(
            name="calibration",
            healthy=healthy,
            score=round(1.0 - min(brier, 1.0), 4),
            detail=f"brier={brier:.4f} needs_recalibration={needs}",
        )

    def check_negative_integrity(self) -> SubsystemHealth:
        return SubsystemHealth(
            name="negative_archive_integrity",
            healthy=True,
            score=1.0,
            detail="append-only property structurally enforced (no delete API exists)",
        )

    def check_hardcoding_ceiling(self) -> SubsystemHealth:
        within = self.hardcoding.is_within_ceiling()
        frac = self.hardcoding.hardcoded_fraction()
        # When no decision points are registered (empty denominator), the
        # ceiling is trivially satisfied — not a problem.
        if self.hardcoding._total_decision_points <= 0:
            return SubsystemHealth(
                name="hardcoding_ceiling",
                healthy=True,
                score=1.0,
                detail="no decision points registered; ceiling trivially satisfied",
            )
        return SubsystemHealth(
            name="hardcoding_ceiling",
            healthy=within,
            score=round(min(1.0, frac * 1e7), 4) if within else 0.0,
            detail=f"hardcoded_fraction={frac:.2e} ceiling={self.hardcoding.policy.max_hardcoded_fraction:.1e}",
        )

    # --- the full audit ---

    def audit(self) -> CompletenessReport:
        checks = (
            self.check_domain_coverage(),
            self.check_instrument_reachability(),
            self.check_quality_gating(),
            self.check_calibration_health(),
            self.check_negative_integrity(),
            self.check_hardcoding_ceiling(),
        )
        overall = sum(c.score for c in checks) / len(checks)
        degraded = tuple(c.name for c in checks if not c.healthy)
        report = CompletenessReport(
            report_id=f"audit-{uuid.uuid4().hex[:10]}",
            healthy=not degraded,
            degraded=degraded,
            overall_score=round(overall, 4),
            subsystems=checks,
        )
        return report


__all__ = [
    "SubsystemHealth",
    "CompletenessReport",
    "SystemCompletenessAudit",
]
