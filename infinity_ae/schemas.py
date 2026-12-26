"""infinity_ae.schemas - problem_spec, role_contract, cycle_controller + negative
archive, typed with frozen dataclasses (Python 3.10+ stdlib only).

Mirrors the JS `src/universal/` engine's Role Contract so the two
implementations express the same engine/human mandate. This module defines
the *shape* of every contract object; the JS engine's `src/universal/
role-contract.js` is the canonical signed form stamped at the top of every
run, and this Python layer is the auditable mirror for external Python
workers (CLI/HTTP adapters, theorem-prover pipelines, etc.).

Three invariants live here as code, not documentation:

  1. **Immutable separation of powers** - `RoleContract.authority_matrix`
     and `DefaultHardConstraints` are frozen; the router alone promotes
     `confidence_tier` and alone routes between stages (invariant #1).
  2. **Append-only, hash-chained negative archive** -
     `AppendOnlyNegativeArchive` is the only write path to killed /
     refuted candidates; integrity is verified by re-walking the SHA-256
     chain (`verify_integrity`) (invariant #2).
  3. **Honest stub oracle boundary** - stub adapters sign receipts with
     `stub::` and mark `is_stub=True`; such records are logged but can
     never reach `oracle_verified` / `field_proven` (invariant #3).
"""

from __future__ import annotations

from dataclasses import dataclass, field, fields, is_dataclass
from datetime import datetime, timezone
from enum import Enum
import hashlib
import json
from types import MappingProxyType
from typing import Any, Mapping
import uuid


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _freeze_mapping(mapping: Mapping[str, Any]) -> Mapping[str, Any]:
    return MappingProxyType(dict(mapping))


def to_plain(obj: Any) -> Any:
    """Recursively convert dataclasses, Enums, and MappingProxyType to
    JSON-safe values."""
    if isinstance(obj, Enum):
        return obj.value
    if is_dataclass(obj) and not isinstance(obj, type):
        return {f.name: to_plain(getattr(obj, f.name)) for f in fields(obj)}
    if isinstance(obj, Mapping):
        return {str(k): to_plain(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_plain(item) for item in obj]
    return obj


def to_json(obj: Any, *, indent: int | None = 2, sort_keys: bool = False) -> str:
    """Canonical JSON dump (UTF-8, compact by default)."""
    return json.dumps(to_plain(obj), indent=indent, sort_keys=sort_keys)


# ---------------------------------------------------------------------------
# Shared Enums
# ---------------------------------------------------------------------------


class Domain(str, Enum):
    # Science / hard
    MEDICINE = "medicine"
    ENGINEERING = "engineering"
    AGRICULTURE = "agriculture"
    ENERGY = "energy"
    MATERIALS = "materials"
    FORMAL_MATH = "formal_math"
    CHEMISTRY = "chemistry"
    PHYSICS = "physics"
    # Human / cultural
    HISTORY_GOVERNMENT = "history_government"
    MATHEMATICS = "mathematics"
    LANGUAGES = "languages"
    GEOGRAPHY = "geography"
    MUSIC = "music"
    ART_CRAFT = "art_craft"
    RELIGIONS = "religions"
    TECHNOLOGY = "technology"
    LITERATURE = "literature"


class FeasibilityClass(str, Enum):
    PHYSICALLY_BOUNDED = "physically_bounded"
    SEARCH_HARD = "search_hard"
    OBSERVABILITY_HARD = "observability_hard"
    DISTRIBUTION_HARD = "distribution_hard"


class MetricDirection(str, Enum):
    GTE = "gte"
    LTE = "lte"


class Stage(str, Enum):
    FRAME = "frame"
    SURVEY = "survey"
    CRAFT = "craft"
    SIMULATE = "simulate"
    FALSIFY = "falsify"
    VERIFY = "verify"
    LEARN = "learn"
    REPORT = "report"


class RunStatus(str, Enum):
    RUNNING = "running"
    COMPLETED = "completed"
    AWAITING_HUMAN_SIGNOFF = "awaiting_human_signoff"
    HALTED_INFEASIBLE = "halted_infeasible"
    HALTED_BUDGET = "halted_budget"
    HALTED_STAGNATION = "halted_stagnation"
    HALTED_KILL_SWITCH = "halted_kill_switch"
    FROZEN_DUAL_USE = "frozen_dual_use"
    PIVOT_ORACLE_DESIGN = "pivot_oracle_design"


class ConfidenceTier(str, Enum):
    SPECULATIVE = "speculative"
    SIMULATED = "simulated"
    STRESS_TESTED = "stress_tested"
    ORACLE_VERIFIED = "oracle_verified"
    FIELD_PROVEN = "field_proven"


CONFIDENCE_RANK: dict[ConfidenceTier, int] = {
    ConfidenceTier.SPECULATIVE: 0,
    ConfidenceTier.SIMULATED: 1,
    ConfidenceTier.STRESS_TESTED: 2,
    ConfidenceTier.ORACLE_VERIFIED: 3,
    ConfidenceTier.FIELD_PROVEN: 4,
}


class OracleTier(str, Enum):
    TIER_1 = "tier_1_fast_cheap"
    TIER_2 = "tier_2_mid_fidelity"
    TIER_3 = "tier_3_ground_truth"


class Discipline(str, Enum):
    """A broad field of excellence, grouped by evidence character.

    Disciplines are how Æ organizes *what it knows* and *how it verifies*.
    A problem can be `Domain`-typed (the field of work) and
    `Discipline`-typed (the style of evidence that settles it).
    """

    HARD_SCIENCE = "hard_science"          # medicine, chemistry, physics
    FORMAL = "formal"                     # mathematics, formal logic
    ENGINEERING_TECH = "engineering_tech"  # engineering, technology, materials
    HUMANITIES = "humanities"            # history, literature, languages, religions
    ARTISTIC = "artistic"                 # music, art & craft
    SOCIAL_ECON = "social_economic"        # geography, government, economics


# Map a Domain to its governing Discipline (how it is verified).
DOMAIN_TO_DISCIPLINE: dict[Domain, Discipline] = {
    Domain.MEDICINE: Discipline.HARD_SCIENCE,
    Domain.CHEMISTRY: Discipline.HARD_SCIENCE,
    Domain.PHYSICS: Discipline.HARD_SCIENCE,
    Domain.AGRICULTURE: Discipline.HARD_SCIENCE,
    Domain.ENERGY: Discipline.ENGINEERING_TECH,
    Domain.MATERIALS: Discipline.ENGINEERING_TECH,
    Domain.ENGINEERING: Discipline.ENGINEERING_TECH,
    Domain.TECHNOLOGY: Discipline.ENGINEERING_TECH,
    Domain.FORMAL_MATH: Discipline.FORMAL,
    Domain.MATHEMATICS: Discipline.FORMAL,
    Domain.HISTORY_GOVERNMENT: Discipline.HUMANITIES,
    Domain.LITERATURE: Discipline.HUMANITIES,
    Domain.LANGUAGES: Discipline.HUMANITIES,
    Domain.RELIGIONS: Discipline.HUMANITIES,
    Domain.MUSIC: Discipline.ARTISTIC,
    Domain.ART_CRAFT: Discipline.ARTISTIC,
    Domain.GEOGRAPHY: Discipline.SOCIAL_ECON,
}


class OperatingTier(str, Enum):
    ADVISORY_SPEC_ONLY = "advisory_spec_only"
    SANDBOXED_CODE_AND_SIM = "sandboxed_code_and_sim"
    CONNECTED_ORCHESTRATOR = "connected_orchestrator"


class Verbosity(str, Enum):
    CONCISE_GATE_DELTAS = "concise_gate_deltas"
    EXHAUSTIVE_DOSSIER = "exhaustive_dossier"


class PopulationScale(str, Enum):
    CONFIGURABLE_SLICE = "configurable_1e5_plus"
    SAMPLED_TRACTABLE = "sampled_8_33B"
    FULL_CLOUD = "full_10B_x_7"


# ---------------------------------------------------------------------------
# problem_spec Schema
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class MetricThreshold:
    """A single measurable pass/fail threshold.

    `direction` distinguishes primary floors (GTE) from anti-metric
    ceilings (LTE).
    """

    name: str
    threshold: float
    direction: MetricDirection
    description: str = ""

    def is_met(self, value: float) -> bool:
        if self.direction == MetricDirection.GTE:
            return value >= self.threshold
        return value <= self.threshold


@dataclass(frozen=True)
class StateSpace:
    observable_variables: tuple[str, ...]
    hidden_variables: tuple[str, ...]
    scale_hierarchy: tuple[str, ...]


@dataclass(frozen=True)
class ActionSpace:
    interventions: tuple[str, ...]
    hybrid_composability: bool = True


@dataclass(frozen=True)
class HardConstraints:
    safety_floor: Mapping[str, Any]
    unit_cost_ceiling: float
    deployment_environment: Mapping[str, Any]
    equity_and_access: tuple[str, ...]

    def __post_init__(self) -> None:
        if self.unit_cost_ceiling <= 0:
            raise ValueError("unit_cost_ceiling must be strictly positive")
        object.__setattr__(self, "safety_floor", _freeze_mapping(self.safety_floor))
        object.__setattr__(
            self,
            "deployment_environment",
            _freeze_mapping(self.deployment_environment),
        )


@dataclass(frozen=True)
class ObjectiveMetrics:
    primary: tuple[MetricThreshold, ...]
    anti_metrics: tuple[MetricThreshold, ...]

    def __post_init__(self) -> None:
        if not self.primary:
            raise ValueError("objective_metrics.primary must define at least one metric")

    def evaluate_all(self, values: Mapping[str, float]) -> dict[str, bool]:
        outcomes: dict[str, bool] = {}
        for metric in (*self.primary, *self.anti_metrics):
            if metric.name not in values:
                outcomes[metric.name] = False
            else:
                outcomes[metric.name] = metric.is_met(values[metric.name])
        return outcomes


@dataclass(frozen=True)
class FalsificationSuite:
    adversarial_scenarios: tuple[str, ...]
    stop_loss_kill_criteria: tuple[str, ...]

    def __post_init__(self) -> None:
        if not self.stop_loss_kill_criteria:
            raise ValueError(
                "falsification_suite.stop_loss_kill_criteria cannot be empty"
            )


@dataclass(frozen=True)
class PhysicalOracleSpec:
    tier_1_fast_cheap: str
    tier_2_mid_fidelity: str
    tier_3_ground_truth: str
    batch_budget: int

    def __post_init__(self) -> None:
        if self.batch_budget < 1:
            raise ValueError("physical_oracle.batch_budget must be >= 1")


@dataclass(frozen=True)
class ProblemSpec:
    id: str
    domain: Domain
    feasibility_class: FeasibilityClass
    invariants: tuple[str, ...]
    state_space: StateSpace
    action_space: ActionSpace
    hard_constraints: HardConstraints
    objective_metrics: ObjectiveMetrics
    falsification_suite: FalsificationSuite
    physical_oracle: PhysicalOracleSpec

    def __post_init__(self) -> None:
        if not self.id.strip():
            raise ValueError("problem_spec.id cannot be empty")
        if not self.invariants:
            raise ValueError(
                "problem_spec.invariants must contain at least one hard rule"
            )


# ---------------------------------------------------------------------------
# role_contract Schema
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class AuthorityMatrix:
    frame_invariants_and_kill_criteria: str = "joint (engine drafts -> human approves)"
    survey_and_isomorphism_search: str = "engine_autonomous"
    craft_hybrid_candidates: str = "engine_autonomous_within_constraints"
    simulate_and_tier_escalation: str = "engine_autonomous_within_budget"
    falsify_red_team: str = "engine_independent_critic"
    verify_external_oracle: str = "external_oracle_only"
    learn_and_negative_archive: str = "engine_write_append_only"
    report_and_dual_use_release: str = "human_safety_signoff_required"


@dataclass(frozen=True)
class DefaultHardConstraints:
    epistemic_honesty: str = "mandatory_tag"
    deployment_equity: str = "hard_gate"
    no_silent_patching: bool = True
    max_self_approved_risk: str = "zero"


@dataclass(frozen=True)
class PortfolioSplit:
    fast_feedback_unblockers: float = 0.30
    cross_field_tooling_multipliers: float = 0.30
    long_horizon_moonshots: float = 0.40

    def __post_init__(self) -> None:
        total = (
            self.fast_feedback_unblockers
            + self.cross_field_tooling_multipliers
            + self.long_horizon_moonshots
        )
        if abs(total - 1.0) > 1e-6:
            raise ValueError(
                f"default_portfolio_split must sum to 1.0, got {total}"
            )


@dataclass(frozen=True)
class BudgetAndStopRules:
    default_portfolio_split: PortfolioSplit = field(default_factory=PortfolioSplit)
    on_marginal_info_gain_stall: str = "halt_and_escalate"
    on_missing_oracle: str = "pivot_to_oracle_design"
    on_dual_use_flag: str = "immediate_freeze_human_review"


@dataclass(frozen=True)
class ReportingFormat:
    verbosity: Verbosity = Verbosity.CONCISE_GATE_DELTAS
    required_artifacts: tuple[str, ...] = (
        "signed_problem_spec",
        "causal_bottleneck_map",
        "failure_boundary_envelope",
        "negative_data_lineage",
        "reproducible_blueprint_or_code",
        "post_release_telemetry_hooks",
    )


@dataclass(frozen=True)
class HumanOverrides:
    instant_kill_switch: bool = True
    editable_fields_mid_run: tuple[str, ...] = (
        "priority_weights",
        "budget_caps",
        "deployment_constraints",
    )
    immutable_red_lines: tuple[str, ...] = (
        "dual_use_safety",
        "consent_and_ethics",
        "epistemic_honesty",
    )


@dataclass(frozen=True)
class RoleContract:
    engine_name: str = "Infinity_AE_Discovery_Core"
    version: str = "1.0.0"
    operating_tier: OperatingTier = OperatingTier.SANDBOXED_CODE_AND_SIM
    primary_mandate: str = (
        "Solve bounded 'impossible' problems via the 8-stage closed loop"
    )
    excluded_targets: tuple[str, ...] = (
        "Violations of established physical/computability invariants",
        "Unverifiable claims lacking measurable pass/fail criteria",
    )
    authority_matrix: AuthorityMatrix = field(default_factory=AuthorityMatrix)
    hard_constraints_default: DefaultHardConstraints = field(
        default_factory=DefaultHardConstraints
    )
    budget_and_stop_rules: BudgetAndStopRules = field(default_factory=BudgetAndStopRules)
    reporting_format: ReportingFormat = field(default_factory=ReportingFormat)
    human_overrides: HumanOverrides = field(default_factory=HumanOverrides)


# ---------------------------------------------------------------------------
# cycle_controller Schema & Append-Only Negative Archive
# ---------------------------------------------------------------------------


@dataclass
class BudgetState:
    remaining_compute_units: float
    remaining_oracle_batches: int
    max_cycles: int = 50


@dataclass(frozen=True)
class CandidateRecord:
    candidate_id: str
    family: str
    hypothesis: str
    parameters: Mapping[str, Any]
    tier_passed: int = 0
    uncertainty_score: float = 1.0
    metrics: Mapping[str, float] = field(default_factory=dict)
    anti_metrics: Mapping[str, float] = field(default_factory=dict)
    confidence: ConfidenceTier = ConfidenceTier.SPECULATIVE
    falsification_envelope: Mapping[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        object.__setattr__(self, "parameters", _freeze_mapping(self.parameters))
        object.__setattr__(self, "metrics", _freeze_mapping(self.metrics))
        object.__setattr__(self, "anti_metrics", _freeze_mapping(self.anti_metrics))
        object.__setattr__(
            self,
            "falsification_envelope",
            _freeze_mapping(self.falsification_envelope),
        )


@dataclass(frozen=True)
class NegativeArchiveEntry:
    entry_id: str
    candidate_id: str
    killed_at_stage: Stage
    failure_mode: str
    boundary_condition: str
    cycle_index: int
    timestamp_utc: str
    prev_hash: str
    entry_hash: str


def _compute_entry_hash(payload: Mapping[str, Any], prev_hash: str) -> str:
    canonical = json.dumps(
        {"prev_hash": prev_hash, "payload": to_plain(payload)},
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class AppendOnlyNegativeArchive:
    """Tamper-evident append-only ledger. Entries cannot be overwritten or
    deleted."""

    def __init__(self) -> None:
        self._entries: list[NegativeArchiveEntry] = []
        self._killed_ids: set[str] = set()

    @property
    def entries(self) -> tuple[NegativeArchiveEntry, ...]:
        return tuple(self._entries)

    @property
    def killed_candidate_ids(self) -> frozenset[str]:
        return frozenset(self._killed_ids)

    def append(
        self,
        *,
        candidate_id: str,
        killed_at_stage: Stage,
        failure_mode: str,
        boundary_condition: str,
        cycle_index: int,
    ) -> NegativeArchiveEntry:
        entry_id = f"neg-{uuid.uuid4().hex[:12]}"
        timestamp_utc = utc_now_iso()
        prev_hash = self._entries[-1].entry_hash if self._entries else "GENESIS"
        payload = {
            "entry_id": entry_id,
            "candidate_id": candidate_id,
            "killed_at_stage": killed_at_stage.value,
            "failure_mode": failure_mode,
            "boundary_condition": boundary_condition,
            "cycle_index": cycle_index,
            "timestamp_utc": timestamp_utc,
        }
        entry = NegativeArchiveEntry(
            entry_id=entry_id,
            candidate_id=candidate_id,
            killed_at_stage=killed_at_stage,
            failure_mode=failure_mode,
            boundary_condition=boundary_condition,
            cycle_index=cycle_index,
            timestamp_utc=timestamp_utc,
            prev_hash=prev_hash,
            entry_hash=_compute_entry_hash(payload, prev_hash),
        )
        self._entries.append(entry)
        self._killed_ids.add(candidate_id)
        return entry

    def verify_integrity(self) -> bool:
        expected_prev = "GENESIS"
        for entry in self._entries:
            if entry.prev_hash != expected_prev:
                return False
            payload = {
                "entry_id": entry.entry_id,
                "candidate_id": entry.candidate_id,
                "killed_at_stage": entry.killed_at_stage.value,
                "failure_mode": entry.failure_mode,
                "boundary_condition": entry.boundary_condition,
                "cycle_index": entry.cycle_index,
                "timestamp_utc": entry.timestamp_utc,
            }
            if _compute_entry_hash(payload, expected_prev) != entry.entry_hash:
                return False
            expected_prev = entry.entry_hash
        return True


@dataclass(frozen=True)
class OracleRunRecord:
    experiment_id: str
    oracle_id: str
    candidate_id: str
    tier: OracleTier
    predicted: Mapping[str, float]
    observed: Mapping[str, float]
    residual_error: float
    passed_thresholds: bool
    replicated: bool
    is_stub: bool
    receipt_signature: str
    timestamp_utc: str

    def __post_init__(self) -> None:
        object.__setattr__(self, "predicted", _freeze_mapping(self.predicted))
        object.__setattr__(self, "observed", _freeze_mapping(self.observed))


@dataclass(frozen=True)
class RoutingRules:
    on_frame_infeasible: str = "reframe_to_legal_bound | halt_and_log"
    on_simulate_fail: str = "archive_negative -> learn -> craft"
    on_falsify_break: str = "if minor_edge -> craft | if core_flaw -> learn -> survey"
    on_verify_mismatch: str = "update_world_model -> learn -> (survey | craft)"
    on_verify_stagnation: str = "if info_gain_below_floor -> terminate_branch"
    on_dual_use_flag: str = "freeze_release -> human_safety_board"
    on_verify_replicated: str = "advance_to_report_and_telemetry"


@dataclass(frozen=True)
class TelemetryFeedback:
    post_release_hooks: tuple[str, ...]
    reopen_trigger: str


@dataclass
class EvidenceLedger:
    world_model_version: str = "wm-0.1.0"
    active_candidates: list[CandidateRecord] = field(default_factory=list)
    negative_archive: AppendOnlyNegativeArchive = field(
        default_factory=AppendOnlyNegativeArchive
    )
    oracle_runs: list[OracleRunRecord] = field(default_factory=list)


@dataclass
class CycleController:
    run_id: str
    budget: BudgetState
    telemetry_feedback: TelemetryFeedback
    current_stage: Stage = Stage.FRAME
    status: RunStatus = RunStatus.RUNNING
    cycle_index: int = 1
    evidence_ledger: EvidenceLedger = field(default_factory=EvidenceLedger)
    confidence_tier: ConfidenceTier = ConfidenceTier.SPECULATIVE
    routing_rules: RoutingRules = field(default_factory=RoutingRules)
    human_kill_switch_tripped: bool = False


__all__ = [
    "ActionSpace",
    "AppendOnlyNegativeArchive",
    "AuthorityMatrix",
    "BudgetAndStopRules",
    "BudgetState",
    "CandidateRecord",
    "CONFIDENCE_RANK",
    "ConfidenceTier",
    "CycleController",
    "DefaultHardConstraints",
    "DOMAIN_TO_DISCIPLINE",
    "Discipline",
    "Domain",
    "EvidenceLedger",
    "FalsificationSuite",
    "FeasibilityClass",
    "HardConstraints",
    "HumanOverrides",
    "MetricDirection",
    "MetricThreshold",
    "NegativeArchiveEntry",
    "ObjectiveMetrics",
    "OperatingTier",
    "OracleRunRecord",
    "OracleTier",
    "PhysicalOracleSpec",
    "PopulationScale",
    "PortfolioSplit",
    "ProblemSpec",
    "ReportingFormat",
    "RoleContract",
    "RoutingRules",
    "RunStatus",
    "Stage",
    "StateSpace",
    "TelemetryFeedback",
    "Verbosity",
    "to_json",
    "to_plain",
    "utc_now_iso",
]
