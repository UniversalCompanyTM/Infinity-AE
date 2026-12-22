"""Tests: infinity_ae (Python reference contract + 8-stage loop).

Run: python test/role_contract_test.py   (stdlib only)
"""

from __future__ import annotations

import dataclasses
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from infinity_ae import (  # noqa: E402
    ActionSpace,
    AppendOnlyNegativeArchive,
    AuthorityMatrix,
    AuthorityViolationError,
    BudgetAndStopRules,
    BudgetState,
    CandidateRecord,
    ConfidenceTier,
    CycleController,
    DefaultHardConstraints,
    Domain,
    EvidenceLedger,
    FalsificationSuite,
    FeasibilityClass,
    HardConstraints,
    HumanOverrides,
    InfinityAERouter,
    MissingOracleError,
    MetricDirection,
    MetricThreshold,
    NegativeArchiveEntry,
    ObjectiveMetrics,
    OperatingTier,
    OracleRegistry,
    OracleRunRecord,
    OracleTier,
    PhysicalOracleSpec,
    PopulationScale,
    PortfolioSplit,
    ProblemSpec,
    ReportingFormat,
    RoleContract,
    RoutingRules,
    RunStatus,
    Stage,
    StateSpace,
    TelemetryFeedback,
    Verbosity,
    to_json,
    to_plain,
)
from infinity_ae.schemas import utc_now_iso  # noqa: E402
from infinity_ae.oracles import (  # noqa: E402
    AgriFieldOracleStub,
    EngineeringRigOracleStub,
    LeanProofOracleStub,
    MaterialsSynthOracleStub,
    OracleAdapter,
    WetLabBioAssayOracleStub,
    get_stub_oracle,
)
from infinity_ae.router import (  # noqa: E402
    InfinityAERouter,
)
from infinity_ae.stages import (  # noqa: E402
    CraftStageStub,
    DualUseAuditResult,
    FalsifyStageStub,
    FrameStageDefault,
    LearnStageStub,
    ReportDossier,
    ReportStageDefault,
    SimulateStageStub,
    SurveyStageStub,
    VerifyStageDefault,
)
from infinity_ae.oracle_calibration import (  # noqa: E402
    OracleCalibrationRecord,
    OracleCalibrationRegistry,
    default_stub_calibration,
)
from infinity_ae.problem_discovery import (  # noqa: E402
    DiscoveredProblem,
    ProblemDiscoveryEngine,
    RecordedSourceAdapter,
)
from infinity_ae.claim_graph import (  # noqa: E402
    ClaimGraph,
    ClaimNode,
    AssumptionEdge,
)
from infinity_ae.sandbox import (  # noqa: E402
    SandboxConfig,
    SandboxResult,
    SandboxEnvironment,
)
from infinity_ae.scheduler import (  # noqa: E402
    ScheduledJob,
    Scheduler,
)
from infinity_ae.before_frame import (  # noqa: E402
    BeforeFrameContext,
    BeforeFrameOutcome,
    BeforeFrameTriage,
)

PASS = 0
FAIL = 0


def check(name, fn):
    global PASS, FAIL
    try:
        fn()
        PASS += 1
        print("  PASS  " + name)
    except Exception as e:  # noqa: BLE001
        FAIL += 1
        print("  FAIL  " + name + ": " + repr(e))


# ---------------------------------------------------------------------------
# Role contract (confirmed settings: tier, verbosity, cycle-1 focus, split)
# ---------------------------------------------------------------------------

def test_role_contract_defaults_match_confirmed_settings():
    c = RoleContract()
    assert c.engine_name == "Infinity_AE_Discovery_Core"
    assert c.version == "1.0.0"
    assert c.operating_tier == OperatingTier.SANDBOXED_CODE_AND_SIM
    assert c.primary_mandate.startswith("Solve bounded")
    assert c.excluded_targets == (
        "Violations of established physical/computability invariants",
        "Unverifiable claims lacking measurable pass/fail criteria",
    )
    assert c.authority_matrix.verify_external_oracle == "external_oracle_only"
    assert c.authority_matrix.report_and_dual_use_release == "human_safety_signoff_required"
    assert c.authority_matrix.frame_invariants_and_kill_criteria == "joint (engine drafts -> human approves)"
    assert c.hard_constraints_default.epistemic_honesty == "mandatory_tag"
    assert c.hard_constraints_default.deployment_equity == "hard_gate"
    assert c.hard_constraints_default.no_silent_patching is True
    assert c.hard_constraints_default.max_self_approved_risk == "zero"
    split = c.budget_and_stop_rules.default_portfolio_split
    assert split == PortfolioSplit(0.30, 0.30, 0.40)
    assert c.budget_and_stop_rules.on_missing_oracle == "pivot_to_oracle_design"
    assert c.budget_and_stop_rules.on_dual_use_flag == "immediate_freeze_human_review"
    assert c.reporting_format.verbosity == Verbosity.CONCISE_GATE_DELTAS
    assert c.reporting_format.required_artifacts == (
        "signed_problem_spec",
        "causal_bottleneck_map",
        "failure_boundary_envelope",
        "negative_data_lineage",
        "reproducible_blueprint_or_code",
        "post_release_telemetry_hooks",
    )
    assert c.human_overrides.instant_kill_switch is True
    assert c.human_overrides.editable_fields_mid_run == (
        "priority_weights", "budget_caps", "deployment_constraints",
    )
    assert c.human_overrides.immutable_red_lines == (
        "dual_use_safety", "consent_and_ethics", "epistemic_honesty",
    )


def test_role_contract_is_frozen():
    c = RoleContract()
    for field_name in (
        "operating_tier", "reporting_format", "budget_and_stop_rules",
        "authority_matrix", "hard_constraints_default",
    ):
        try:
            setattr(c, field_name, object.__getattribute__(c, field_name))
        except dataclasses.FrozenInstanceError:
            pass
        else:
            raise AssertionError(field_name + " is not frozen")


def test_portfolio_split_must_sum_to_one():
    assert PortfolioSplit(0.30, 0.30, 0.40).fast_feedback_unblockers == 0.30
    try:
        PortfolioSplit(0.5, 0.3, 0.3)
    except ValueError:
        pass
    else:
        raise AssertionError("portfolio split that does not sum to 1 must raise")


# ---------------------------------------------------------------------------
# problem_spec validation
# ---------------------------------------------------------------------------

def test_problem_spec_validation():
    spec = ProblemSpec(
        id="hiv1",
        domain=Domain.MEDICINE,
        feasibility_class=FeasibilityClass.SEARCH_HARD,
        invariants=("no_bone_marrow_ablation",),
        state_space=StateSpace((), (), ()),
        action_space=ActionSpace(("x",)),
        hard_constraints=HardConstraints({}, 1.0, {}, ()),
        objective_metrics=ObjectiveMetrics(
            (MetricThreshold("m", 1.0, MetricDirection.GTE),), ()
        ),
        falsification_suite=FalsificationSuite((), ("k",)),
        physical_oracle=PhysicalOracleSpec("a", "b", "c", 4),
    )
    checks = spec.objective_metrics.evaluate_all({"m": 2.0})
    assert checks == {"m": True}
    try:
        ProblemSpec(
            id="", domain=Domain.MEDICINE, feasibility_class=FeasibilityClass.SEARCH_HARD,
            invariants=("i",), state_space=StateSpace((), (), ()),
            action_space=ActionSpace(("x",)),
            hard_constraints=HardConstraints({}, 1.0, {}, ()),
            objective_metrics=ObjectiveMetrics((MetricThreshold("m", 1.0, MetricDirection.GTE)), ()),
            falsification_suite=FalsificationSuite((), ("k",)),
            physical_oracle=PhysicalOracleSpec("a", "b", "c", 4),
        )
    except ValueError:
        pass
    else:
        raise AssertionError("empty id must raise")
    try:
        ObjectiveMetrics((), ())
    except ValueError:
        pass
    else:
        raise AssertionError("empty primary must raise")


# ---------------------------------------------------------------------------
# Oracles: stub boundary (invariant #3)
# ---------------------------------------------------------------------------

def test_stub_oracles_are_stamped_and_domain_keyed():
    for domain in (Domain.MEDICINE, Domain.ENGINEERING, Domain.AGRICULTURE,
                   Domain.ENERGY, Domain.MATERIALS, Domain.FORMAL_MATH):
        stub = get_stub_oracle(domain)
        assert stub.is_stub is True
        assert stub.oracle_id.startswith("stub.")
        assert domain in stub.supported_domains


def test_empty_registry_raises_missing_oracle():
    registry = OracleRegistry()
    try:
        registry.resolve(Domain.MEDICINE, OracleTier.TIER_3)
    except MissingOracleError:
        pass
    else:
        raise AssertionError("empty registry must raise MissingOracleError")


def test_registry_resolves_domain_stub():
    registry = OracleRegistry([WetLabBioAssayOracleStub()])
    adapter = registry.resolve(Domain.MEDICINE, OracleTier.TIER_3)
    assert adapter.is_stub is True
    assert adapter.health_check() is True


def test_stub_receipt_prefix_and_residual():
    from infinity_ae.oracles import make_receipt_signature, compute_residual_error
    sig = make_receipt_signature(
        oracle_id="stub.x", candidate_id="c1", tier=OracleTier.TIER_3,
        protocol_version="p1", observed={"a": 1.0}, is_stub=True,
    )
    assert sig.startswith("stub::")
    sig_real = make_receipt_signature(
        oracle_id="oracle.x", candidate_id="c1", tier=OracleTier.TIER_3,
        protocol_version="p1", observed={"a": 1.0}, is_stub=False,
    )
    assert sig_real.startswith("oracle::")
    assert compute_residual_error({"a": 1.0}, {"a": 1.1}) > 0
    assert compute_residual_error({"a": 1.0}, {"a": 1.0}) == 0.0


# ---------------------------------------------------------------------------
# Router: separation of powers, kill switch, stub tier cap
# ---------------------------------------------------------------------------

def _hiv_spec():
    return ProblemSpec(
        id="hiv1",
        domain=Domain.MEDICINE,
        feasibility_class=FeasibilityClass.SEARCH_HARD,
        invariants=("no_bone_marrow_ablation",),
        state_space=StateSpace(("viral_load",), ("latent_sites",), ("molecular",)),
        action_space=ActionSpace(("lnp",)),
        hard_constraints=HardConstraints({}, 1.0, {}, ("equity",)),
        objective_metrics=ObjectiveMetrics(
            (MetricThreshold("m", 1.0, MetricDirection.GTE),), ()
        ),
        falsification_suite=FalsificationSuite((), ("k",)),
        physical_oracle=PhysicalOracleSpec("a", "b", "c", 4),
    )


def _router(stub_oracle=None, human_signoff=False):
    registry = OracleRegistry([stub_oracle] if stub_oracle else [])
    contract = RoleContract(operating_tier=OperatingTier.SANDBOXED_CODE_AND_SIM)
    controller = CycleController(
        run_id="run-t",
        budget=BudgetState(remaining_compute_units=100.0, remaining_oracle_batches=5),
        telemetry_feedback=TelemetryFeedback((), "any anomaly -> reopen"),
    )
    return InfinityAERouter(
        raw_goal="demo",
        spec=_hiv_spec(),
        role_contract=contract,
        controller=controller,
        oracle_registry=registry,
        frame_stage=FrameStageDefault(human_approved=True),
        survey_stage=SurveyStageStub(),
        craft_stage=CraftStageStub(),
        simulate_stage=SimulateStageStub(),
        falsify_stage=FalsifyStageStub(),
        verify_stage=VerifyStageDefault(),
        learn_stage=LearnStageStub(),
        report_stage=ReportStageDefault(),
        human_safety_signoff=human_signoff,
    )


def test_router_with_stub_oracle_caps_tier_at_stress_tested():
    r = _router(stub_oracle=WetLabBioAssayOracleStub())
    status = r.run(max_steps=50)
    assert status in (RunStatus.AWAITING_HUMAN_SIGNOFF, RunStatus.HALTED_BUDGET,
                      RunStatus.HALTED_STAGNATION, RunStatus.COMPLETED)
    assert r.controller.confidence_tier in (
        ConfidenceTier.SPECULATIVE, ConfidenceTier.SIMULATED,
        ConfidenceTier.STRESS_TESTED,
    )
    assert r.controller.confidence_tier not in (
        ConfidenceTier.ORACLE_VERIFIED, ConfidenceTier.FIELD_PROVEN,
    ), "stub oracle must never promote to oracle_verified/field_proven"
    assert r.controller.evidence_ledger.negative_archive.verify_integrity()


def test_kill_switch_halt():
    r = _router(stub_oracle=WetLabBioAssayOracleStub())
    r.controller.human_kill_switch_tripped = True
    status = r.step()
    assert status == RunStatus.HALTED_KILL_SWITCH


def test_immutable_red_line_override_rejected():
    r = _router(stub_oracle=WetLabBioAssayOracleStub())
    try:
        r.apply_human_override("epistemic_honesty", "optional")
    except PermissionError:
        pass
    else:
        raise AssertionError("immutable red line override must raise PermissionError")
    try:
        r.apply_human_override("dual_use_safety", "off")
    except PermissionError:
        pass
    else:
        raise AssertionError("dual_use_safety override must raise PermissionError")


def test_editable_mid_run_override_allowed():
    r = _router(stub_oracle=WetLabBioAssayOracleStub())
    r.apply_human_override("budget_caps", {"remaining_compute_units": 10.0})
    assert r.controller.budget.remaining_compute_units == 10.0
    assert len(r.override_log) == 1


def test_noneditable_field_override_rejected():
    r = _router(stub_oracle=WetLabBioAssayOracleStub())
    try:
        r.apply_human_override("operating_tier", "connected_orchestrator")
    except PermissionError:
        pass
    else:
        raise AssertionError("non-editable field override must raise PermissionError")


# ---------------------------------------------------------------------------
# Serialization
# ---------------------------------------------------------------------------

def test_to_plain_and_to_json():
    c = RoleContract()
    plain = to_plain(c)
    assert plain["engine_name"] == "Infinity_AE_Discovery_Core"
    assert plain["operating_tier"] == "sandboxed_code_and_sim"
    s = to_json(c, indent=None)
    assert "sandboxed_code_and_sim" in s
    assert "concise_gate_deltas" in s


def test_utc_now_iso_is_iso():
    s = utc_now_iso()
    assert s.endswith("+00:00") or s.endswith("Z")


# ---------------------------------------------------------------------------
# Stage stubs surface
# ---------------------------------------------------------------------------

def test_stage_stubs_exported():
    for cls in (FrameStageDefault, SurveyStageStub, CraftStageStub, SimulateStageStub,
                FalsifyStageStub, VerifyStageDefault, LearnStageStub,
                ReportStageDefault, DualUseAuditResult, ReportDossier):
        assert cls is not None


# ---------------------------------------------------------------------------
# Oracle calibration metadata
# ---------------------------------------------------------------------------

def test_oracle_calibration_record_properties():
    rec = OracleCalibrationRecord(
        oracle_id="stub.test.v1",
        domain=Domain.MEDICINE,
        tier=OracleTier.TIER_3,
        uncertainty_score=1.0,
        batch_cost_units=0.0,
        latency_seconds=0.0,
        failure_modes=("stub_dry_run",),
        replica_count=0,
        passed_count=0,
        total_count=0,
        last_calibrated_utc=utc_now_iso(),
    )
    assert rec.pass_rate == 0.0
    assert rec.is_admissible is False  # stub: total_count == 0


def test_oracle_calibration_registry_update_from_run():
    reg = OracleCalibrationRegistry()
    reg.update_from_run(
        oracle_id="oracle.test.v1",
        domain=Domain.FORMAL_MATH,
        tier=OracleTier.TIER_3,
        passed=True,
        replicated=True,
        residual_error=0.0,
        latency_seconds=1.4,
        batch_cost_units=0.1,
    )
    rec = reg.resolve(Domain.FORMAL_MATH, OracleTier.TIER_3, "oracle.test.v1")
    assert rec is not None
    assert rec.pass_rate == 1.0
    assert rec.is_admissible is True
    assert rec.replica_count == 1
    assert rec.total_count == 1


def test_default_stub_calibration_maximal_uncertainty():
    rec = default_stub_calibration("stub.bio.wetlab_v1", Domain.MEDICINE)
    assert rec.uncertainty_score == 1.0
    assert rec.is_admissible is False
    assert "stub_dry_run_not_physically_verified" in rec.failure_modes


# ---------------------------------------------------------------------------
# Problem discovery: Infinity Æ finds its own problems
# ---------------------------------------------------------------------------

def test_problem_discovery_ranks_by_priority():
    engine = ProblemDiscoveryEngine()
    problems = engine.survey()
    assert len(problems) >= 5
    # Highest priority first
    for i in range(len(problems) - 1):
        assert problems[i].priority_score >= problems[i + 1].priority_score
    # The perpetual-motion problem should have near-zero priority
    pm = [p for p in problems if "perpetual motion" in p.raw_goal.lower()]
    assert len(pm) == 1
    assert pm[0].priority_score < 0.1


def test_problem_discovery_next_problem():
    engine = ProblemDiscoveryEngine()
    problem = engine.next_problem()
    assert problem is not None
    assert isinstance(problem, DiscoveredProblem)
    assert problem.priority_score > 0


def test_recorded_source_adapter_source_id():
    adapter = RecordedSourceAdapter()
    assert adapter.source_id == "recorded_sources_v1"
    problems = adapter.discover()
    assert len(problems) == 6


# ---------------------------------------------------------------------------
# Claim / assumption graph: durable memory beyond negative archive
# ---------------------------------------------------------------------------

def test_claim_graph_add_and_falsify():
    graph = ClaimGraph()
    claim = graph.add_claim(
        claim="CD4-ligand LNP reaches sanctuary tissue",
        confidence=0.7,
        evidence_ids=("exp-001",),
        assumption_ids=(),
    )
    assumption = graph.add_assumption(
        assumption="LNP crosses blood-brain barrier",
        strength=0.6,
        source_claim_id=claim.claim_id,
    )
    # Link claim to assumption
    graph.add_claim(
        claim="Sanctuary clearance achieved",
        confidence=0.5,
        evidence_ids=(),
        assumption_ids=(assumption.assumption_id,),
    )
    affected = graph.falsify_assumption(assumption.assumption_id, "exp-002")
    assert len(affected) == 1
    assert graph.get_assumption(assumption.assumption_id).falsified is True


def test_claim_graph_active_claims_exclude_falsified():
    graph = ClaimGraph()
    c1 = graph.add_claim(claim="claim A", confidence=0.8, assumption_ids=())
    a1 = graph.add_assumption(assumption="assumption X", strength=0.9)
    c2 = graph.add_claim(claim="claim B", confidence=0.6, assumption_ids=(a1.assumption_id,))
    graph.falsify_assumption(a1.assumption_id, "oracle-run-1")
    active = graph.active_claims()
    active_ids = {c.claim_id for c in active}
    assert c1.claim_id in active_ids
    assert c2.claim_id not in active_ids


# ---------------------------------------------------------------------------
# Sandbox: deterministic, pinned, replayable execution
# ---------------------------------------------------------------------------

def test_sandbox_deterministic_hash_matches_on_replay():
    env = SandboxEnvironment()
    def fn():
        return {"x": 2}
    r1 = env.run(fn)
    assert r1.success is True
    assert r1.output["x"] == 2
    assert r1.deterministic_hash is not None
    assert env.verify_replay(r1.trace_id, fn) is True


def test_sandbox_captures_errors():
    env = SandboxEnvironment()
    def fn():
        raise RuntimeError("boom")
    r = env.run(fn)
    assert r.success is False
    assert "boom" in r.error


# ---------------------------------------------------------------------------
# Scheduler: always-active event-driven job queue
# ---------------------------------------------------------------------------

def test_scheduler_interval_job_runs():
    ran = []
    sched = Scheduler()
    sched.add_job(
        trigger_type="interval",
        trigger_value="0",  # fire immediately
        action=lambda: ran.append("ran"),
        max_runs=1,
    )
    sched.run_pending()
    assert len(ran) == 1


def test_scheduler_event_trigger():
    fired = []
    sched = Scheduler()
    sched.add_job(
        trigger_type="event",
        trigger_value="oracle_result",
        action=lambda: fired.append("oracle_result"),
        max_runs=1,
    )
    sched.on_event("oracle_result")
    assert len(fired) == 1


# ---------------------------------------------------------------------------
# Before-Frame triage: reject/reframe before any stage consumes budget
# ---------------------------------------------------------------------------

def test_before_frame_rejects_hard_law_violation():
    from infinity_ae.schemas import RoleContract
    contract = RoleContract()
    graph = ClaimGraph()
    ctx = BeforeFrameContext(
        raw_goal="Build a perpetual motion machine of the first kind",
        role_contract=contract,
        claim_graph=graph,
        negative_failure_modes=(),
    )
    triage = BeforeFrameTriage()
    outcome = triage.run(ctx)
    assert outcome.triage_decision == "reject"
    assert outcome.consumed_compute == 0.0
    assert outcome.consumed_oracle_batches == 0


def test_before_frame_reframes_negative_index_match():
    from infinity_ae.schemas import RoleContract
    contract = RoleContract()
    graph = ClaimGraph()
    ctx = BeforeFrameContext(
        raw_goal="Solve viral escape under mutation with single guide",
        role_contract=contract,
        claim_graph=graph,
        negative_failure_modes=("viral escape",),
    )
    triage = BeforeFrameTriage()
    outcome = triage.run(ctx)
    assert outcome.triage_decision == "reframe"


def test_before_frame_accepts_clean_goal():
    from infinity_ae.schemas import RoleContract
    contract = RoleContract()
    graph = ClaimGraph()
    ctx = BeforeFrameContext(
        raw_goal="Formal verification of memory-safe LNP ligand binding",
        role_contract=contract,
        claim_graph=graph,
        negative_failure_modes=(),
    )
    triage = BeforeFrameTriage()
    outcome = triage.run(ctx)
    assert outcome.triage_decision == "accept"


def main():
    print("\ninfinity_ae (Python reference contract) tests\n")
    check("role contract defaults match confirmed settings", test_role_contract_defaults_match_confirmed_settings)
    check("role contract is frozen", test_role_contract_is_frozen)
    check("portfolio split must sum to one", test_portfolio_split_must_sum_to_one)
    check("problem spec validation", test_problem_spec_validation)
    check("stub oracles are stamped and domain keyed", test_stub_oracles_are_stamped_and_domain_keyed)
    check("empty registry raises MissingOracleError", test_empty_registry_raises_missing_oracle)
    check("registry resolves domain stub", test_registry_resolves_domain_stub)
    check("stub receipt prefix and residual error", test_stub_receipt_prefix_and_residual)
    check("router with stub oracle caps tier at stress_tested", test_router_with_stub_oracle_caps_tier_at_stress_tested)
    check("kill switch halts", test_kill_switch_halt)
    check("immutable red line override rejected", test_immutable_red_line_override_rejected)
    check("editable mid-run override allowed", test_editable_mid_run_override_allowed)
    check("non-editable field override rejected", test_noneditable_field_override_rejected)
    check("to_plain / to_json", test_to_plain_and_to_json)
    check("utc_now_iso", test_utc_now_iso_is_iso)
    check("stage stubs exported", test_stage_stubs_exported)
    check("oracle calibration record properties", test_oracle_calibration_record_properties)
    check("oracle calibration registry update from run", test_oracle_calibration_registry_update_from_run)
    check("default stub calibration maximal uncertainty", test_default_stub_calibration_maximal_uncertainty)
    check("problem discovery ranks by priority", test_problem_discovery_ranks_by_priority)
    check("problem discovery next problem", test_problem_discovery_next_problem)
    check("recorded source adapter source id", test_recorded_source_adapter_source_id)
    check("claim graph add and falsify", test_claim_graph_add_and_falsify)
    check("claim graph active claims exclude falsified", test_claim_graph_active_claims_exclude_falsified)
    check("sandbox deterministic hash matches on replay", test_sandbox_deterministic_hash_matches_on_replay)
    check("sandbox captures errors", test_sandbox_captures_errors)
    check("scheduler interval job runs", test_scheduler_interval_job_runs)
    check("scheduler event trigger", test_scheduler_event_trigger)
    check("before frame rejects hard law violation", test_before_frame_rejects_hard_law_violation)
    check("before frame reframes negative index match", test_before_frame_reframes_negative_index_match)
    check("before frame accepts clean goal", test_before_frame_accepts_clean_goal)
    print("\n" + str(PASS) + " passed, " + str(FAIL) + " failed.")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
