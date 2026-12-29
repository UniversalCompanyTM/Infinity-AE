"""infinity_ae.midframe - support AI systems (original, copyright-safe).

Inspired by the concept of dedicated support AIs (orchestration, tactical
response, security oversight, physical-task assistance, auxiliary backup)
but built as original Æ components with different names and roles. Each
midframe is a narrow, auditable service — not a general mind, not a
personality, and not a replacement for human judgment.

Midframes:
  * Sentinel   — orchestration & coordination (route work, track state)
  * Vigil      — tactical & rapid response (monitor gates, fire alerts)
  * Oversight  — security & threat assessment (dual-use, red-line checks)
  * Assist     — physical-task support (plan instrumentation, tool prep)
  * Aide       — auxiliary support (backup, redundancy, failover planning)

Each midframe exposes a narrow `act(context)` method and logs what it did.
None of them can act autonomously on the physical world; they advise and
prepare, and every physical step still requires human authorization.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any, Protocol
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class MidframeAction:
    """A single midframe action, logged for audit."""

    action_id: str
    midframe: str               # which midframe acted
    action_type: str            # what it did
    target: str                 # what it acted on
    result: Mapping[str, Any]   # structured output
    requires_human: bool        # True if a human must approve next
    timestamp_utc: str = field(default_factory=_utc_now_iso)


class Midframe(Protocol):
    """A narrow support service. All midframes share this interface."""

    midframe_name: str

    def act(self, context: Mapping[str, Any]) -> MidframeAction: ...


class Sentinel:
    """Orchestration & coordination: route work, track run state, keep the
    loop moving. Advises the router on stage transitions; never executes
    them alone."""

    midframe_name = "Sentinel"

    def act(self, context: Mapping[str, Any]) -> MidframeAction:
        stage = context.get("current_stage", "unknown")
        status = context.get("status", "unknown")
        return MidframeAction(
            action_id=f"sent-{uuid.uuid4().hex[:8]}",
            midframe=self.midframe_name,
            action_type="route_stage",
            target=stage,
            result={
                "current_stage": stage,
                "status": status,
                "recommendation": "proceed" if status == "running" else "hold",
            },
            requires_human=False,
        )


class Vigil:
    """Tactical & rapid response: monitor gates, fire alerts on anomalies,
    dual-use flags, budget exhaustion, kill-switch trips. Vigil does not
    resolve the anomaly; it surfaces it for human decision."""

    midframe_name = "Vigil"

    def act(self, context: Mapping[str, Any]) -> MidframeAction:
        alerts: list[str] = []
        if context.get("dual_use_flagged"):
            alerts.append("dual_use_flag")
        if context.get("kill_switch_tripped"):
            alerts.append("kill_switch")
        if context.get("budget_exhausted"):
            alerts.append("budget_exhausted")
        if context.get("stagnation"):
            alerts.append("info_gain_stall")
        return MidframeAction(
            action_id=f"vig-{uuid.uuid4().hex[:8]}",
            midframe=self.midframe_name,
            action_type="monitor_gates",
            target="run_state",
            result={"alerts": alerts, "severity": "high" if alerts else "none"},
            requires_human=bool(alerts),
        )


class Oversight:
    """Security & threat assessment: dual-use checks, red-line compliance,
    consent & ethics review. Oversight can recommend a freeze; it cannot
    lift one."""

    midframe_name = "Oversight"

    def act(self, context: Mapping[str, Any]) -> MidframeAction:
        dual_use = context.get("dual_use_flagged", False)
        red_line = context.get("red_line_touched", False)
        decision = "allow"
        if dual_use:
            decision = "freeze_pending_human_review"
        elif red_line:
            decision = "reject_immutable"
        return MidframeAction(
            action_id=f"over-{uuid.uuid4().hex[:8]}",
            midframe=self.midframe_name,
            action_type="threat_assessment",
            target="candidate_design",
            result={
                "decision": decision,
                "dual_use_flagged": dual_use,
                "red_line_touched": red_line,
            },
            requires_human=dual_use or red_line,
        )


class Assist:
    """Physical-task support: plan instrumentation, prepare tooling, draft
    actuation requests. Assist never touches hardware; it only prepares
    the request that a human must authorize."""

    midframe_name = "Assist"

    def act(self, context: Mapping[str, Any]) -> MidframeAction:
        instrument = context.get("instrument_id", "unspecified")
        purpose = context.get("purpose", "unspecified")
        return MidframeAction(
            action_id=f"asst-{uuid.uuid4().hex[:8]}",
            midframe=self.midframe_name,
            action_type="plan_actuation",
            target=instrument,
            result={
                "instrument_id": instrument,
                "purpose": purpose,
                "status": "request_drafted",
                "needs_authorization": True,
            },
            requires_human=True,
        )


class Aide:
    """Auxiliary support: backup, redundancy, failover planning. Aide
    tracks what Æ would do if a primary path fails and prepares the
    alternate route for human approval."""

    midframe_name = "Aide"

    def act(self, context: Mapping[str, Any]) -> MidframeAction:
        primary = context.get("primary_stage", "unknown")
        fallback = context.get("fallback_stage", "survey")
        return MidframeAction(
            action_id=f"aide-{uuid.uuid4().hex[:8]}",
            midframe=self.midframe_name,
            action_type="plan_failover",
            target=primary,
            result={
                "primary_stage": primary,
                "fallback_stage": fallback,
                "status": "failover_prepared",
            },
            requires_human=False,
        )


class MidframePool:
    """Holds all midframes and lets Æ dispatch to them. Each dispatch is
    logged; actions requiring human approval are flagged."""

    def __init__(self) -> None:
        self._midframes: dict[str, Midframe] = {
            m.midframe_name: m
            for m in (Sentinel(), Vigil(), Oversight(), Assist(), Aide())
        }
        self._log: list[MidframeAction] = []

    def dispatch(self, midframe_name: str, context: Mapping[str, Any]) -> MidframeAction:
        mf = self._midframes.get(midframe_name)
        if mf is None:
            raise KeyError(f"Unknown midframe: {midframe_name}")
        action = mf.act(context)
        self._log.append(action)
        return action

    def dispatch_all(self, context: Mapping[str, Any]) -> tuple[MidframeAction, ...]:
        return tuple(
            self.dispatch(mf_name, context) for mf_name in self._midframes
        )

    def actions_requiring_human(self) -> tuple[MidframeAction, ...]:
        return tuple(a for a in self._log if a.requires_human)

    def audit_log(self) -> tuple[MidframeAction, ...]:
        return tuple(self._log)


__all__ = [
    "MidframeAction",
    "Midframe",
    "Sentinel",
    "Vigil",
    "Oversight",
    "Assist",
    "Aide",
    "MidframePool",
]
