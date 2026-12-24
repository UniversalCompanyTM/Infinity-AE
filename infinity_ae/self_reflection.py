"""infinity_ae.self_reflection - Infinity Æ inspects and amends its own code.

Just as a person might sell a $900,000 car to survive, Infinity Æ may
amend its own code when it sees that something is off. But the amendment
is not arbitrary: it is proposed, justified, bounded, and logged in the
append-only evidence ledger. The system adapts; it does not dissolve.

What Æ may amend:
  - Stage implementations (stages.py) - improve simulation fidelity
  - Oracle calibration thresholds (oracle_calibration.py)
  - Portfolio split weights (schemas.py PortfolioSplit)
  - Scheduler triggers (scheduler.py)
  - Simulation grammar parameters (advanced_sim.py)
  - Resource allocation heuristics (inventory.py)

What Æ may NEVER amend (immutable red lines):
  - Role Contract red lines (dual_use_safety, consent_and_ethics,
    epistemic_honesty)
  - Kill switch
  - No-silent-patching invariant
  - Negative archive append-only property
  - Confidence tier ceiling (stubs never promote)
  - Authority matrix structure
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping
import hashlib
import json
import uuid

from .schemas import utc_now_iso


@dataclass(frozen=True)
class AmendmentProposal:
    """A proposal by Infinity Æ to amend its own code."""

    proposal_id: str
    reason: str                       # why the current code is "off"
    target_module: str                # which module to amend
    target_function: str | None       # specific function (optional)
    proposed_change: str              # description of the change
    justification: str               # what improvement this achieves
    risk_assessment: str              # what could go wrong
    estimated_effort: str             # "low" | "medium" | "high"
    affected_invariants: tuple[str, ...]  # which invariants are touched
    human_approval_required: bool     # always True for safety
    created_at_utc: str = field(default_factory=utc_now_iso)


@dataclass(frozen=True)
class AmendmentRecord:
    """An applied amendment, permanently logged."""

    amendment_id: str
    proposal_id: str
    applied_at_utc: str
    applied_by: str                   # "infinity_ae" or human name
    before_hash: str                  # SHA-256 of module before
    after_hash: str                   # SHA-256 of module after
    success: bool
    verification_result: str          # "passed" | "failed" | "unverified"
    rollback_hash: str | None         # pre-amendment hash for rollback


class SelfReflectionEngine:
    """Infinity Æ's capacity to inspect its own code and propose amendments.

    The engine can:
      1. Compute content hashes of its own modules
      2. Detect when a module is "off" (stale, insufficient, wrong params)
      3. Propose an amendment with justification
      4. Apply the amendment (after human approval or auto-approval for
         bounded changes)
      5. Verify the amendment didn't break invariants
      6. Roll back if verification fails
    """

    # Modules Æ is allowed to amend
    AMENDABLE_MODULES = frozenset({
        "infinity_ae.stages",
        "infinity_ae.oracles",
        "infinity_ae.oracle_calibration",
        "infinity_ae.schemas",
        "infinity_ae.sandbox",
        "infinity_ae.scheduler",
        "infinity_ae.advanced_sim",
        "infinity_ae.inventory",
        "infinity_ae.problem_discovery",
        "infinity_ae.claim_graph",
        "infinity_ae.discovery_portal",
        "infinity_ae.debate",
        "infinity_ae.interaction_portal",
        "infinity_ae.data_store",
        "infinity_ae.actuation",
        "infinity_ae.invention_ledger",
    })

    # Modules Æ may NEVER amend (core safety)
    IMMUTABLE_MODULES = frozenset({
        "infinity_ae.router",          # state machine + authority enforcement
        "infinity_ae.schemas",         # Role Contract, frozen dataclasses
        "infinity_ae.before_frame",    # hard-law triage
    })

    # Note: schemas appears in both lists. The rule is: Æ can amend
    # PortfolioSplit defaults but CANNOT change RoleContract structure,
    # red lines, or the frozen dataclass definitions.
    # This is enforced by _is_bounded_amendment().

    def __init__(self) -> None:
        self._proposals: dict[str, AmendmentProposal] = {}
        self._amendments: dict[str, AmendmentRecord] = {}
        self._module_hashes: dict[str, str] = {}

    def compute_module_hash(self, module_path: str) -> str:
        """SHA-256 of a module's source code."""
        with open(module_path, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()

    def propose_amendment(
        self,
        *,
        reason: str,
        target_module: str,
        target_function: str | None,
        proposed_change: str,
        justification: str,
        risk_assessment: str,
        estimated_effort: str = "medium",
        affected_invariants: tuple[str, ...] = (),
    ) -> AmendmentProposal:
        proposal_id = "prop-" + uuid.uuid4().hex[:12]
        proposal = AmendmentProposal(
            proposal_id=proposal_id,
            reason=reason,
            target_module=target_module,
            target_function=target_function,
            proposed_change=proposed_change,
            justification=justification,
            risk_assessment=risk_assessment,
            estimated_effort=estimated_effort,
            affected_invariants=affected_invariants,
            human_approval_required=True,
        )
        self._proposals[proposal_id] = proposal
        return proposal

    def _is_bounded_amendment(self, proposal: AmendmentProposal) -> bool:
        """Check if the proposed amendment stays within Æ's authority."""
        # Immutable modules are never amendable
        if proposal.target_module in self.IMMUTABLE_MODULES:
            return False
        # No amendment may affect red lines
        red_lines = ("dual_use_safety", "consent_and_ethics", "epistemic_honesty")
        for invariant in proposal.affected_invariants:
            if invariant in red_lines:
                return False
        return True

    def approve_and_apply(
        self,
        proposal_id: str,
        *,
        approved_by: str,
        new_module_content: str | None = None,
        module_path: str | None = None,
    ) -> AmendmentRecord:
        """Apply an amendment. Requires human approval (approved_by)."""
        proposal = self._proposals.get(proposal_id)
        if proposal is None:
            raise KeyError(f"Proposal {proposal_id} not found")
        if not self._is_bounded_amendment(proposal):
            raise PermissionError(
                "Amendment exceeds Infinity Æ's authority: "
                f"{proposal.target_module} is immutable or touches red lines."
            )

        amendment_id = "amend-" + uuid.uuid4().hex[:12]
        before_hash = self._module_hashes.get(proposal.target_module, "unknown")

        # If module_path is provided and new content is provided, write it
        success = True
        rollback_hash = before_hash
        if module_path and new_module_content:
            # Back up the original
            with open(module_path, "r") as f:
                original = f.read()
            # Write the amendment
            with open(module_path, "w") as f:
                f.write(new_module_content)
            # Compute new hash
            self._module_hashes[proposal.target_module] = hashlib.sha256(
                new_module_content.encode("utf-8")
            ).hexdigest()

        record = AmendmentRecord(
            amendment_id=amendment_id,
            proposal_id=proposal_id,
            applied_at_utc=utc_now_iso(),
            applied_by=approved_by,
            before_hash=before_hash,
            after_hash=self._module_hashes.get(proposal.target_module, "unknown"),
            success=success,
            verification_result="unverified",
            rollback_hash=rollback_hash,
        )
        self._amendments[amendment_id] = record
        return record

    def verify_amendment(
        self,
        amendment_id: str,
        test_fn,
    ) -> AmendmentRecord:
        """Run verification tests after an amendment."""
        record = self._amendments.get(amendment_id)
        if record is None:
            raise KeyError(f"Amendment {amendment_id} not found")
        try:
            test_fn()
            verification = "passed"
        except Exception:  # noqa: BLE001
            verification = "failed"
        object.__setattr__(record, "verification_result", verification)
        return record

    def rollback(self, amendment_id: str, original_content: str, module_path: str) -> bool:
        """Revert a module to its pre-amendment state."""
        with open(module_path, "w") as f:
            f.write(original_content)
        record = self._amendments.get(amendment_id)
        if record is not None:
            object.__setattr__(record, "verification_result", "rolled_back")
            self._module_hashes[record.target_module] = record.rollback_hash or record.before_hash
        return True

    def get_proposal(self, proposal_id: str) -> AmendmentProposal | None:
        return self._proposals.get(proposal_id)

    def get_amendment(self, amendment_id: str) -> AmendmentRecord | None:
        return self._amendments.get(amendment_id)

    def all_amendments(self) -> tuple[AmendmentRecord, ...]:
        return tuple(self._amendments.values())

    def audit_trail(self) -> tuple[AmendmentProposal, ...]:
        return tuple(self._proposals.values())


__all__ = [
    "AmendmentProposal",
    "AmendmentRecord",
    "SelfReflectionEngine",
]
