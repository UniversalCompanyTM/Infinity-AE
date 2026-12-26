"""infinity_ae.domain_awareness - what Æ knows about every field of excellence.

The user's point: Æ should *know* the projects in each domain — what they
entail, what their purpose is, how they are verified, and what counts as
excellence there. This module is that knowledge, structured so Æ can pick
the right verification style for any problem, in any field, from chemistry
and physics to history, music, art, and government.

Each `DomainProfile` captures:
* the field's **purpose** (why it exists)
* its **characteristic problems** (what Æ should be able to work on)
* its **oracle character** (how a result gets settled - a hard experiment,
  a kernel check, a peer-review consensus, an audience response, ...)
* its **excellence criteria** (what "perfect" means here)
* its **evidence discipline** (which `Discipline` governs it)

The profiles are data, not hardcoded logic. Æ reads them to adapt its
Frame/Survey/Verify behavior to the field. A music problem is not verified
like a chemistry problem; a government policy is not verified like a
theorem.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping

from .schemas import Discipline, Domain, DOMAIN_TO_DISCIPLINE


@dataclass(frozen=True)
class DomainProfile:
    domain: Domain
    discipline: Discipline
    purpose: str
    characteristic_problems: tuple[str, ...]
    oracle_character: str          # how a result is settled in this field
    excellence_criteria: tuple[str, ...]
    hard_laws: tuple[str, ...]      # invariants specific to this field
    notes: str = ""


# ---------------------------------------------------------------------------
# Profiles - one per Domain, data-driven (never hardcoded logic)
# ---------------------------------------------------------------------------


_PROFILES: Mapping[Domain, DomainProfile] = {
    Domain.MEDICINE: DomainProfile(
        domain=Domain.MEDICINE,
        discipline=Discipline.HARD_SCIENCE,
        purpose="Prevent, diagnose, and treat human disease with safety and equity.",
        characteristic_problems=(
            "latent-reservoir clearance", "multi-clade vaccine design",
            "off-target minimization", "cold-chain-free delivery",
        ),
        oracle_character=(
            "Tier-3 is a regulated trial or a kernel-validated assay; "
            "simulation is always a surrogate, never a cure claim."
        ),
        excellence_criteria=(
            "replication across populations", "equitable access",
            "safety floor respected", "cost-per-outcome within ceiling",
        ),
        hard_laws=("consent_and_ethics", "no_bone_marrow_ablation_required", "mass_conservation"),
    ),
    Domain.CHEMISTRY: DomainProfile(
        domain=Domain.CHEMISTRY,
        discipline=Discipline.HARD_SCIENCE,
        purpose="Understand and control matter at the molecular level.",
        characteristic_problems=(
            "selective synthesis", "reaction yield maximization",
            "electrolyte stability", "earth-abundant substitution",
        ),
        oracle_character=(
            "Spectroscopy (NMR/MS) + reproducible lab replication; "
            "a computed structure is a hypothesis until a spectrum confirms it."
        ),
        excellence_criteria=(
            "reproducible yield", "selectivity", "atom economy", "safety of byproducts",
        ),
        hard_laws=("mass_conservation", "molecular_valence", "thermodynamic_feasibility"),
    ),
    Domain.PHYSICS: DomainProfile(
        domain=Domain.PHYSICS,
        discipline=Discipline.HARD_SCIENCE,
        purpose="Explain the behavior of matter and energy via first principles.",
        characteristic_problems=(
            "quantum control", "condensed-matter properties",
            "plasmon resonance design", "measurement back-action",
        ),
        oracle_character=(
            "Theory + reproducible experiment; a simulation is a model, "
            "never a substitute for a measured spectrum."
        ),
        excellence_criteria=(
            "reproducible measurement", "parameter uncertainty reported",
            "consistency with conservation laws",
        ),
        hard_laws=("energy_conservation", "carnot_limit", "no_superluminal", "uncertainty_principle"),
    ),
    Domain.HISTORY_GOVERNMENT: DomainProfile(
        domain=Domain.HISTORY_GOVERNMENT,
        discipline=Discipline.HUMANITIES,
        purpose="Understand how societies have been organized and why.",
        characteristic_problems=(
            "primary-source triangulation", "policy impact attribution",
            "constitutional interpretation", "era context reconstruction",
        ),
        oracle_character=(
            "Peer-reviewed historiography + primary-source triangulation; "
            "no single source settles a claim."
        ),
        excellence_criteria=(
            "multi-source triangulation", "temporal context", "bias acknowledged",
            "reproducibility of the argument chain",
        ),
        hard_laws=("source_authenticity", "no_anachronism", "presentism_flagged"),
    ),
    Domain.MATHEMATICS: DomainProfile(
        domain=Domain.MATHEMATICS,
        discipline=Discipline.FORMAL,
        purpose="Establish truth by deductive proof.",
        characteristic_problems=(
            "theorem verification", "combinatorial optimization",
            "algorithm correctness", "conjecture falsification",
        ),
        oracle_character=(
            "A kernel-checked formal proof is ground truth within its logic; "
            "an unproved conjecture is never a claim of truth."
        ),
        excellence_criteria=(
            "kernel-accepted proof", "no `sorry`", "dependency chain closed",
            "tight bounds stated",
        ),
        hard_laws=("no_undeclared_assumption", "no_hiding_contradiction", "no_infinite_descent_invalid"),
    ),
    Domain.LANGUAGES: DomainProfile(
        domain=Domain.LANGUAGES,
        discipline=Discipline.HUMANITIES,
        purpose="Enable precise communication and translation across cultures.",
        characteristic_problems=(
            "machine translation fidelity", "morphological parsing",
            "dialect classification", "rarity / low-resource modeling",
        ),
        oracle_character=(
            "Human-rated fidelity on held-out corpora; a BLEU-style score is "
            "necessary but not sufficient for meaning."
        ),
        excellence_criteria=(
            "fluent + faithful", "rare-word handling", "cultural register preserved",
            "grammar compliance",
        ),
        hard_laws=("no_mis-translation_of_key_terms", "register_preserved"),
    ),
    Domain.GEOGRAPHY: DomainProfile(
        domain=Domain.GEOGRAPHY,
        discipline=Discipline.SOCIAL_ECON,
        purpose="Relate people, places, and environments.",
        characteristic_problems=(
            "climate impact mapping", "population mobility",
            "resource distribution", "boundary / sovereignty disputes",
        ),
        oracle_character=(
            "Remote sensing + ground-truth sampling; a map is a model "
            "with an explicit uncertainty surface."
        ),
        excellence_criteria=(
            "spatial accuracy", "scale declared", "ground truth", "fairness across regions",
        ),
        hard_laws=("scale_declared", "no_fabricated_coords", "provenance_of_data"),
    ),
    Domain.MUSIC: DomainProfile(
        domain=Domain.MUSIC,
        discipline=Discipline.ARTISTIC,
        purpose="Organize sound in time to produce meaning and experience.",
        characteristic_problems=(
            "composition from a theme", "harmonic analysis",
            "rhythmic transposition across scales", "timbre synthesis",
        ),
        oracle_character=(
            "Auditory + structural analysis; 'excellence' is judged by trained "
            "listeners and formal criteria (coherence, novelty, resolution)."
        ),
        excellence_criteria=(
            "structural coherence", "expressive intent", "technical craft", "originality",
        ),
        hard_laws=("tonal_consistency_or_declared_atonality", "no_phantom_notes"),
    ),
    Domain.ART_CRAFT: DomainProfile(
        domain=Domain.ART_CRAFT,
        discipline=Discipline.ARTISTIC,
        purpose="Materialize ideas into visual / tactile form.",
        characteristic_problems=(
            "composition from a concept", "material feasibility",
            "restoration of a work", "craft reproducibility",
        ),
        oracle_character=(
            "Critique + physical feasibility check; the work must be "
            "buildable and legible to a trained eye."
        ),
        excellence_criteria=(
            "concept clarity", "technical execution", "material honesty", "provenance",
        ),
        hard_laws=("material_honesty", "no_fake_provenance", "structural_feasibility"),
    ),
    Domain.RELIGIONS: DomainProfile(
        domain=Domain.RELIGIONS,
        discipline=Discipline.HUMANITIES,
        purpose="Understand the world's traditions and their living practice.",
        characteristic_problems=(
            "textual criticism", "comparative theology",
            "ritual documentation", "interfaith framing",
        ),
        oracle_character=(
            "Scholarly peer review + primary-text fidelity; respectful "
            "distance, no proselytizing, no mockery."
        ),
        excellence_criteria=(
            "textual fidelity", "context sensitivity", "respectful neutrality", "cross-referencing",
        ),
        hard_laws=("no_misquotation", "respectful_handling", "no_conflation_of_distinct_traditions"),
    ),
    Domain.TECHNOLOGY: DomainProfile(
        domain=Domain.TECHNOLOGY,
        discipline=Discipline.ENGINEERING_TECH,
        purpose="Build reliable systems that do useful work.",
        characteristic_problems=(
            "correctness of a component", "performance under load",
            "failure-mode coverage", "security property verification",
        ),
        oracle_character=(
            "Test suites + formal verification for safety-critical paths; "
            "a benchmark is a lower bound, not a proof."
        ),
        excellence_criteria=(
            "reliability", "maintainability", "measured performance", "documented failure modes",
        ),
        hard_laws=("no_silent_failure", "no_untested_critical_path", "security_not_optional"),
    ),
    Domain.LITERATURE: DomainProfile(
        domain=Domain.LITERATURE,
        discipline=Discipline.HUMANITIES,
        purpose="Read, write, and interpret written works with rigor and empathy.",
        characteristic_problems=(
            "close reading", "thematic analysis across cultures",
            "intertextual mapping", "narrative-structure formalization",
        ),
        oracle_character=(
            "Trained critical reading + formal structural analysis; "
            "a study framework (lenses + rubric) structures the argument."
        ),
        excellence_criteria=(
            "textual fidelity", "multiple perspectives", "thematic depth", "critical reasoning",
        ),
        hard_laws=("no_misquotation", "no_conflation_of_distinct_works", "context_sensitive"),
    ),
}


class DomainAwareness:
    """The query surface for 'what does Æ know about field X?'."""

    def __init__(self, profiles: Mapping[Domain, DomainProfile] | None = None) -> None:
        self._profiles: dict[Domain, DomainProfile] = dict(profiles or _PROFILES)

    def profile(self, domain: Domain) -> DomainProfile:
        if domain not in self._profiles:
            # Fall back to a generic profile rather than guessing.
            generic = DomainProfile(
                domain=domain,
                discipline=DOMAIN_TO_DISCIPLINE.get(domain, Discipline.HARD_SCIENCE),
                purpose="Underspecified field; treat conservatively.",
                characteristic_problems=(),
                oracle_character="Requires a domain-expert oracle; not assumed.",
                excellence_criteria=("reproducible", "peer-reviewed", "bias acknowledged"),
                hard_laws=("epistemic_honesty",),
            )
            self._profiles[domain] = generic
            return generic
        return self._profiles[domain]

    def all_profiles(self) -> tuple[DomainProfile, ...]:
        return tuple(self._profiles.values())

    def domains_by_discipline(self, discipline: Discipline) -> tuple[Domain, ...]:
        return tuple(
            d for d, p in self._profiles.items() if p.discipline == discipline
        )

    def settle_style(self, domain: Domain) -> str:
        """One line: how a result in this field gets settled."""
        return self.profile(domain).oracle_character


__all__ = [
    "DomainProfile",
    "DomainAwareness",
    "_PROFILES",
]
