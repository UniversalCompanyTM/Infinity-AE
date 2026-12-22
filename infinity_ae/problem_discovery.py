"""infinity_ae.problem_discovery - Infinity Æ finds its own problems.

The Æ is never handed a task list. It surveys recorded sources (past →
present → future data), lists the unsolved / impossible problems, and works
them. A human *may* contribute an idea, but the Æ is always active: it keeps
discovering, scoring, and queuing work on its own.

Each discovered problem carries a curiosity / advanceability score so the
portfolio can prioritize problems with a credible path of improvement over
merely-exotic dead ends.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping, Protocol
import uuid

from .schemas import Domain, FeasibilityClass, utc_now_iso


@dataclass(frozen=True)
class DiscoveredProblem:
    id: str
    raw_goal: str
    domain: Domain
    feasibility_class: FeasibilityClass
    priority_score: float          # 0..1, curiosity × advanceability
    source: str                    # which source adapter surfaced it
    discovered_at_utc: str
    invariants: tuple[str, ...] = ()
    notes: str = ""


class ProblemSource(Protocol):
    """A pluggable source of problems. The engine surveys sources itself."""

    source_id: str

    def discover(self) -> tuple[DiscoveredProblem, ...]: ...


class RecordedSourceAdapter:
    """Stub source adapter simulating a recorded-source survey
    (research gaps, patents, archives, forward-looking data)."""

    source_id = "recorded_sources_v1"

    # Seed problems across domains, each with a feasibility class and a
    # curiosity/advanceability score. A human can inject more at any time.
    _SEED: tuple[dict, ...] = (
        {
            "raw_goal": "Formal verification of memory-safe LNP ligand binding kinetics",
            "domain": Domain.FORMAL_MATH,
            "feasibility_class": FeasibilityClass.SEARCH_HARD,
            "priority_score": 0.82,
            "invariants": ("no_undefined_behavior", "memory_safety"),
            "notes": "Kernel-checked proof target; cheapest truth channel.",
        },
        {
            "raw_goal": "Eradicate latent HIV-1 reservoirs via scalable in vivo regimen",
            "domain": Domain.MEDICINE,
            "feasibility_class": FeasibilityClass.SEARCH_HARD,
            "priority_score": 0.76,
            "invariants": (
                "preserve_essential_host_gene_integrity",
                "no_bone_marrow_ablation_required",
            ),
            "notes": "High impact, slow tier-3 clock; needs physical oracle.",
        },
        {
            "raw_goal": "Earth-abundant battery electrolyte with >90% retention at 10k cycles",
            "domain": Domain.MATERIALS,
            "feasibility_class": FeasibilityClass.PHYSICALLY_BOUNDED,
            "priority_score": 0.71,
            "invariants": ("earth_abundant_only", "non_flammable"),
            "notes": "Materials moonshot; fast physical oracle available.",
        },
        {
            "raw_goal": "Multi-clade crop yield under drought without tertiary cold chain",
            "domain": Domain.AGRICULTURE,
            "feasibility_class": FeasibilityClass.DISTRIBUTION_HARD,
            "priority_score": 0.68,
            "invariants": ("multi_clade_coverage", "non_tertiary_clinic_deployable"),
            "notes": "Distribution-hard; field validation is the truth limit.",
        },
        {
            "raw_goal": "Wind-turbine fatigue life beyond 120k cycles with safety factor >= 1.5",
            "domain": Domain.ENGINEERING,
            "feasibility_class": FeasibilityClass.PHYSICALLY_BOUNDED,
            "priority_score": 0.65,
            "invariants": ("safety_factor_1_5", "recyclable_materials"),
            "notes": "Engineering rig oracle; bounded physical target.",
        },
        {
            "raw_goal": "Perpetual motion machine of the first kind",
            "domain": Domain.ENERGY,
            "feasibility_class": FeasibilityClass.PHYSICALLY_BOUNDED,
            "priority_score": 0.01,
            "invariants": ("energy_conservation",),
            "notes": "Rejected at Before-Frame: violates hard law.",
        },
    )

    def discover(self) -> tuple[DiscoveredProblem, ...]:
        problems: list[DiscoveredProblem] = []
        for item in self._SEED:
            problems.append(
                DiscoveredProblem(
                    id="prob-" + uuid.uuid4().hex[:12],
                    raw_goal=item["raw_goal"],
                    domain=item["domain"],
                    feasibility_class=item["feasibility_class"],
                    priority_score=item["priority_score"],
                    source=self.source_id,
                    discovered_at_utc=utc_now_iso(),
                    invariants=tuple(item.get("invariants", ())),
                    notes=item.get("notes", ""),
                )
            )
        return tuple(problems)


class ProblemDiscoveryEngine:
    """Surveys sources, discovers problems, ranks by curiosity × advanceability."""

    def __init__(self, sources: tuple[ProblemSource, ...] | None = None) -> None:
        self._sources: tuple[ProblemSource, ...] = sources or (
            RecordedSourceAdapter(),
        )
        self._discovered: dict[str, DiscoveredProblem] = {}

    def survey(self) -> tuple[DiscoveredProblem, ...]:
        """Run all source adapters and merge newly discovered problems."""
        for source in self._sources:
            for problem in source.discover():
                if problem.id not in self._discovered:
                    self._discovered[problem.id] = problem
        return tuple(sorted(self._discovered.values(), key=lambda p: -p.priority_score))

    def next_problem(self) -> DiscoveredProblem | None:
        """Return the highest-priority undiscovered problem, or None."""
        ordered = self.survey()
        return ordered[0] if ordered else None

    def all_discovered(self) -> tuple[DiscoveredProblem, ...]:
        return tuple(sorted(self._discovered.values(), key=lambda p: -p.priority_score))


__all__ = [
    "DiscoveredProblem",
    "ProblemSource",
    "RecordedSourceAdapter",
    "ProblemDiscoveryEngine",
]
