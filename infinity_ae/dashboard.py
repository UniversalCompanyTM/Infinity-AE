"""infinity_ae.dashboard - the human-facing observability surface.

A human cannot trust a system they cannot see thinking. The dashboard is the
"watch Æ work" surface: current stage, active candidates, pending
approvals, anomaly alerts, resource utilization, and calibration health.
It renders to a plain-text / structured snapshot a person can read at a
glance, and can be fed to a real-time UI later without changing the model.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any
import json

from .schemas import (
    ConfidenceTier,
    CycleController,
    RunStatus,
    Stage,
    to_plain,
)
from .calibration_tracker import CalibrationTracker


@dataclass(frozen=True)
class PendingApproval:
    """Something Æ is waiting on a human to clear."""

    approval_id: str
    kind: str            # "actuation" | "release" | "budget" | "dual_use"
    summary: str
    requested_by: str
    blocking: bool       # if True, the run is stalled on this


@dataclass(frozen=True)
class AnomalyAlert:
    """A telemetry reopen trigger or drift that a human should know about."""

    alert_id: str
    severity: str        # "info" | "warning" | "critical"
    message: str
    source: str          # which hook or trigger fired
    requires_action: bool


@dataclass
class StatusDashboard:
    """A live, point-in-time snapshot of Æ's state, human-readable."""

    run_id: str
    status: RunStatus
    current_stage: Stage
    cycle_index: int
    confidence_tier: ConfidenceTier
    active_candidates: tuple[str, ...]
    pending_approvals: tuple[PendingApproval, ...]
    anomaly_alerts: tuple[AnomalyAlert, ...]
    resource_utilization: Mapping[str, float]
    calibration_health: Mapping[str, float]
    negative_archive_size: int
    world_model_version: str
    created_at_utc: str

    def summary_line(self) -> str:
        """One line: where the run is, what it's waiting on, and risk."""
        blocked = [a.approval_id for a in self.pending_approvals if a.blocking]
        anomalies = [a.alert_id for a in self.anomaly_alerts if a.requires_action]
        return (
            f"[{self.run_id}] stage={self.current_stage.value} "
            f"cycle={self.cycle_index} tier={self.confidence_tier.value} "
            f"status={self.status.value} | "
            f"blocking={len(blocked)} anomalies={len(anomalies)} "
            f"neg_archive={self.negative_archive_size}"
        )

    def to_plain(self) -> Mapping[str, Any]:
        return to_plain(self)

    def to_json(self) -> str:
        return json.dumps(self.to_plain(), indent=2, sort_keys=False)


def build_dashboard(
    *,
    controller: CycleController,
    calibration: CalibrationTracker | None = None,
    pending_approvals: tuple[PendingApproval, ...] = (),
    anomaly_alerts: tuple[AnomalyAlert, ...] = (),
    resource_utilization: Mapping[str, float] | None = None,
) -> StatusDashboard:
    """Assemble a dashboard snapshot from live components."""
    calibration_health: dict[str, float] = {}
    if calibration is not None:
        calibration_health = {
            "brier_score": round(calibration.brier_score(), 4),
            "needs_recalibration": 1.0 if calibration.needs_recalibration() else 0.0,
        }

    from .schemas import utc_now_iso
    active = tuple(c.candidate_id for c in controller.evidence_ledger.active_candidates)
    return StatusDashboard(
        run_id=controller.run_id,
        status=controller.status,
        current_stage=controller.current_stage,
        cycle_index=controller.cycle_index,
        confidence_tier=controller.confidence_tier,
        active_candidates=active,
        pending_approvals=pending_approvals,
        anomaly_alerts=anomaly_alerts,
        resource_utilization=dict(resource_utilization or {}),
        calibration_health=calibration_health,
        negative_archive_size=len(controller.evidence_ledger.negative_archive.entries),
        world_model_version=controller.evidence_ledger.world_model_version,
        created_at_utc=utc_now_iso(),
    )


__all__ = [
    "PendingApproval",
    "AnomalyAlert",
    "StatusDashboard",
    "build_dashboard",
]
