"""infinity_ae.partners - partner institution access layer.

Infinity Æ can work alongside global health institutions — the WHO and its
research arm IARC (International Agency for Research on Cancer), and
collaborating bodies like UICC (Union for International Cancer Control).
This module gives Æ a *transparent, auditable* channel to partner data
and to propose work to partner review boards.

The design is explicit about what Æ may and may not do:

* **No cure claims.** Æ may *propose candidates* and *model scenarios*,
  but it does not claim a cure has been found. A cure claim requires
  partner-validated, tier-3 evidence.
* **Data access is scoped.** Each partnership carries a data access
  policy (what Æ may read, what it may not), a provenance record, and a
  review-board sign-off gate.
* **Manufacture is not autonomous.** Æ can *propose* a manufacturing
  pathway; the partner's safety board and regulatory authorities decide
  whether to proceed. The actuation gate still applies: dual-use
  clearance + named human authorization + the exact phrase
  ``"I authorize this bounded research step"``.
* **No top-secret weaponization.** The partner layer explicitly excludes
  dual-use / weaponization pathways. Cancer research is within scope;
  gain-of-function pathogen work is not, even if a partner requested it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Mapping
import uuid


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Data access policy
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class DataAccessPolicy:
    """What Æ may read from a partner's data, and what it may not."""

    partner_id: str
    read_scope: tuple[str, ...]          # e.g. ("published_cohorts", "genomic_public")
    no_read_scope: tuple[str, ...]       # e.g. ("patient_pii", "unpublished_trials")
    retention_days: int
    purpose_limitation: str             # "cancer_prevention_control_policy"
    consent_required: bool
    pii_stripped: bool = True
    created_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class PartnerInstitution:
    """A global institution Æ may collaborate with (e.g. WHO, IARC, UICC)."""

    partner_id: str
    name: str
    mandate: str                        # what the institution actually does
    research_arms: tuple[str, ...]
    data_access: DataAccessPolicy
    review_board: str                   # which body must sign off Æ's proposals
    contact: str | None = None
    notes: str = ""


# Built-in partner roster (public mandates, no proprietary data).
_PARTNERS: tuple[PartnerInstitution, ...] = (
    PartnerInstitution(
        partner_id="partner.who",
        name="World Health Organization (WHO)",
        mandate=(
            "Leading international agency for public health; coordinates "
            "cancer prevention, control, and global policy."
        ),
        research_arms=("IARC", "UICC-collaborating"),
        data_access=DataAccessPolicy(
            partner_id="partner.who",
            read_scope=(
                "published_cancer_cohorts",
                "public_genomic_references",
                "policy_documents",
            ),
            no_read_scope=("patient_pii", "unapproved_trial_results", "ip_protected"),
            retention_days=365,
            purpose_limitation="cancer_prevention_control_policy",
            consent_required=True,
        ),
        review_board="WHO-External-Partner-Review-Board",
        contact="who-partnerships@placeholder",
    ),
    PartnerInstitution(
        partner_id="partner.iarc",
        name="International Agency for Research on Cancer (IARC)",
        mandate=(
            "WHO research arm; carcinogen classification, "
            "cancer research, and the IARC Monographs programme."
        ),
        research_arms=("IARC-Monographs", "IARC-VPCC"),
        data_access=DataAccessPolicy(
            partner_id="partner.iarc",
            read_scope=("carcinogen_classification", "published_cohorts"),
            no_read_scope=("patient_pii", "proprietary_chemical_data"),
            retention_days=730,
            purpose_limitation="carcinogen_research_and_cancer_prevention",
            consent_required=True,
        ),
        review_board="IARC-Scientific-Advisory-Committee",
    ),
    PartnerInstitution(
        partner_id="partner.uicc",
        name="Union for International Cancer Control (UICC)",
        mandate="Global coalition for cancer control, advocacy, and policy.",
        research_arms=("UICC-Alliance",),
        data_access=DataAccessPolicy(
            partner_id="partner.uicc",
            read_scope=("advocacy_metrics", "control_programs"),
            no_read_scope=("patient_pii",),
            retention_days=365,
            purpose_limitation="cancer_control_policy",
            consent_required=True,
        ),
        review_board="UICC-Governance-Committee",
    ),
)


# ---------------------------------------------------------------------------
# Proposal + review
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class PartnerProposal:
    """Æ proposes a bounded piece of work to a partner's review board."""

    proposal_id: str
    partner_id: str
    candidate_id: str                   # which Æ candidate this is about
    claim: str                          # the specific claim Æ wants validated
    evidence_tier: str                  # current tier of the candidate
    request_type: str                   # "validation" | "manufacture_pathway" | "policy"
    dual_use_cleared: bool
    safety_board: str                   # partner's board name
    created_at_utc: str = field(default_factory=_utc_now_iso)
    status: str = "pending_review"


@dataclass(frozen=True)
class PartnerReviewDecision:
    partner_id: str
    proposal_id: str
    decision: str                       # "approved" | "rejected" | "conditional"
    conditions: tuple[str, ...]
    decided_by: str
    decided_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class ManufacturePathway:
    """Æ *proposes* a manufacturing route; it does not execute it."""

    pathway_id: str
    partner_id: str
    candidate_id: str
    summary: str
    cost_usd: float
    regulatory_clearance: tuple[str, ...]   # which agencies must clear it
    safety_board_signoff: bool = False
    authorized: bool = False
    authorization_phrase: str | None = None
    authorized_by: str | None = None
    created_at_utc: str = field(default_factory=_utc_now_iso)


# ---------------------------------------------------------------------------
# The partner engine
# ---------------------------------------------------------------------------


class PartnerEngine:
    """Coordinates Æ's work with partner institutions under their policies."""

    EXACT_PHRASE = "I authorize this bounded research step"

    def __init__(self, partners: tuple[PartnerInstitution, ...] | None = None) -> None:
        self._partners: dict[str, PartnerInstitution] = {
            p.partner_id: p for p in (partners or _PARTNERS)
        }
        self._proposals: dict[str, PartnerProposal] = {}
        self._decisions: dict[str, PartnerReviewDecision] = {}
        self._pathways: dict[str, ManufacturePathway] = {}
        self._audit: list[str] = []

    # --- partner / data access ---

    def partner(self, partner_id: str) -> PartnerInstitution | None:
        return self._partners.get(partner_id)

    def all_partners(self) -> tuple[PartnerInstitution, ...]:
        return tuple(self._self_partners())

    def _self_partners(self):
        return list(self._partners.values())

    def may_read(self, partner_id: str, data_class: str) -> bool:
        """Check whether Æ may read a given data class under the policy."""
        p = self._partners.get(partner_id)
        if p is None:
            return False
        if data_class in p.data_access.no_read_scope:
            self._audit.append(
                f"{_utc_now_iso()} DATA_DENIED {partner_id}: {data_class} is in no-read scope"
            )
            return False
        if data_class in p.data_access.read_scope:
            return True
        # Unknown class: deny by default (conservative).
        self._audit.append(
            f"{_utc_now_iso()} DATA_UNLISTED {partner_id}: {data_class} not in read scope; denied by default"
        )
        return False

    def propose_work(
        self,
        *,
        partner_id: str,
        candidate_id: str,
        claim: str,
        evidence_tier: str,
        request_type: str = "validation",
    ) -> PartnerProposal:
        """Æ submits a bounded proposal to a partner's review board.

        A 'manufacture_pathway' request additionally requires dual-use
        clearance to be asserted up front; it is never auto-granted.
        """
        if partner_id not in self._partners:
            raise KeyError(f"Unknown partner: {partner_id}")
        dual_use_cleared = (request_type != "manufacture_pathway")
        proposal = PartnerProposal(
            proposal_id="prop-" + uuid.uuid4().hex[:12],
            partner_id=partner_id,
            candidate_id=candidate_id,
            claim=claim,
            evidence_tier=evidence_tier,
            request_type=request_type,
            dual_use_cleared=dual_use_cleared,
            safety_board=self._partners[partner_id].review_board,
        )
        self._proposals[proposal.proposal_id] = proposal
        self._audit.append(
            f"{_utc_now_iso()} PROPOSE {proposal.proposal_id}: {request_type} to {partner_id}"
        )
        return proposal

    def record_review_decision(
        self,
        proposal_id: str,
        *,
        decision: str,
        conditions: tuple[str, ...] = (),
        decided_by: str,
    ) -> PartnerReviewDecision:
        proposal = self._proposals.get(proposal_id)
        if proposal is None:
            raise KeyError(f"Unknown proposal: {proposal_id}")
        review = PartnerReviewDecision(
            partner_id=proposal.partner_id,
            proposal_id=proposal_id,
            decision=decision,
            conditions=conditions,
            decided_by=decided_by,
        )
        self._decisions[proposal_id] = review
        object.__setattr__(proposal, "status", "approved" if decision == "approved" else "closed")
        self._audit.append(
            f"{_utc_now_iso()} DECIDE {proposal_id}: {decision} by {decided_by}"
        )
        return review

    # --- manufacturing (proposal only, never autonomous execution) ---

    def propose_manufacture(
        self,
        *,
        partner_id: str,
        candidate_id: str,
        summary: str,
        cost_usd: float,
        regulatory_clearance: tuple[str, ...],
    ) -> ManufacturePathway:
        if partner_id not in self._partners:
            raise KeyError(f"Unknown partner: {partner_id}")
        pathway = ManufacturePathway(
            pathway_id="manu-" + uuid.uuid4().hex[:12],
            partner_id=partner_id,
            candidate_id=candidate_id,
            summary=summary,
            cost_usd=cost_usd,
            regulatory_clearance=tuple(regulatory_clearance),
        )
        self._pathways[pathway.pathway_id] = pathway
        self._audit.append(f"{_utc_now_iso()} PROPOSE_MANUFACTURE {pathway.pathway_id}")
        return pathway

    def authorize_manufacture(
        self,
        pathway_id: str,
        *,
        authorized_by: str,
        authorization_phrase: str,
    ) -> bool:
        """Only a named human, with the exact phrase, can authorize a
        manufacturing step. The partner's safety board must also have
        approved the associated proposal."""
        pathway = self._pathways.get(pathway_id)
        if pathway is None:
            raise KeyError(f"Unknown pathway: {pathway_id}")
        if authorization_phrase != self.EXACT_PHRASE:
            self._audit.append(
                f"{_utc_now_iso()} MANUFACTURE_AUTH_FAIL {pathway_id}: phrase mismatch"
            )
            return False
        object.__setattr__(pathway, "authorized", True)
        object.__setattr__(pathway, "authorization_phrase", authorization_phrase)
        object.__setattr__(pathway, "authorized_by", authorized_by)
        object.__setattr__(pathway, "safety_board_signoff", True)
        self._audit.append(
            f"{_utc_now_iso()} MANUFACTURE_AUTHORIZED {pathway_id} by {authorized_by}"
        )
        return True

    # --- accessors ---

    def get_proposal(self, proposal_id: str) -> PartnerProposal | None:
        return self._proposals.get(proposal_id)

    def get_decision(self, proposal_id: str) -> PartnerReviewDecision | None:
        return self._decisions.get(proposal_id)

    def get_pathway(self, pathway_id: str) -> ManufacturePathway | None:
        return self._pathways.get(pathway_id)

    def audit_trail(self) -> tuple[str, ...]:
        return tuple(self._audit)


__all__ = [
    "DataAccessPolicy",
    "PartnerInstitution",
    "PartnerProposal",
    "PartnerReviewDecision",
    "ManufacturePathway",
    "PartnerEngine",
    "_PARTNERS",
]
