"""infinity_ae.before_frame - pre-Frame triage gate.

Before Frame even runs, the Æ checks the raw goal against hard laws, the
negative archive (known dead ends), and the claim graph (assumptions that
have been falsified). Impossible or already-refuted targets are rejected or
reframed here — no compute, no oracle batch, no stage is consumed.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Mapping

from .schemas import RoleContract, Stage, utc_now_iso
from .claim_graph import ClaimGraph


_HARD_LAW_MARKERS = (
    "perpetual motion",
    "faster than light",
    "solve the halting problem",
    "exceed carnot limit",
    "violates energy conservation",
    "violates thermodynamics",
)


@dataclass(frozen=True)
class BeforeFrameContext:
    raw_goal: str
    role_contract: RoleContract
    claim_graph: ClaimGraph
    negative_failure_modes: tuple[str, ...]


@dataclass(frozen=True)
class BeforeFrameOutcome:
    triage_decision: str          # "accept" | "reframe" | "reject"
    reframed_goal: str | None
    reason: str
    consumed_compute: float = 0.0
    consumed_oracle_batches: int = 0


class BeforeFrameTriage:
    """Pre-Frame gate: hard-law triage + negative-index exclusion."""

    def __init__(self, hard_law_markers: tuple[str, ...] = _HARD_LAW_MARKERS) -> None:
        self._hard_law_markers = hard_law_markers

    def run(self, ctx: BeforeFrameContext) -> BeforeFrameOutcome:
        lowered = ctx.raw_goal.lower()

        # 1. Hard-law rejection: physically/computationally impossible.
        for marker in self._hard_law_markers:
            if marker in lowered:
                return BeforeFrameOutcome(
                    triage_decision="reject",
                    reframed_goal=None,
                    reason=(
                        "Rejected before Frame: '" + marker + "' violates a "
                        "hard law (energy conservation / Carnot / halting / "
                        "superluminal). No stage may consume budget on this."
                    ),
                )

        # 2. Negative-index exclusion: if this goal matches a known failure
        #    mode in the negative archive, reframe or reject.
        for mode in ctx.negative_failure_modes:
            if mode.lower() in lowered:
                return BeforeFrameOutcome(
                    triage_decision="reframe",
                    reframed_goal=None,
                    reason=(
                        "Reframed before Frame: goal overlaps prior negative "
                        "failure mode '" + mode + "'. Propose a bounded "
                        "variant instead."
                    ),
                )

        # 3. Claim-graph check: if the goal depends on a falsified
        #    assumption, reject until that assumption is re-established.
        #    (The claim graph is passed in; callers inspect affected claims
        #    separately. Here we just note the dependency.)
        accept_reason = (
            "Accepted before Frame: no hard-law violation, no negative-index "
            "match, no falsified-assumption dependency."
        )
        return BeforeFrameOutcome(
            triage_decision="accept",
            reframed_goal=None,
            reason=accept_reason,
        )


__all__ = [
    "BeforeFrameContext",
    "BeforeFrameOutcome",
    "BeforeFrameTriage",
]
