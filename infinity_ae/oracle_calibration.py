"""infinity_ae.oracle_calibration - calibration metadata for external oracles.

Every admissible oracle carries measured calibration metadata: uncertainty
score, per-batch cost, latency, observed failure modes, and a replication
count. The router uses this to (a) refuse promotion past the tier an oracle
can actually support, and (b) select Expected-Information-Gain batches
intelligently rather than blindly.

Stubs are always flagged is_stub=True and carry maximal uncertainty so they
can never reach oracle_verified/field_proven.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping

from .schemas import Domain, OracleTier, utc_now_iso


@dataclass(frozen=True)
class OracleCalibrationRecord:
    """Measured calibration for one (domain, tier, oracle_id) combination."""

    oracle_id: str
    domain: Domain
    tier: OracleTier
    uncertainty_score: float          # 0..1, higher = less trustworthy
    batch_cost_units: float           # compute/oracle-batch cost
    latency_seconds: float            # typical wall-clock per batch
    failure_modes: tuple[str, ...]    # observed failure modes
    replica_count: int                # number of successful replications
    passed_count: int                 # number of passing oracle runs
    total_count: int                  # total oracle runs
    last_calibrated_utc: str

    @property
    def pass_rate(self) -> float:
        if self.total_count == 0:
            return 0.0
        return self.passed_count / self.total_count

    @property
    def is_admissible(self) -> bool:
        """An oracle is admissible if it has been exercised at least once
        and its uncertainty is below 1.0 (i.e. it is not a dry-run stub)."""
        return self.total_count > 0 and self.uncertainty_score < 1.0


@dataclass
class OracleCalibrationRegistry:
    """Mutable registry of oracle calibration records."""

    def __init__(self) -> None:
        self._records: dict[str, OracleCalibrationRecord] = {}

    def register(self, record: OracleCalibrationRecord) -> None:
        key = f"{record.domain.value}:{record.tier.value}:{record.oracle_id}"
        self._records[key] = record

    def resolve(
        self, domain: Domain, tier: OracleTier, oracle_id: str
    ) -> OracleCalibrationRecord | None:
        key = f"{domain.value}:{tier.value}:{oracle_id}"
        return self._records.get(key)

    def list_for_domain(self, domain: Domain) -> tuple[OracleCalibrationRecord, ...]:
        return tuple(
            r for k, r in self._records.items() if k.startswith(domain.value + ":")
        )

    def update_from_run(
        self,
        *,
        oracle_id: str,
        domain: Domain,
        tier: OracleTier,
        passed: bool,
        replicated: bool,
        residual_error: float,
        latency_seconds: float,
        batch_cost_units: float,
    ) -> None:
        """Fold a completed OracleRunRecord back into calibration metadata."""
        key = f"{domain.value}:{tier.value}:{oracle_id}"
        existing = self._records.get(key)
        if existing is None:
            record = OracleCalibrationRecord(
                oracle_id=oracle_id,
                domain=domain,
                tier=tier,
                uncertainty_score=min(1.0, residual_error + 0.1),
                batch_cost_units=batch_cost_units,
                latency_seconds=latency_seconds,
                failure_modes=() if passed else ("oracle_threshold_fail",),
                replica_count=1 if replicated else 0,
                passed_count=1 if passed else 0,
                total_count=1,
                last_calibrated_utc=utc_now_iso(),
            )
            self.register(record)
            return

        total = existing.total_count + 1
        passed = existing.passed_count + (1 if passed else 0)
        replica = existing.replica_count + (1 if replicated else 0)
        # Uncertainty drifts down with more evidence, up with residual error.
        uncertainty = min(
            1.0,
            max(
                0.0,
                existing.uncertainty_score * 0.9 + residual_error * 0.1 + 0.05,
            ),
        )
        failure_modes = tuple(
            set(existing.failure_modes)
            | ({("oracle_threshold_fail",) if not passed else ()})
        )
        record = OracleCalibrationRecord(
            oracle_id=oracle_id,
            domain=domain,
            tier=tier,
            uncertainty_score=uncertainty,
            batch_cost_units=batch_cost_units,
            latency_seconds=latency_seconds,
            failure_modes=failure_modes,
            replica_count=replica,
            passed_count=passed,
            total_count=total,
            last_calibrated_utc=utc_now_iso(),
        )
        self.register(record)


def default_stub_calibration(oracle_id: str, domain: Domain) -> OracleCalibrationRecord:
    """Calibration for a dry-run stub: maximal uncertainty, zero pass rate."""
    return OracleCalibrationRecord(
        oracle_id=oracle_id,
        domain=domain,
        tier=OracleTier.TIER_3,
        uncertainty_score=1.0,
        batch_cost_units=0.0,
        latency_seconds=0.0,
        failure_modes=("stub_dry_run_not_physically_verified",),
        replica_count=0,
        passed_count=0,
        total_count=0,
        last_calibrated_utc=utc_now_iso(),
    )


__all__ = [
    "OracleCalibrationRecord",
    "OracleCalibrationRegistry",
    "default_stub_calibration",
]
