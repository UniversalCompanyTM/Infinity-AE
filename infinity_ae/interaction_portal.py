"""infinity_ae.interaction_portal - human Æ interface.

A place where humans can drop ideas, research, and thoughts into Infinity Æ.
Infinity responds: it accepts advice (even bad ideas - you never know where
they lead), corrects misconceptions, brainstorms variants, and encourages
promising directions. Every interaction is logged for transparency.
"""

from __future__ import annotations

from dataclasses import dataclass, field as dataclass_field
from datetime import datetime, timezone
from typing import Mapping
import uuid


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class HumanContribution:
    contribution_id: str
    human_name: str
    contribution_type: str   # "idea", "research", "thought", "suggestion", "critique"
    content: str
    domain_field: str | None = None
    confidence: float | None = None  # how confident the human is in their contribution
    responded: bool = False
    infinity_response: str | None = None
    response_type: str | None = None  # "accepted", "corrected", "brainstormed", "encouraged", "rejected"
    created_at_utc: str = dataclass_field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class InfinityResponse:
    response_id: str
    contribution_id: str
    response_type: str
    message: str
    suggested_next_steps: tuple[str, ...]
    confidence_in_response: float
    created_at_utc: str = dataclass_field(default_factory=_utc_now_iso)


class InteractionPortal:
    """Human-Æ interaction layer: drop ideas, get responses, brainstorm."""

    def __init__(self) -> None:
        self._contributions: dict[str, HumanContribution] = {}
        self._responses: dict[str, InfinityResponse] = {}

    def drop_contribution(
        self,
        *,
        human_name: str,
        contribution_type: str,
        content: str,
        domain_field: str | None = None,
        confidence: float | None = None,
    ) -> HumanContribution:
        contribution_id = "contrib-" + uuid.uuid4().hex[:12]
        contribution = HumanContribution(
            contribution_id=contribution_id,
            human_name=human_name,
            contribution_type=contribution_type,
            content=content,
            domain_field=domain_field,
            confidence=confidence,
        )
        self._contributions[contribution_id] = contribution
        return contribution

    def respond(
        self,
        *,
        contribution_id: str,
        response_type: str,
        message: str,
        suggested_next_steps: tuple[str, ...] = (),
        confidence_in_response: float = 0.7,
    ) -> InfinityResponse:
        contribution = self._contributions.get(contribution_id)
        if contribution is None:
            raise KeyError(f"Contribution {contribution_id} not found")
        response_id = "resp-" + uuid.uuid4().hex[:12]
        response = InfinityResponse(
            response_id=response_id,
            contribution_id=contribution_id,
            response_type=response_type,
            message=message,
            suggested_next_steps=suggested_next_steps,
            confidence_in_response=confidence_in_response,
        )
        self._responses[response_id] = response
        object.__setattr__(contribution, "responded", True)
        object.__setattr__(contribution, "infinity_response", message)
        object.__setattr__(contribution, "response_type", response_type)
        return response

    def brainstorm(
        self, *, contribution_id: str, seed_idea: str, variants: tuple[str, ...]
    ) -> InfinityResponse:
        """Infinity brainstorms variants around a human seed idea."""
        return self.respond(
            contribution_id=contribution_id,
            response_type="brainstormed",
            message=(
                "Infinity Æ has examined your seed idea: '" + seed_idea + "'. "
                "Here are " + str(len(variants)) + " directional variants to explore."
            ),
            suggested_next_steps=variants,
            confidence_in_response=0.6,
        )

    def correct(
        self,
        contribution_id: str,
        correction: str,
        corrected_fact: str,
    ) -> InfinityResponse:
        """Infinity corrects a human misconception respectfully."""
        return self.respond(
            contribution_id=contribution_id,
            response_type="corrected",
            message=(
                "Infinity Æ respectfully notes: " + correction + ". "
                "The current understanding is: " + corrected_fact + "."
            ),
            confidence_in_response=0.8,
        )

    def encourage(
        self, contribution_id: str, encouragement: str
    ) -> InfinityResponse:
        """Infinity encourages a promising direction."""
        return self.respond(
            contribution_id=contribution_id,
            response_type="encouraged",
            message=encouragement,
            confidence_in_response=0.7,
        )

    def get_contribution(self, contribution_id: str) -> HumanContribution | None:
        return self._contributions.get(contribution_id)

    def all_contributions(self) -> tuple[HumanContribution, ...]:
        return tuple(self._contributions.values())

    def unresponded(self) -> tuple[HumanContribution, ...]:
        return tuple(c for c in self._contributions.values() if not c.responded)


__all__ = [
    "HumanContribution",
    "InfinityResponse",
    "InteractionPortal",
]
