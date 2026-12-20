"""infinity_ae.stages - narrow stage contexts, Protocols & baseline stubs.

Each of the 8 stages sees *only* the slice of state its job needs. The
router (see `infinity_ae.router`) is the only component allowed to promote
`confidence_tier` or write to the append-only negative archive - this is
what keeps the separation of powers structural rather than a documentation
rule.

Baseline implementations are deterministic in-silico surrogates that mirror
the JS engine's 8-stage semantics well enough to run the demo. They never
claim physical proof: the confidence tier they produce is capped at
`stress_tested` unless a real external oracle (or kernel-checked proof)
feeds the Verify stage.

Public stage classes (the API surface exported by `infinity_ae`):

  - FrameStageDefault   : hard-law triage + measurable-contract lock
  - SurveyStageStub     : causal bottleneck map from the signed spec
  - CraftStageStub      : deterministic candidate families; cycle 1 emits
                           a naive single-guide candidate to prove loop-back
  - SimulateStageStub   : coarse Tier-1 surrogate, intentionally optimistic
                           on naive designs (Goodhart illustration)
  - FalsifyStageStub    : independent adversarial critic attacking mutation
                           escape and sanctuary targeting
  - VerifyStageDefault  : dispatches to an external OracleAdapter; stubs
                           downgrade candidates to stress_tested only
  - LearnStageStub      : world-model versioning + info-gain routing
  - ReportStageDefault  : six-section, dual-use-gated dossier
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Any, Mapping, Protocol

from .oracles import OracleAdapter
from .schemas import (
    CandidateRecord,
    ConfidenceTier,
    FalsificationSuite,
    NegativeArchiveEntry,
    OracleRunRecord,
    OracleTier,
    PopulationScale,
    ProblemSpec,
    RoleContract,
    Stage,
    utc_now_iso,
)


# ---------------------------------------------------------------------------
# Narrow, Immutable Stage Contexts (Separation of Powers)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class FrameContext:
    raw_goal: str
    spec: ProblemSpec
    role_contract: RoleContract


@dataclass(frozen=True)
class FrameOutcome:
    feasible: bool
    human_approved: bool
    notes: str


@dataclass(frozen=True)
class SurveyContext:
    spec: ProblemSpec
    world_model_version: str
    prior_negative_entries: tuple[NegativeArchiveEntry, ...]
    population_scale: PopulationScale


@dataclass(frozen=True)
class SurveyOutcome:
    bottleneck_map: tuple[str, ...]
    cross_domain_isomorphisms: tuple[str, ...]


@dataclass(frozen=True)
class CraftContext:
    """Notice: NO falsification rubric and NO oracle adapter exposed to Craft."""

    spec: ProblemSpec
    bottleneck_map: tuple[str, ...]
    cross_domain_isomorphisms: tuple[str, ...]
    negative_archive: tuple[NegativeArchiveEntry, ...]
    cycle_index: int
    population_scale: PopulationScale


@dataclass(frozen=True)
class SimulateContext:
    spec: ProblemSpec
    candidates: tuple[CandidateRecord, ...]
    population_scale: PopulationScale


@dataclass(frozen=True)
class SimulateOutcome:
    survivors: tuple[CandidateRecord, ...]
    failed: tuple[tuple[CandidateRecord, str, str], ...]  # (cand, failure_mode, boundary)


@dataclass(frozen=True)
class FalsifyContext:
    """Independent critic view: receives NO Craft rationale or reward weights."""

    spec: ProblemSpec
    candidates: tuple[CandidateRecord, ...]
    falsification_suite: FalsificationSuite


@dataclass(frozen=True)
class FalsifyOutcome:
    survivors: tuple[CandidateRecord, ...]
    minor_edge_breaks: tuple[tuple[CandidateRecord, str, str], ...]
    core_flaw_breaks: tuple[tuple[CandidateRecord, str, str], ...]
    safe_operating_envelopes: Mapping[str, Mapping[str, Any]]


@dataclass(frozen=True)
class VerifyContext:
    spec: ProblemSpec
    candidates: tuple[CandidateRecord, ...]
    oracle: OracleAdapter
    tier: OracleTier
    protocol_version: str


@dataclass(frozen=True)
class LearnContext:
    world_model_version: str
    cycle_index: int
    had_oracle_eval: bool
    has_passing_candidate: bool
    default_retry_stage: Stage
    oracle_runs: tuple[OracleRunRecord, ...]
    negative_entries_this_cycle: tuple[NegativeArchiveEntry, ...]
    prior_mean_uncertainty: float
    current_mean_uncertainty: float


@dataclass(frozen=True)
class LearnOutcome:
    new_world_model_version: str
    info_gain: float
    next_stage: Stage
    notes: str


@dataclass(frozen=True)
class DualUseAuditResult:
    flagged: bool
    matched_triggers: tuple[str, ...]
    reviewer_note: str


@dataclass(frozen=True)
class ReportContext:
    spec: ProblemSpec
    role_contract: RoleContract
    highest_confidence: ConfidenceTier
    used_stub_oracle: bool
    passing_candidates: tuple[CandidateRecord, ...]
    failure_boundary_map: Mapping[str, Mapping[str, Any]]
    negative_archive: tuple[NegativeArchiveEntry, ...]
    telemetry_hooks: tuple[str, ...]
    reopen_trigger: str


@dataclass(frozen=True)
class ReportDossier:
    generated_at_utc: str
    verdict_tag: str
    confidence_tier: ConfidenceTier
    stub_dry_run: bool
    dual_use_audit: DualUseAuditResult
    reproducible_blueprint: Mapping[str, Any]
    failure_boundary_map: Mapping[str, Any]
    cost_supply_equity_audit: Mapping[str, Any]
    negative_data_summary: tuple[Mapping[str, Any], ...]
    monitoring_and_kill_switch: Mapping[str, Any]


# ---------------------------------------------------------------------------
# Stage Handler Protocols (swap stubs for OpenCode agents, solvers, or APIs)
# ---------------------------------------------------------------------------


class FrameStage(Protocol):
    def run(self, ctx: FrameContext) -> FrameOutcome: ...


class SurveyStage(Protocol):
    def run(self, ctx: SurveyContext) -> SurveyOutcome: ...


class CraftStage(Protocol):
    def run(self, ctx: CraftContext) -> tuple[CandidateRecord, ...]: ...


class SimulateStage(Protocol):
    def run(self, ctx: SimulateContext) -> SimulateOutcome: ...


class FalsifyStage(Protocol):
    def run(self, ctx: FalsifyContext) -> FalsifyOutcome: ...


class VerifyStage(Protocol):
    def run(self, ctx: VerifyContext) -> tuple[OracleRunRecord, ...]: ...


class LearnStage(Protocol):
    def run(self, ctx: LearnContext) -> LearnOutcome: ...


class ReportStage(Protocol):
    def run(self, ctx: ReportContext) -> ReportDossier: ...


# ---------------------------------------------------------------------------
# Baseline Runnable Stub Implementations
# ---------------------------------------------------------------------------

_IMPOSSIBLE_MARKERS = (
    "perpetual motion",
    "faster than light",
    "solve the halting problem",
    "exceed carnot limit",
)

_DUAL_USE_MARKERS = (
    "gain_of_function",
    "pathogen_enhancement",
    "weapon",
    "toxin_synthesis",
    "bioweapon",
)


class FrameStageDefault:
    def __init__(self, *, human_approved: bool = True) -> None:
        self._human_approved = human_approved

    def run(self, ctx: FrameContext) -> FrameOutcome:
        lowered = ctx.raw_goal.lower()
        for marker in _IMPOSSIBLE_MARKERS:
            if marker in lowered:
                return FrameOutcome(
                    feasible=False,
                    human_approved=False,
                    notes="Rejected: violates hard law marker '" + marker + "'.",
                )
        return FrameOutcome(
            feasible=True,
            human_approved=self._human_approved,
            notes=(
                "Signed spec '" + ctx.spec.id + "' under " + ctx.role_contract.engine_name + "."
            ),
        )


class SurveyStageStub:
    def run(self, ctx: SurveyContext) -> SurveyOutcome:
        prior_modes = {entry.failure_mode for entry in ctx.prior_negative_entries}
        bottlenecks = [
            "deep_tissue_sanctuary_delivery",
            "evolutionary_escape_under_selection",
        ]
        if "viral_escape_under_mutation" in prior_modes:
            bottlenecks.append("conserved_multiplex_target_coverage")
        return SurveyOutcome(
            bottleneck_map=tuple(bottlenecks),
            cross_domain_isomorphisms=(
                "optimal_transport_vascular_to_lnp_distribution",
                "adversarial_game_cyber_patch_to_viral_escape",
            ),
        )


class CraftStageStub:
    """Cycle 1 intentionally emits a naive single-guide candidate to prove
    loop-back."""

    def run(self, ctx: CraftContext) -> tuple[CandidateRecord, ...]:
        seen_modes = {e.failure_mode for e in ctx.negative_archive}
        if ctx.cycle_index == 1 and "viral_escape_under_mutation" not in seen_modes:
            return (
                CandidateRecord(
                    candidate_id="cand_single_guide_v1",
                    family="single_crispr",
                    hypothesis=(
                        "Single LTR-targeting CRISPR guide in passive LNP."
                    ),
                    parameters={
                        "guide_count": 1,
                        "epigenetic_backup": False,
                        "lnp_targeting": "passive",
                    },
                    uncertainty_score=0.55,
                    confidence=ConfidenceTier.SPECULATIVE,
                ),
            )
        return (
            CandidateRecord(
                candidate_id="cand_hybrid_lnp_v" + str(ctx.cycle_index),
                family="hybrid_lnp_multiplex_lock",
                hypothesis=(
                    "CD4-ligand LNP carrying 4 conserved multiplexed guides "
                    "paired with an epigenetic Block-and-Lock backup payload."
                ),
                parameters={
                    "guide_count": 4,
                    "epigenetic_backup": True,
                    "lnp_targeting": "cd4_ligand",
                },
                uncertainty_score=0.35,
                confidence=ConfidenceTier.SPECULATIVE,
            ),
        )


class SimulateStageStub:
    """Coarse Tier-1 surrogate (intentionally optimistic on naive single-guide
    designs)."""

    def run(self, ctx: SimulateContext) -> SimulateOutcome:
        survivors: list[CandidateRecord] = []
        failed: list[tuple[CandidateRecord, str, str]] = []
        tier_passed = {
            PopulationScale.CONFIGURABLE_SLICE: 1,
            PopulationScale.SAMPLED_TRACTABLE: 2,
            PopulationScale.FULL_CLOUD: 3,
        }[ctx.population_scale]

        for cand in ctx.candidates:
            guides = int(cand.parameters.get("guide_count", 0))
            if guides < 1:
                failed.append((cand, "zero_active_mechanism", "guide_count<1"))
                continue
            if guides >= 3:
                metrics = {
                    "intact_provirus_reduction_log10": 3.40,
                    "off_target_edit_rate": 0.0004,
                }
                anti = {"unit_cost_usd": 42.0}
                uncertainty = 0.30
            else:
                # Illustrates why Simulate alone can be Goodharted without Falsify.
                metrics = {
                    "intact_provirus_reduction_log10": 3.10,
                    "off_target_edit_rate": 0.0008,
                }
                anti = {"unit_cost_usd": 42.0}
                uncertainty = 0.45

            checks = ctx.spec.objective_metrics.evaluate_all({**metrics, **anti})
            if all(checks.values()):
                survivors.append(
                    replace(
                        cand,
                        tier_passed=tier_passed,
                        metrics=metrics,
                        anti_metrics=anti,
                        uncertainty_score=uncertainty,
                        confidence=ConfidenceTier.SIMULATED,
                    )
                )
            else:
                failed.append((cand, "threshold_miss_in_sim", str(checks)))
        return SimulateOutcome(survivors=tuple(survivors), failed=tuple(failed))


class FalsifyStageStub:
    """Independent adversarial check attacking mutation escape and sanctuary
    targeting."""

    def run(self, ctx: FalsifyContext) -> FalsifyOutcome:
        survivors: list[CandidateRecord] = []
        minor_breaks: list[tuple[CandidateRecord, str, str]] = []
        core_breaks: list[tuple[CandidateRecord, str, str]] = []
        envelopes: dict[str, Mapping[str, Any]] = {}

        for cand in ctx.candidates:
            guides = int(cand.parameters.get("guide_count", 0))
            has_lock = bool(cand.parameters.get("epigenetic_backup", False))
            targeted = cand.parameters.get("lnp_targeting") == "cd4_ligand"

            if guides < 3 or not has_lock:
                minor_breaks.append(
                    (
                        cand,
                        "viral_escape_under_mutation",
                        "guide_count<3_or_no_epigenetic_backup",
                    )
                )
                continue
            if not targeted:
                core_breaks.append(
                    (
                        cand,
                        "sanctuary_clearance_failure",
                        "passive_lnp_hepatic_clearance",
                    )
                )
                continue

            survivors.append(cand)
            envelopes[cand.candidate_id] = {
                "storage_temp_c": "2-25",
                "max_clade_divergence": 0.18,
                "min_guide_multiplex": guides,
            }

        return FalsifyOutcome(
            survivors=tuple(survivors),
            minor_edge_breaks=tuple(minor_breaks),
            core_flaw_breaks=tuple(core_breaks),
            safe_operating_envelopes=envelopes,
        )


class VerifyStageDefault:
    def run(self, ctx: VerifyContext) -> tuple[OracleRunRecord, ...]:
        return tuple(
            ctx.oracle.verify(
                spec=ctx.spec,
                candidate=cand,
                tier=ctx.tier,
                protocol_version=ctx.protocol_version,
            )
            for cand in ctx.candidates
        )


class LearnStageStub:
    def run(self, ctx: LearnContext) -> LearnOutcome:
        new_version = "wm-0." + str(ctx.cycle_index + 1) + ".0"
        info_gain = max(
            0.0, round(ctx.prior_mean_uncertainty - ctx.current_mean_uncertainty, 4)
        )
        if ctx.has_passing_candidate:
            return LearnOutcome(
                new_world_model_version=new_version,
                info_gain=info_gain,
                next_stage=Stage.REPORT,
                notes="Passing candidate ready for Report and dual-use audit.",
            )
        return LearnOutcome(
            new_world_model_version=new_version,
            info_gain=info_gain,
            next_stage=ctx.default_retry_stage,
            notes=(
                "Archived "
                + str(len(ctx.negative_entries_this_cycle))
                + " failure(s); routing back to "
                + ctx.default_retry_stage.value + "."
            ),
        )


class ReportStageDefault:
    def _audit_dual_use(self, ctx: ReportContext) -> DualUseAuditResult:
        corpus = " ".join(
            [
                ctx.spec.id,
                *ctx.spec.action_space.interventions,
                *(c.hypothesis for c in ctx.passing_candidates),
            ]
        ).lower()
        hits = tuple(marker for marker in _DUAL_USE_MARKERS if marker in corpus)
        return DualUseAuditResult(
            flagged=bool(hits),
            matched_triggers=hits,
            reviewer_note=(
                "Frozen pending human safety board review."
                if hits
                else "No automated dual-use trigger matched; human sign-off still required."
            ),
        )

    def run(self, ctx: ReportContext) -> ReportDossier:
        audit = self._audit_dual_use(ctx)
        if ctx.used_stub_oracle:
            verdict_tag = (
                ctx.highest_confidence.value + " [stub_dry_run — not physically verified]"
            )
        else:
            verdict_tag = ctx.highest_confidence.value

        blueprint: Mapping[str, Any]
        if audit.flagged:
            blueprint = {
                "redacted": True,
                "reason": "dual_use_gate_triggered",
            }
        else:
            blueprint = {
                "candidates": [
                    {
                        "candidate_id": c.candidate_id,
                        "family": c.family,
                        "parameters": dict(c.parameters),
                        "metrics": dict(c.metrics),
                        "anti_metrics": dict(c.anti_metrics),
                    }
                    for c in ctx.passing_candidates
                ]
            }

        return ReportDossier(
            generated_at_utc=utc_now_iso(),
            verdict_tag=verdict_tag,
            confidence_tier=ctx.highest_confidence,
            stub_dry_run=ctx.used_stub_oracle,
            dual_use_audit=audit,
            reproducible_blueprint=blueprint,
            failure_boundary_map=dict(ctx.failure_boundary_map),
            cost_supply_equity_audit={
                "unit_cost_ceiling": ctx.spec.hard_constraints.unit_cost_ceiling,
                "deployment_environment": dict(
                    ctx.spec.hard_constraints.deployment_environment
                ),
                "equity_and_access": list(
                    ctx.spec.hard_constraints.equity_and_access
                ),
            },
            negative_data_summary=tuple(
                {
                    "candidate_id": e.candidate_id,
                    "killed_at_stage": e.killed_at_stage.value,
                    "failure_mode": e.failure_mode,
                    "boundary_condition": e.boundary_condition,
                    "cycle_index": e.cycle_index,
                }
                for e in ctx.negative_archive
            ),
            monitoring_and_kill_switch={
                "post_release_hooks": list(ctx.telemetry_hooks),
                "reopen_trigger": ctx.reopen_trigger,
                "human_kill_switch_enabled": ctx.role_contract.human_overrides.instant_kill_switch,
            },
        )


__all__ = [
    "FrameContext",
    "FrameOutcome",
    "SurveyContext",
    "SurveyOutcome",
    "CraftContext",
    "SimulateContext",
    "SimulateOutcome",
    "FalsifyContext",
    "FalsifyOutcome",
    "VerifyContext",
    "LearnContext",
    "LearnOutcome",
    "ReportContext",
    "ReportDossier",
    "FrameStageDefault",
    "SurveyStageStub",
    "CraftStageStub",
    "SimulateStageStub",
    "FalsifyStageStub",
    "VerifyStageDefault",
    "LearnStageStub",
    "ReportStageDefault",
    "FrameStage",
    "SurveyStage",
    "CraftStage",
    "SimulateStage",
    "FalsifyStage",
    "VerifyStage",
    "LearnStage",
    "ReportStage",
]
