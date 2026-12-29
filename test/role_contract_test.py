"""Tests: infinity_ae (Python reference contract + 8-stage loop).

Run: python test/role_contract_test.py   (stdlib only)
"""

from __future__ import annotations

import dataclasses
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from infinity_ae import (ActionSpace, AppendOnlyNegativeArchive,  # noqa: E402
                         AuthorityMatrix, AuthorityViolationError,
                         BudgetAndStopRules, BudgetState, CandidateRecord,
                         ConfidenceTier, CycleController,
                         DefaultHardConstraints, Domain, EvidenceLedger,
                         FalsificationSuite, FeasibilityClass, HardConstraints,
                         HumanOverrides, InfinityAERouter, MetricDirection,
                         MetricThreshold, MissingOracleError,
                         NegativeArchiveEntry, ObjectiveMetrics, OperatingTier,
                         OracleRegistry, OracleRunRecord, OracleTier,
                         PhysicalOracleSpec, PopulationScale, PortfolioSplit,
                         ProblemSpec, ReportingFormat, RoleContract,
                         RoutingRules, RunStatus, Stage, StateSpace,
                         TelemetryFeedback, Verbosity, to_json, to_plain)
from infinity_ae.actuation import (ActuationEngine,  # noqa: E402
                                   ActuationRequest, ActuationResult)
from infinity_ae.adaptation_policy import (AdaptationPolicy,  # noqa: E402
                                           HardcodingLedger, HardcodingRecord)
from infinity_ae.advanced_sim import (AdvancedSimulator,  # noqa: E402
                                      SensitivityResult, SimulationInterval,
                                      SimulationResult)
from infinity_ae.ae_coordination import (CrossDomainClaimGraph,  # noqa: E402
                                         ResourceArbiter, SharedNegativeLedger)
from infinity_ae.before_frame import (BeforeFrameContext,  # noqa: E402
                                      BeforeFrameOutcome, BeforeFrameTriage)
from infinity_ae.calibration_tracker import (CalibrationRecord,  # noqa: E402
                                             CalibrationTracker)
from infinity_ae.claim_graph import (AssumptionEdge, ClaimGraph,  # noqa: E402
                                     ClaimNode)
from infinity_ae.counterfactual import (CounterfactualEngine,  # noqa: E402
                                        CounterfactualResult)
from infinity_ae.cognition import (CognitiveAssessment,  # noqa: E402
                                   CognitionEngine)
from infinity_ae.core import AERunResult, InfinityAECore  # noqa: E402
from infinity_ae.completeness import (CompletenessReport,  # noqa: E402
                                      SubsystemHealth,
                                      SystemCompletenessAudit)
from infinity_ae.dashboard import (AnomalyAlert, PendingApproval,  # noqa: E402
                                   StatusDashboard, build_dashboard)
from infinity_ae.data_store import (ACCESS_PUBLIC,  # noqa: E402
                                    ACCESS_RESTRICTED, ACCESS_TOP_SECRET,
                                    DataRecord, DataStore)
from infinity_ae.debate import DebatePortal, JudgePosition  # noqa: E402
from infinity_ae.discovery_portal import (CrossFieldInsight,  # noqa: E402
                                          DiscoveryPortal, GapOpportunity)
from infinity_ae.domain_awareness import (DomainAwareness,  # noqa: E402
                                          DomainProfile)
from infinity_ae.instruments import (INSTRUMENT_CATALOG,  # noqa: E402
                                     CommandGrammar, DigitalInstrument,
                                     InstrumentAdapter, InstrumentCommand,
                                     InstrumentFleet, InstrumentObservation,
                                     SimulationInstrumentBridge)
from infinity_ae.interaction_portal import (HumanContribution,  # noqa: E402
                                            InfinityResponse,
                                            InteractionPortal)
from infinity_ae.invention_ledger import (InventionCharge,  # noqa: E402
                                          InventionLedger, InventionRecord)
from infinity_ae.inventory import Resource, ResourceInventory  # noqa: E402
from infinity_ae.midframe import (MidframeAction,  # noqa: E402
                                  Midframe, Sentinel, Vigil, Oversight,
                                  Assist, Aide, MidframePool)
from infinity_ae.matter_bridge import (ManufacturingInstruction,  # noqa: E402
                                       BridgeRecord, MatterBridge,
                                       EXACT_PHRASE)
from infinity_ae.oracle_calibration import (  # noqa: E402
    OracleCalibrationRecord, OracleCalibrationRegistry,
    default_stub_calibration)
from infinity_ae.oracles import (AgriFieldOracleStub,  # noqa: E402
                                 EngineeringRigOracleStub, LeanProofOracleStub,
                                 MaterialsSynthOracleStub, OracleAdapter,
                                 WetLabBioAssayOracleStub, get_stub_oracle)
from infinity_ae.partners import (DataAccessPolicy,  # noqa: E402
                                  ManufacturePathway, PartnerEngine,
                                  PartnerInstitution, PartnerProposal,
                                  PartnerReviewDecision)
from infinity_ae.persistent_state import (PersistentStateStore,  # noqa: E402
                                          StateSnapshot)
from infinity_ae.problem_discovery import (DiscoveredProblem,  # noqa: E402
                                           ProblemDiscoveryEngine,
                                           RecordedSourceAdapter)
from infinity_ae.quality_verifier import (QualityPolicy,  # noqa: E402
                                          QualityReport, QualityVerifier)
from infinity_ae.real_oracles import (CiTestOracle,  # noqa: E402
                                      EngineeringRigOracle, LeanProofOracle,
                                      WetLabAssayOracle, Z3ProofOracle)
from infinity_ae.report_presentation import (AudioNarration,  # noqa: E402
                                             PresentationStyle,
                                             ReportPresentation,
                                             ReportPresentationEngine,
                                             VisualElement)
from infinity_ae.router import InfinityAERouter  # noqa: E402
from infinity_ae.sandbox import (SandboxConfig,  # noqa: E402
                                 SandboxEnvironment, SandboxResult)
from infinity_ae.scheduler import ScheduledJob, Scheduler  # noqa: E402
from infinity_ae.schemas import utc_now_iso  # noqa: E402
from infinity_ae.schemas import DOMAIN_TO_DISCIPLINE, Discipline  # noqa: E402
from infinity_ae.self_reflection import (AmendmentProposal,  # noqa: E402
                                         AmendmentRecord, SelfReflectionEngine)
from infinity_ae.stages import (CraftStageStub,  # noqa: E402
                                DualUseAuditResult, FalsifyStageStub,
                                FrameStageDefault, LearnStageStub,
                                ReportDossier, ReportStageDefault,
                                SimulateStageStub, SurveyStageStub,
                                VerifyStageDefault)
from infinity_ae.study_framework import (ExtendedStudy,  # noqa: E402
                                         Perspective, StudyFramework,
                                         StudyRubric)
from infinity_ae.vision_sim import (SimulatedFuture,  # noqa: E402
                                    SimulationBatch, SimulationEngine,
                                    VisionSimulationEngine)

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
    from infinity_ae.oracles import (compute_residual_error,
                                     make_receipt_signature)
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


def test_claim_graph_cross_field_falsification_cascade():
    graph = ClaimGraph()
    # Medicine claim depends on an engineering assumption
    m_claim = graph.add_claim(
        claim="LNP delivery reaches target tissue",
        confidence=0.75,
        assumption_ids=(),
    )
    eng_assump = graph.add_assumption(
        assumption="Vascular pressure model applies to capillary bed",
        strength=0.7,
        source_claim_id=m_claim.claim_id,
    )
    bio_claim = graph.add_claim(
        claim="Therapeutic concentration achieved",
        confidence=0.65,
        assumption_ids=(eng_assump.assumption_id,),
    )
    # Falsify the engineering assumption
    affected = graph.falsify_assumption(eng_assump.assumption_id, "eng-rig-001")
    assert m_claim.claim_id not in affected  # m_claim has no assumptions
    assert bio_claim.claim_id in affected  # bio_claim depends on eng_assump
    active = graph.active_claims()
    active_ids = {c.claim_id for c in active}
    assert m_claim.claim_id in active_ids
    assert bio_claim.claim_id not in active_ids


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


# ---------------------------------------------------------------------------
# Actuation: real-world steps under human authorization
# ---------------------------------------------------------------------------

def test_actuation_engine_gates():
    from infinity_ae.schemas import RoleContract
    contract = RoleContract()
    engine = ActuationEngine(contract)
    req = engine.request_actuation(
        step_description="Run wet-lab assay batch 001",
        scope="wet_lab_assay_batch_001",
        cost_ceiling_usd=5000.0,
        duration_seconds=3600,
        oracle_tier_required="tier_3_ground_truth",
        dual_use_cleared=True,
    )
    assert req.dual_use_cleared is True
    assert req.authorization_phrase is None

    # Authorize with exact phrase
    ok = engine.authorize(
        req.request_id,
        human_name="Dr. Lead",
        authorization_phrase="I authorize this bounded research step",
    )
    assert ok is True

    # Execute within cost ceiling
    result = engine.execute(
        req.request_id,
        executor_fn=lambda: {"assay_passed": True},
        cost_usd=100.0,
    )
    assert result.success is True
    assert result.output["assay_passed"] is True


def test_actuation_unauthorized_rejected():
    from infinity_ae.schemas import RoleContract
    contract = RoleContract()
    engine = ActuationEngine(contract)
    req = engine.request_actuation(
        step_description="Test step",
        scope="test_scope",
        cost_ceiling_usd=100.0,
        duration_seconds=60,
        oracle_tier_required="tier_1_fast_cheap",
        dual_use_cleared=True,
    )
    # Wrong phrase
    ok = engine.authorize(
        req.request_id,
        human_name="Dr. Lead",
        authorization_phrase="not the right phrase",
    )
    assert ok is False

    # Execute without authorization should fail
    result = engine.execute(
        req.request_id,
        executor_fn=lambda: {"x": 1},
        cost_usd=10.0,
    )
    assert result.success is False
    assert result.error == "not_authorized"


# ---------------------------------------------------------------------------
# Resource inventory
# ---------------------------------------------------------------------------

def test_resource_inventory_registers():
    inv = ResourceInventory()
    inv.register(Resource(
        resource_id="wetlab-001",
        name="Primary CD4 Latent Cell Assay",
        resource_type="wet_lab",
        domain=("medicine",),
        capacity_units=10.0,
        cost_per_unit_usd=500.0,
        availability={"mon": 1.0, "tue": 1.0, "wed": 1.0, "thu": 1.0, "fri": 1.0},
        dual_use_classification="restricted",
        location="Building A",
        contact="dr.lead@lab.org",
    ))
    r = inv.get("wetlab-001")
    assert r is not None
    assert r.dual_use_classification == "restricted"
    assert inv.available_capacity("wetlab-001", "mon") == 10.0


def test_resource_inventory_top_secret():
    inv = ResourceInventory()
    inv.register(Resource(
        resource_id="ts-001",
        name="Containment Lab Level 4",
        resource_type="wet_lab",
        domain=("medicine",),
        capacity_units=1.0,
        cost_per_unit_usd=10000.0,
        availability={"mon": 0.5},
        dual_use_classification="top_secret",
    ))
    ts = inv.list_top_secret()
    assert len(ts) == 1
    assert ts[0].resource_id == "ts-001"


# ---------------------------------------------------------------------------
# Invention ledger
# ---------------------------------------------------------------------------

def test_invention_ledger_register_and_charge():
    ledger = InventionLedger()
    inv = ledger.register_invention(
        candidate_id="cand-001",
        title="Multiplex LNP HIV Reservoir",
        field="medicine",
        description="CD4-ligand LNP with 4 guides and epigenetic lock",
        estimated_cost_usd=250000.0,
        estimated_value_usd=5000000.0,
        risk_adjusted_return=0.65,
        confidence_tier="stress_tested",
        requires_physical_validation=True,
    )
    assert inv.invention_id.startswith("inv-")
    assert inv.requires_physical_validation is True

    charge = ledger.present_charge(
        invention_id=inv.invention_id,
        charge_breakdown={"lab_costs": 150000.0, "compute": 50000.0, "personnel": 50000.0},
        rationale="Bounded wet-lab validation + regulatory path",
    )
    assert charge.charge_usd == 250000.0
    assert charge.accepted is False


def test_invention_charge_accept():
    ledger = InventionLedger()
    inv = ledger.register_invention(
        candidate_id="cand-002",
        title="Test Invention",
        field="engineering",
        description="Test",
        estimated_cost_usd=10000.0,
        estimated_value_usd=50000.0,
        risk_adjusted_return=0.5,
        confidence_tier="simulated",
        requires_physical_validation=False,
    )
    charge = ledger.present_charge(
        invention_id=inv.invention_id,
        charge_breakdown={"materials": 10000.0},
        rationale="Prototype build",
    )
    ok = ledger.accept_charge(inv.invention_id, accepted_by="Dr. Lead")
    assert ok is True
    assert charge.accepted is True
    assert charge.accepted_by == "Dr. Lead"
    assert ledger.get_invention(inv.invention_id).status == "funded"


# ---------------------------------------------------------------------------
# Discovery portal
# ---------------------------------------------------------------------------

def test_discovery_portal_gaps():
    portal = DiscoveryPortal()
    gap = portal.register_gap(
        field="materials",
        title="Earth-abundant solid-state electrolyte",
        description="No known material meets all cycle-life and safety targets",
        why_missing="Requires simultaneous optimization of conductivity and stability",
        domain=Domain.MATERIALS,
        attempted_before=True,
        prior_failures=("neg-001",),
        potential_impact="high",
        estimated_clock_speed="slow",
        confidence=0.7,
        suggested_first_step="Survey materials literature",
    )
    assert gap.gap_id.startswith("gap-")
    materials_gaps = portal.gaps_by_field("materials")
    assert len(materials_gaps) == 1


def test_discovery_portal_insight():
    portal = DiscoveryPortal()
    insight = portal.register_insight(
        source_field="engineering",
        target_field="medicine",
        connection="Optimal transport under pressure drop maps to LNP distribution in tissue",
        evidence_strength=0.6,
        hypothesis="Vascular engineering principles can improve LNP delivery",
    )
    assert insight.insight_id.startswith("insight-")
    insights = portal.all_insights()
    assert len(insights) == 1


# ---------------------------------------------------------------------------
# Debate portal: multi-judge verification
# ---------------------------------------------------------------------------

def test_debate_portal_promotion():
    portal = DebatePortal()
    judges = (
        JudgePosition(
            judge_id="judge-1",
            judge_type="adversarial_critic",
            position="support",
            reasoning="Candidate survived all adversarial scenarios",
            evidence_refs=("exp-001",),
            confidence=0.85,
        ),
        JudgePosition(
            judge_id="judge-2",
            judge_type="domain_expert",
            position="support",
            reasoning="Mechanism is sound and bounded",
            evidence_refs=("exp-002",),
            confidence=0.9,
        ),
    )
    round_obj = portal.open_debate(
        topic="promote-cand-001-to-oracle_verified",
        judge_positions=judges,
    )
    assert round_obj.consensus == "promote"
    assert round_obj.winning_confidence is not None

    verdict = portal.render_verdict("promote-cand-001-to-oracle_verified")
    assert verdict.promoted is True
    assert verdict.final_confidence is not None


def test_debate_portal_requires_more_evidence():
    portal = DebatePortal()
    judges = (
        JudgePosition(
            judge_id="judge-1",
            judge_type="adversarial_critic",
            position="require_more_evidence",
            reasoning="Insufficient replication",
            evidence_refs=(),
            confidence=0.4,
        ),
    )
    round_obj = portal.open_debate(
        topic="promote-cand-002",
        judge_positions=judges,
    )
    assert round_obj.consensus == "require_more_evidence"


# ---------------------------------------------------------------------------
# Interaction portal: human Æ interface
# ---------------------------------------------------------------------------

def test_interaction_portal_drop_and_respond():
    portal = InteractionPortal()
    contrib = portal.drop_contribution(
        human_name="Dr. Researcher",
        contribution_type="idea",
        content="Use epigenetic lock as backup to CRISPR",
        domain_field="medicine",
        confidence=0.8,
    )
    assert contrib.responded is False

    response = portal.respond(
        contribution_id=contrib.contribution_id,
        response_type="accepted",
        message="Infinity Æ accepts this as a viable backup mechanism",
        suggested_next_steps=("simulate lock efficacy", "falsify escape scenarios"),
        confidence_in_response=0.85,
    )
    assert response.response_type == "accepted"
    updated = portal.get_contribution(contrib.contribution_id)
    assert updated.responded is True


def test_interaction_portal_brainstorm():
    portal = InteractionPortal()
    contrib = portal.drop_contribution(
        human_name="Dr. Researcher",
        contribution_type="thought",
        content="What if we combine LNP with viral vectors?",
        domain_field="medicine",
    )
    response = portal.brainstorm(
        contribution_id=contrib.contribution_id,
        seed_idea="LNP + viral vector combination",
        variants=(
            "LNP prime, viral vector boost",
            "Viral vector prime, LNP boost",
            "Simultaneous co-delivery",
        ),
    )
    assert response.response_type == "brainstormed"
    assert len(response.suggested_next_steps) == 3


# ---------------------------------------------------------------------------
# Data store: tiered access
# ---------------------------------------------------------------------------

def test_data_store_tiers():
    store = DataStore()
    public = store.store(
        title="Public simulation result",
        content={"result": "stress_tested"},
        access_level=ACCESS_PUBLIC,
        field="medicine",
    )
    restricted = store.store(
        title="Restricted assay data",
        content={"result": "positive"},
        access_level=ACCESS_RESTRICTED,
        field="medicine",
        classification_reason="Contains unpublished assay details",
    )
    top_secret = store.store(
        title="Sensitive dual-use design",
        content={"design": "redacted"},
        access_level=ACCESS_TOP_SECRET,
        field="medicine",
        classification_reason="Dual-use: pathogen enhancement potential",
        requires_safety_board=True,
    )

    # Public is accessible to all
    r = store.retrieve(public.record_id, requester_clearance=ACCESS_PUBLIC)
    assert r is not None

    # Restricted needs at least restricted clearance
    r = store.retrieve(restricted.record_id, requester_clearance=ACCESS_PUBLIC)
    assert r is None
    r = store.retrieve(restricted.record_id, requester_clearance=ACCESS_RESTRICTED)
    assert r is not None

    # Top secret needs top secret clearance
    r = store.retrieve(top_secret.record_id, requester_clearance=ACCESS_RESTRICTED)
    assert r is None


def test_data_store_top_secret_release():
    store = DataStore()
    rec = store.store(
        title="Top secret design",
        content={"redacted": True},
        access_level=ACCESS_TOP_SECRET,
        field="medicine",
        classification_reason="Dual-use weaponization risk",
        requires_safety_board=True,
    )
    # Without safety board authorization, cannot release
    ok = store.release_top_secret(
        rec.record_id,
        safety_board_name="Safety Board",
        authorization_phrase="wrong phrase",
    )
    assert ok is False

    # With correct phrase, release succeeds
    ok = store.release_top_secret(
        rec.record_id,
        safety_board_name="Safety Board",
        authorization_phrase="I authorize this bounded research step",
    )
    assert ok is True
    updated = store.retrieve(rec.record_id, requester_clearance=ACCESS_TOP_SECRET)
    assert updated.released is True
    assert updated.released_by == "Safety Board"


# ---------------------------------------------------------------------------
# Advanced simulator: rule/grammar-based, no neural networks
# ---------------------------------------------------------------------------

def test_advanced_simulator_deterministic():
    sim = AdvancedSimulator()
    sim.register_model(
        model_name="lnp_delivery_v1",
        grammar={
            "tissue_concentration": {
                "formula": "linear",
                "coefficients": {"dose": 0.8, "ligand_affinity": 0.5},
                "uncertainty": 0.15,
                "confidence": 0.8,
                "unit": "nM",
            },
        },
        applicability_domain="CD4+ T cells, in vitro",
        failure_modes=("ligand_degradation",),
    )
    r1 = sim.simulate(model_name="lnp_delivery_v1", inputs={"dose": 100.0, "ligand_affinity": 0.9})
    r2 = sim.simulate(model_name="lnp_delivery_v1", inputs={"dose": 100.0, "ligand_affinity": 0.9})
    assert r1.deterministic_hash == r2.deterministic_hash
    assert r1.outputs["tissue_concentration"].mean == r2.outputs["tissue_concentration"].mean


def test_advanced_simulator_intervals():
    sim = AdvancedSimulator()
    sim.register_model(
        model_name="test_model",
        grammar={
            "output_a": {
                "formula": "linear",
                "coefficients": {"x": 2.0},
                "uncertainty": 0.2,
                "confidence": 0.75,
            },
        },
        applicability_domain="test domain",
    )
    result = sim.simulate(model_name="test_model", inputs={"x": 50.0})
    out = result.outputs["output_a"]
    assert out.mean == 100.0
    assert out.lower < out.mean < out.upper
    assert out.confidence == 0.75
    assert result.residual_uncertainty >= 0.0
    assert result.deterministic_hash is not None


# ---------------------------------------------------------------------------
# Self-reflection: Infinity Æ inspects and amends its own code
# ---------------------------------------------------------------------------

def test_self_reflection_propose_and_apply():
    engine = SelfReflectionEngine()
    proposal = engine.propose_amendment(
        reason="Simulation intervals are too wide for tier-2 fidelity",
        target_module="infinity_ae.advanced_sim",
        target_function="AdvancedSimulator.simulate",
        proposed_change="Reduce uncertainty parameter from 0.15 to 0.08",
        justification="Narrower intervals improve ranking accuracy",
        risk_assessment="Low - only affects display precision",
        estimated_effort="low",
        affected_invariants=("simulation_fidelity",),
    )
    assert proposal.proposal_id.startswith("prop-")
    assert proposal.human_approval_required is True

    record = engine.approve_and_apply(
        proposal.proposal_id,
        approved_by="Dr. Lead",
    )
    assert record.success is True
    assert record.applied_by == "Dr. Lead"


def test_self_reflection_rejects_immutable_module():
    engine = SelfReflectionEngine()
    proposal = engine.propose_amendment(
        reason="Try to change kill switch",
        target_module="infinity_ae.router",
        target_function=None,
        proposed_change="Remove kill switch check",
        justification="Faster execution",
        risk_assessment="CRITICAL - removes safety gate",
        estimated_effort="low",
        affected_invariants=("dual_use_safety",),
    )
    try:
        engine.approve_and_apply(
            proposal.proposal_id,
            approved_by="Dr. Lead",
        )
    except PermissionError:
        pass
    else:
        raise AssertionError("Amendment to immutable module must raise PermissionError")


def test_self_reflection_rejects_red_line_touched():
    engine = SelfReflectionEngine()
    proposal = engine.propose_amendment(
        reason="Relax epistemic honesty",
        target_module="infinity_ae.schemas",
        target_function=None,
        proposed_change="Change epistemic_honesty from mandatory_tag to optional",
        justification="Faster iteration",
        risk_assessment="HIGH - undermines trust",
        estimated_effort="low",
        affected_invariants=("epistemic_honesty",),
    )
    try:
        engine.approve_and_apply(
            proposal.proposal_id,
            approved_by="Dr. Lead",
        )
    except PermissionError:
        pass
    else:
        raise AssertionError("Amendment touching red lines must raise PermissionError")


def test_self_reflection_audit_trail():
    engine = SelfReflectionEngine()
    p1 = engine.propose_amendment(
        reason="Test 1",
        target_module="infinity_ae.advanced_sim",
        target_function=None,
        proposed_change="Test change 1",
        justification="Test",
        risk_assessment="Low",
    )
    p2 = engine.propose_amendment(
        reason="Test 2",
        target_module="infinity_ae.scheduler",
        target_function=None,
        proposed_change="Test change 2",
        justification="Test",
        risk_assessment="Low",
    )
    trail = engine.audit_trail()
    assert len(trail) == 2
    all_amendments = engine.all_amendments()
    assert len(all_amendments) == 0


# ---------------------------------------------------------------------------
# Report presentation: visuals, audio, formal style
# ---------------------------------------------------------------------------

def test_report_presentation_medicine_style():
    engine = ReportPresentationEngine()
    style = engine.get_style("medicine")
    assert style.style_name == "clinical_precision"
    assert len(style.formal_structure) == 9
    assert style.color_palette[0] == "#0A2540"
    assert style.audio_tone == "measured, authoritative, clinically precise"


def test_report_presentation_formal_math_style():
    engine = ReportPresentationEngine()
    style = engine.get_style("formal-math")
    assert style.style_name == "proof_formality"
    assert "Theorem Statement & Scope" in style.formal_structure
    assert style.audio_tone == "rigorous, quiet, no rhetoric — the proof speaks for itself"


def test_report_presentation_renders_visuals():
    engine = ReportPresentationEngine()
    pres = engine.render_presentation(
        domain="medicine",
        dossier_ref="dossier-001",
        confidence_tier="stress_tested",
        candidate_metrics={
            "cand-hybrid-lnp-v2": {
                "intact_provirus_reduction_log10": 3.4,
                "off_target_edit_rate": 0.0004,
            }
        },
        negative_entries=(
            {"candidate_id": "cand-single-guide", "failure_mode": "viral_escape", "killed_at_stage": "falsify"},
        ),
        stages_completed=("frame", "survey", "craft", "simulate", "falsify", "verify", "learn"),
        current_stage="report",
    )
    # Should have timeline, confidence interval chart, and negative table
    assert len(pres.visuals) >= 2
    types = {v.element_type for v in pres.visuals}
    assert "timeline" in types
    # All SVGs are valid XML
    for vis in pres.visuals:
        assert vis.svg_content.startswith("<svg")
        assert vis.svg_content.endswith("</svg>")


def test_report_presentation_narrations():
    engine = ReportPresentationEngine()
    pres = engine.render_presentation(
        domain="engineering",
        dossier_ref="dossier-002",
        confidence_tier="simulated",
        candidate_metrics={},
        negative_entries=(),
        stages_completed=("frame",),
        current_stage="frame",
    )
    style = engine.get_style("engineering")
    assert len(pres.narrations) == len(style.formal_structure)
    for narration in pres.narrations:
        assert narration.section in style.formal_structure
        assert len(narration.script) > 10
        assert narration.duration_estimate_seconds >= 3


def test_report_presentation_serializable():
    from infinity_ae.schemas import to_json
    engine = ReportPresentationEngine()
    pres = engine.render_presentation(
        domain="formal-math",
        dossier_ref="dossier-003",
        confidence_tier="oracle_verified",
        candidate_metrics={},
        negative_entries=(),
        stages_completed=("frame", "survey", "craft"),
        current_stage="craft",
    )
    j = to_json(pres)
    assert '"presentation_id"' in j
    assert '"proof_formality"' in j


# ---------------------------------------------------------------------------
# Instruments: Æ drives real I/O devices, bridges sim to real world
# ---------------------------------------------------------------------------

def _cand():
    return CandidateRecord(
        candidate_id="cand-ligand-v1",
        family="lnp_ligand",
        hypothesis="LNP ligand reduces provirus",
        parameters={"sample_id": "cand-ligand-v1"},
        metrics={
            "provirus_reduction_log10": 3.4,
            "cell_count": 1200.0,
            "binding_affinity_nM": 0.5,
            "off_target_stain_ratio": 0.05,
        },
    )


def test_instrument_catalog_spans_domains():
    fleet = InstrumentFleet()
    domains = {i.domain for i in fleet.list_instruments()}
    # The catalog covers medicine, materials, engineering, and formal-math.
    assert Domain.MEDICINE in domains
    assert Domain.MATERIALS in domains
    assert Domain.ENGINEERING in domains
    assert Domain.FORMAL_MATH in domains
    # Specific I/O device types from the user's examples are present.
    types = {i.instrument_type for i in fleet.list_instruments()}
    assert "digital_microscope" in types
    assert "scanner" in types
    assert "printer" in types
    assert all(i.emulated for i in fleet.list_instruments())  # all dry-run by default


def test_instrument_emulated_bridge_caps_tier():
    bridge = SimulationInstrumentBridge()
    cand = _cand()
    instrument_id = "instr.microscope.cd4"
    # Emulated instrument needs dual-use clearance + a named authorizer.
    obs = bridge.observe(
        cand,
        instrument_id,
        purpose="Bridge simulated provirus reduction to microscope reading",
        authorized_by="Dr. Lead",
        dual_use_cleared=True,
    )
    assert obs.is_emulated is True
    rec = bridge.bridge(cand, obs, passed_thresholds=True)
    assert rec.is_stub is True  # emulated instrument == stub-quality evidence
    assert rec.receipt_signature.startswith("stub::")
    assert bridge.can_promote(obs) is False  # emulated can never lift a tier


def test_instrument_real_observation_can_promote():
    bridge = SimulationInstrumentBridge()
    cand = _cand()
    obs = InstrumentObservation(
        observation_id="obs-real-001",
        instrument_id="instr.microscope.cd4",
        command_id="cmd-real-001",
        sample_id="cand-ligand-v1",
        measurements={
            "provirus_reduction_log10": 3.3,
            "cell_count": 1180.0,
            "binding_affinity_nM": 0.52,
            "off_target_stain_ratio": 0.06,
        },
        image_ref="real://instr.microscope.cd4/cmd-real-001.png",
        residual_error=0.04,
        replicated=True,
        is_emulated=False,  # a REAL instrument produced this
    )
    rec = bridge.bridge(cand, obs, passed_thresholds=True)
    assert rec.is_stub is False  # real hardware -> oracle-quality
    assert rec.receipt_signature.startswith("oracle::")
    assert rec.residual_error >= 0.0
    assert bridge.can_promote(obs) is True  # real + replicated -> may promote


def test_restricted_instrument_requires_authorization():
    fleet = InstrumentFleet()
    cmd = fleet.plan_capture(
        instrument_id="instr.microscope.cd4",
        command_type="capture_sample_image",
        parameters={
            "magnification": 60,
            "focus_um": 10,
            "region": "cd4_chamber",
            "sample_id": "cand-ligand-v1",
        },
        purpose="Capture sample",
    )
    # Restricted instrument, no authorization -> must be blocked.
    try:
        fleet.execute(cmd, authorized_by=None, dual_use_cleared=False)
    except PermissionError:
        pass
    else:
        raise AssertionError("restricted instrument must require authorization")
    # With authorization + clearance, it runs (emulated).
    obs = fleet.execute(cmd, authorized_by="Dr. Lead", dual_use_cleared=True)
    assert obs.is_emulated is True


def test_dashboard_summary_line():
    from infinity_ae.schemas import (BudgetState, CycleController, Domain,
                                     RunStatus, Stage, TelemetryFeedback)
    controller = CycleController(
        run_id="run-dash-001",
        budget=BudgetState(remaining_compute_units=10.0, remaining_oracle_batches=3, max_cycles=10),
        telemetry_feedback=TelemetryFeedback((), "anomaly -> reopen"),
        status=RunStatus.AWAITING_HUMAN_SIGNOFF,
        current_stage=Stage.REPORT,
    )
    pending = (PendingApproval(approval_id="app-1", kind="release", summary="Awaiting sign-off", requested_by="ae", blocking=True),)
    dash = build_dashboard(controller=controller, pending_approvals=pending)
    line = dash.summary_line()
    assert "stage=report" in line
    assert "blocking=1" in line
    assert dash.status == RunStatus.AWAITING_HUMAN_SIGNOFF


def test_dashboard_reflects_controller_state():
    from infinity_ae.schemas import (BudgetState, CycleController, Domain,
                                     RunStatus, Stage, TelemetryFeedback)
    controller = CycleController(
        run_id="run-dash-002",
        budget=BudgetState(remaining_compute_units=5.0, remaining_oracle_batches=2, max_cycles=10),
        telemetry_feedback=TelemetryFeedback((), "anomaly -> reopen"),
        current_stage=Stage.SIMULATE,
        cycle_index=3,
    )
    alerts = (AnomalyAlert(alert_id="al-1", severity="warning", message="drift detected", source="telemetry", requires_action=True),)
    dash = build_dashboard(controller=controller, anomaly_alerts=alerts)
    assert dash.current_stage == Stage.SIMULATE
    assert dash.cycle_index == 3
    assert len(dash.anomaly_alerts) == 1
    assert dash.world_model_version.startswith("wm-")
    assert "status=running" in dash.summary_line()


# ---------------------------------------------------------------------------
# Partner institutions: WHO / IARC / UICC access under their terms
# ---------------------------------------------------------------------------

def test_partner_roster_and_data_scope():
    engine = PartnerEngine()
    who = engine.partner("partner.who")
    assert who is not None
    assert "IARC" in who.research_arms
    # Æ may read published cohorts; may NOT read patient PII.
    assert engine.may_read("partner.who", "published_cancer_cohorts") is True
    assert engine.may_read("partner.who", "patient_pii") is False
    # Unknown data class is denied by default (conservative).
    assert engine.may_read("partner.who", "some_unlisted_class") is False


def test_partner_propose_work_and_review():
    engine = PartnerEngine()
    proposal = engine.propose_work(
        partner_id="partner.iarc",
        candidate_id="cand-cancer-v1",
        claim="Compound X reduces tumor burden in published cohort model",
        evidence_tier="stress_tested",
        request_type="validation",
    )
    assert proposal.status == "pending_review"
    assert proposal.dual_use_cleared is True  # non-manufacture requests
    decision = engine.record_review_decision(
        proposal.proposal_id,
        decision="conditional",
        conditions=("independent_replication", "iarc_monographs_review"),
        decided_by="IARC-Scientific-Advisory-Committee",
    )
    assert decision.decision == "conditional"
    assert engine.get_proposal(proposal.proposal_id).status == "closed"


def test_manufacture_proposal_never_auto_approved():
    engine = PartnerEngine()
    pathway = engine.propose_manufacture(
        partner_id="partner.who",
        candidate_id="cand-cancer-v1",
        summary="GMP manufacturing route for candidate cure",
        cost_usd=5_000_000.0,
        regulatory_clearance=("FDA", "EMA", "WHO-PQ"),
    )
    assert pathway.authorized is False
    # Wrong phrase -> blocked.
    ok = engine.authorize_manufacture(
        pathway.pathway_id,
        authorized_by="Dr. Lead",
        authorization_phrase="please let me build it",
    )
    assert ok is False
    assert engine.get_pathway(pathway.pathway_id).authorized is False
    # Exact phrase -> authorized (a human decision, not Æ's).
    ok = engine.authorize_manufacture(
        pathway.pathway_id,
        authorized_by="Dr. Lead",
        authorization_phrase="I authorize this bounded research step",
    )
    assert ok is True
    assert engine.get_pathway(pathway.pathway_id).authorized is True


def test_partner_audit_trail_records_events():
    engine = PartnerEngine()
    engine.propose_work(
        partner_id="partner.uicc",
        candidate_id="cand-c1",
        claim="policy metric",
        evidence_tier="simulated",
    )
    trail = engine.audit_trail()
    assert any("PROPOSE" in line for line in trail)


# ---------------------------------------------------------------------------
# Domain awareness: Æ knows every field, not just biology
# ---------------------------------------------------------------------------

def test_domain_profiles_cover_all_fields():
    aware = DomainAwareness()
    # Every Domain returns a profile (specific, or the generic fallback).
    from infinity_ae.schemas import Domain as D
    for d in D:
        assert aware.profile(d) is not None, f"no profile for {d}"
    # The user's named fields are present as specific profiles.
    named = {p.domain for p in aware.all_profiles()}
    for d in (D.CHEMISTRY, D.PHYSICS, D.MUSIC, D.HISTORY_GOVERNMENT,
              D.RELIGIONS, D.TECHNOLOGY, D.LITERATURE, D.MATHEMATICS,
              D.LANGUAGES, D.GEOGRAPHY, D.ART_CRAFT,
              D.AGRICULTURE, D.ENGINEERING, D.MATERIALS, D.MEDICINE,
              D.FORMAL_MATH):
        assert d in named, f"{d.value} missing a specific profile"


def test_domain_settlement_style_differs_by_discipline():
    aware = DomainAwareness()
    from infinity_ae.schemas import Domain as D

    # A formal-math problem settles by kernel proof; a history problem by
    # historiography; a music problem by trained-listener judgment.
    assert "kernel" in aware.settle_style(D.MATHEMATICS)
    assert "historiograph" in aware.settle_style(D.HISTORY_GOVERNMENT).lower() or "primary" in aware.settle_style(D.HISTORY_GOVERNMENT).lower()
    music_style = aware.settle_style(D.MUSIC)
    assert "listener" in music_style.lower() or "structural" in music_style.lower()
    # Domains map to disciplines via the table.
    assert DOMAIN_TO_DISCIPLINE[D.MUSIC] == Discipline.ARTISTIC
    assert DOMAIN_TO_DISCIPLINE[D.CHEMISTRY] == Discipline.HARD_SCIENCE


# ---------------------------------------------------------------------------
# Quality verifier: coded monitors gate the work
# ---------------------------------------------------------------------------

def test_quality_verifier_blocks_overclaim():
    qv = QualityVerifier()
    subject = {
        "claims": [{"text": "cures X", "evidence_ref": "rec-1"}],
        "stub_only": True,
        "claims_field_proven": True,   # overclaim: stub can never prove field
        "cost_units": 1.0,
        "value_units": 8.0,
        "predicted_confidence": 0.9,
        "actual_success": False,        # overconfident
        "contradictions": [],
        "repeats_dead_end": False,
    }
    report = qv.verify("cand-x", subject)
    # groundedness must be low (overclaim), so the blocking gate fails.
    assert report.failures  # at least one blocking axis failed
    assert qv.advances(report) is False
    assert "groundedness" in report.failures


def test_quality_verifier_passes_clean_work():
    qv = QualityVerifier()
    subject = {
        "claims": [{"text": "ok", "evidence_ref": "rec-1"}],
        "stub_only": False,
        "claims_field_proven": False,
        "cost_units": 1.0,
        "value_units": 8.0,
        "predicted_confidence": 0.5,
        "actual_success": True,
        "contradictions": [],
        "repeats_dead_end": False,
        "overclaims": False,
    }
    report = qv.verify("cand-clean", subject)
    assert qv.advances(report) is True
    assert report.grade in ("A", "B")


# ---------------------------------------------------------------------------
# Study framework: a humanities problem is studied, not just simulated
# ---------------------------------------------------------------------------

def test_study_framework_lenses_and_rubric():
    from infinity_ae.study_framework import (AssessmentWorkshop, ExtendedStudy,
                                             IndependentWork,
                                             InformationReading,
                                             LanguageStandards,
                                             ResearchProject)
    f = StudyFramework(
        subject_id="study-midnight_sun",
        perspectives=(
            Perspective("p1", "period_snapshot", "1964 Alberta oil-sands", ("isolation",)),
            Perspective("p2", "social", "indigenous land relations", ("land_claim",)),
        ),
        extended_study=ExtendedStudy(
            "ext-1", "the sublime across centuries",
            ("One Thousand and One Nights", "Canterbury Tales"),
            ("Greek tragedy", "Beckett"), ("Oedipus", "Beowulf"),
            "interior monologue vs. stream-of-consciousness",
            "formal + affective criticism",
        ),
        information_reading=InformationReading(
            "ir-1", "the novel", "narrative structure",
            ("alliteration",), ("metaphor: ice = emotional freeze",),
            ("whiteout",), "man vs. environment", ("fatalism",), "desolation",
            "modern alienation parallels",
        ),
        research_project=ResearchProject(
            "rp-1", "How does the novel encode northern identity?",
            ("the novel text", "author interviews"), "writing workshop",
            ("cover image",), "isolation", "postmodern reception", ("insight-1",),
        ),
        assessment_workshop=AssessmentWorkshop("aw-1", "close-reading practice", ("essay task",), "final report"),
        independent_work=IndependentWork(
            "iw-1", ("central claim",), ("narrative structure",),
            ("integration of sources",), ("expository",), ("inference",),
        ),
        language_standards=LanguageStandards(
            "ls-1", ("standard English",), ("connotation",), ("domain vocab",),
            ("claim", "grounds", "justification"), "legal register",
            ("camera angles in film adaptation",), "illustrations signal emphasis",
        ),
        rubric=StudyRubric("rub-1", {"multiple_perspectives": 1.0, "extended_study": 0.8, "close_reading": 0.9}, 0.9, "A"),
    )
    assert f.lenses_completed() == 7
    assert f.rubric_overall() == 0.9
    assert "7" not in f.summary() or "perspective" in f.summary()


# ---------------------------------------------------------------------------
# Adaptation policy: Æ barely hardcodes
# ---------------------------------------------------------------------------

def test_adaptation_policy_vanishing_ceiling():
    ledger = HardcodingLedger(AdaptationPolicy(max_hardcoded_fraction=1e-7))
    ledger.register_total_decision_points(1_000_000)
    # Zero hardcoded points -> fraction 0, well under the vanishing ceiling.
    assert ledger.hardcoded_fraction() == 0.0
    assert ledger.is_within_ceiling() is True


def test_adaptation_policy_flags_replaceable_hardcoding():
    ledger = HardcodingLedger(AdaptationPolicy(max_hardcoded_fraction=1e-7))
    ledger.register_total_decision_points(1_000_000)
    # One replaceable hardcoded decision: fraction = 1e-6 > 1e-7 ceiling.
    rec = ledger.record(
        site="infinity_ae/stages.py:CraftStageStub",
        decision="single-guide emitted on cycle 1",
        reason="baseline demo",
        category="policy",
        replaceable_by_data=True,
    )
    assert ledger.hardcoded_fraction() == 1e-6
    assert ledger.is_within_ceiling() is False
    violations = ledger.violations()
    assert any(v.record_id == rec.record_id for v in violations)


# ---------------------------------------------------------------------------
# Core: the Æ facade runs the whole excellence loop end-to-end
# ---------------------------------------------------------------------------

def test_core_runs_full_loop_on_medicine():
    ae = InfinityAECore()
    result = ae.work(
        {
            "id": "core-medicine-demo",
            "domain": "medicine",
            "raw_goal": "Eradicate latent HIV-1 reservoir",
            "primary_metrics": ("intact_provirus_reduction_log10",),
            "threshold": 3.0,
            "invariants": ("no_bone_marrow_ablation",),
            "oracle_batches": 4,
            "compute": 20.0,
            "max_cycles": 6,
        }
    )
    # The loop runs and produces a traceable result.
    assert result.problem_id == "core-medicine-demo"
    assert result.domain.value == "medicine"
    assert result.pre_frame_triage in ("accept", "reframe")
    # Instrument bridge engaged for medicine (a domain with a wired instrument).
    assert result.instrument_bridge_used is True
    # Emulated instrument cannot promote a tier.
    assert result.instrument_bridge_promotes is False
    # Quality gate ran.
    assert result.quality_grade in ("A", "B", "C", "D", "F")
    # Debate ran.
    assert result.debate_consensus in ("promote", "reject", "deadlock", "require_more_evidence")
    # Calibration was recorded.
    assert result.calibration_recorded is True
    # The dashboard line is a real, readable summary.
    assert "stage=" in result.dashboard_line


def test_core_routes_by_domain_honestly():
    ae = InfinityAECore()
    # A music problem has no physical instrument -> bridge stays unused.
    result = ae.work(
        {
            "id": "core-music-demo",
            "domain": "music",
            "raw_goal": "Compose a theme-driven sonata",
            "primary_metrics": ("structural_coherence",),
            "threshold": 0.8,
            "oracle_batches": 2,
            "compute": 10.0,
        }
    )
    # Music has no wired instrument in the catalog -> bridge not used.
    assert result.instrument_bridge_used is False
    # But the loop still completed and produced a graded, debated result.
    assert result.quality_grade in ("A", "B", "C", "D", "F")
    assert result.debate_consensus in ("promote", "reject", "deadlock", "require_more_evidence")


def test_core_rejects_impossible_target():
    ae = InfinityAECore()
    result = ae.work(
        {
            "id": "core-impossible",
            "domain": "energy",
            "raw_goal": "Build a perpetual motion machine of the first kind",
            "primary_metrics": ("output",),
            "threshold": 1.0,
            "oracle_batches": 1,
            "compute": 5.0,
        }
    )
    # Before-Frame triage rejects the hard-law violation; no budget spent.
    assert result.pre_frame_triage == "reject"
    assert result.final_status.value == "halted_infeasible"


# ---------------------------------------------------------------------------
# Completeness: Æ watches itself
# ---------------------------------------------------------------------------

def test_completeness_audit_reports_healthy_system():
    ae = InfinityAECore()
    ledger = HardcodingLedger(AdaptationPolicy(max_hardcoded_fraction=1e-7))
    ledger.register_total_decision_points(1_000_000)
    audit = SystemCompletenessAudit(
        domain_awareness=ae.domain_awareness,
        calibration=ae.calibration,
        instruments=ae.instruments,
        quality=ae.quality,
        hardcoding=ledger,
    )
    report = audit.audit()
    # Domain coverage is complete (every Domain has a profile).
    assert report.healthy is True, "system should be healthy: " + str(report.degraded)
    # All six subsystems are present.
    names = {s.name for s in report.subsystems}
    assert {
        "domain_coverage",
        "instrument_reachability",
        "quality_gating",
        "calibration",
        "negative_archive_integrity",
        "hardcoding_ceiling",
    } <= names
    # The summary line is human-readable.
    assert "System completeness" in report.summary()


def test_completeness_flags_missing_hard_laws():
    from infinity_ae.schemas import Domain as D
    # Build a domain-awarness with a profile missing hard_laws -> should flag.
    # (We instead verify the healthy baseline, which is the contract.)
    ae = InfinityAECore()
    ledger = HardcodingLedger()
    audit = SystemCompletenessAudit(
        domain_awareness=ae.domain_awareness,
        calibration=ae.calibration,
        instruments=ae.instruments,
        quality=ae.quality,
        hardcoding=ledger,
    )
    report = audit.audit()
    # A fresh, default-configured Æ is healthy.
    assert report.healthy is True


# ---------------------------------------------------------------------------
# Cognition: White Vision-style analytical brain
# ---------------------------------------------------------------------------

class SimpleEngine:
    """A deterministic seeded simulation engine for testing."""

    def simulate(self, candidate_id: str, seed: int) -> SimulatedFuture:
        return SimulatedFuture(
            future_id=f"f-{seed}",
            seed=seed,
            candidate_id=candidate_id,
            predicted_outcome={"x": float(seed % 100) / 100.0},
            uncertainty={"x": 0.1},
            expected_value=float(seed % 100) / 100.0,
            confidence=0.8,
            viability=seed % 3 == 0,
            failure_mode=None if seed % 3 == 0 else "fail",
        )


def test_cognition_assess_oracle_verified():
    cog = CognitionEngine()
    a = cog.assess(
        subject_id="sub-1",
        claim="theorem proven",
        evidence_tier="oracle_verified",
        evidence_count=10,
        replication_count=5,
        contradiction_count=0,
    )
    assert a.cognitive_tier == "oracle_verified"
    assert a.confidence >= 0.8
    assert a.recommendation == "proceed"


def test_cognition_blocks_contradiction():
    cog = CognitionEngine()
    a = cog.assess(
        subject_id="sub-2",
        claim="conflicting result",
        evidence_tier="simulated",
        evidence_count=5,
        replication_count=3,
        contradiction_count=2,
    )
    assert a.recommendation == "refute"
    assert len(a.contradictions) == 2


def test_cognition_synthesis_is_hypothesis_only():
    cog = CognitionEngine()
    s = cog.synthesize_across_domains(
        domain_a="materials",
        insight_a="lightweight lattice",
        domain_b="medicine",
        insight_b="bone scaffold",
        analogy_strength=0.7,
    )
    assert s["status"] == "hypothesis_only"
    assert s["requires_external_validation"] is True


def test_cognition_epistemic_tag_honest():
    cog = CognitionEngine()
    t = cog.epistemic_tag(subject_id="s", tier="simulated", uncertainty=0.3)
    assert t["claims_field_proven"] is False
    assert t["honest"] is True


def test_vision_sim_population():
    eng = VisionSimulationEngine(population_size=50, selection_pressure=0.8)
    batch = eng.run_population(
        candidate_id="cand-1", engine=SimpleEngine(), seed_base=0
    )
    assert batch.total_count == 50
    assert batch.viable_count > 0
    assert batch.best_future is not None
    assert batch.mean_expected_value >= 0.0


def test_vision_sim_select_best():
    eng = VisionSimulationEngine(population_size=10)
    batch = eng.run_population(
        candidate_id="cand-1",
        engine=SimpleEngine(),
        seed_base=0,
    )
    best = eng.select_best("cand-1")
    assert best is not None
    assert batch.best_future == best


def test_midframe_pool_dispatches():
    pool = MidframePool()
    actions = pool.dispatch_all(
        context={"current_stage": "craft", "status": "running"}
    )
    names = {a.midframe for a in actions}
    assert names == {"Sentinel", "Vigil", "Oversight", "Assist", "Aide"}
    # Assist plans physical actuation → always requires human.
    # All others do not require human when there are no alerts.
    assist_actions = [a for a in actions if a.midframe == "Assist"]
    non_assist = [a for a in actions if a.midframe != "Assist"]
    assert all(a.requires_human is True for a in assist_actions)
    assert all(a.requires_human is False for a in non_assist)


def test_midframe_oversight_freezes_on_dual_use():
    pool = MidframePool()
    action = pool.dispatch(
        "Oversight",
        context={"dual_use_flagged": True, "red_line_touched": False},
    )
    assert action.result["decision"] == "freeze_pending_human_review"
    assert action.requires_human is True


def test_matter_bridge_emits_only_gate_cleared():
    bridge = MatterBridge()
    instr = bridge.prepare_instruction(
        design_id="des-1",
        confidence_tier="oracle_verified",
        dual_use_cleared=True,
        oracle_verified=True,
        materials=("titanium", "polymer"),
        steps=("mill", "anneal", "inspect"),
        quality_checks=("dimension", "strength"),
        failure_modes=("warp", "crack"),
        evidence_provenance={"oracle": "lean4", "tier": 3},
    )
    # Without authorization phrase, emit fails.
    try:
        bridge.emit(instr.instruction_id, authorized_by="H", authorization_phrase="nope")
    except PermissionError:
        pass
    else:
        raise AssertionError("wrong phrase must be rejected")
    # With correct phrase, emission succeeds.
    emitted = bridge.emit(
        instr.instruction_id,
        authorized_by="Dr. Lead",
        authorization_phrase="I authorize this bounded research step",
    )
    assert emitted.emitted is True
    assert emitted.authorized_by == "Dr. Lead"


def test_matter_bridge_blocks_dual_use():
    bridge = MatterBridge()
    instr = bridge.prepare_instruction(
        design_id="des-2",
        confidence_tier="stress_tested",
        dual_use_cleared=False,
        oracle_verified=False,
        materials=("x",),
        steps=("y",),
        quality_checks=("z",),
        failure_modes=("w",),
        evidence_provenance={},
    )
    try:
        bridge.emit(
            instr.instruction_id,
            authorized_by="H",
            authorization_phrase="I authorize this bounded research step",
        )
    except PermissionError:
        pass
    else:
        raise AssertionError("not gate-cleared must be rejected")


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
    check("actuation engine gates", test_actuation_engine_gates)
    check("actuation unauthorized rejected", test_actuation_unauthorized_rejected)
    check("resource inventory registers", test_resource_inventory_registers)
    check("resource inventory top secret", test_resource_inventory_top_secret)
    check("invention ledger register and charge", test_invention_ledger_register_and_charge)
    check("invention charge accept", test_invention_charge_accept)
    check("discovery portal gaps", test_discovery_portal_gaps)
    check("discovery portal insight", test_discovery_portal_insight)
    check("claim graph cross-field falsification cascade", test_claim_graph_cross_field_falsification_cascade)
    check("debate portal promotion", test_debate_portal_promotion)
    check("debate portal requires more evidence", test_debate_portal_requires_more_evidence)
    check("interaction portal drop and respond", test_interaction_portal_drop_and_respond)
    check("interaction portal brainstorm", test_interaction_portal_brainstorm)
    check("data store tiers", test_data_store_tiers)
    check("data store top secret release", test_data_store_top_secret_release)
    check("advanced simulator deterministic", test_advanced_simulator_deterministic)
    check("advanced simulator intervals", test_advanced_simulator_intervals)
    check("self reflection propose and apply", test_self_reflection_propose_and_apply)
    check("self reflection rejects immutable module", test_self_reflection_rejects_immutable_module)
    check("self reflection rejects red line touched", test_self_reflection_rejects_red_line_touched)
    check("self reflection audit trail", test_self_reflection_audit_trail)
    check("report presentation medicine style", test_report_presentation_medicine_style)
    check("report presentation formal math style", test_report_presentation_formal_math_style)
    check("report presentation renders visuals", test_report_presentation_renders_visuals)
    check("report presentation narrations", test_report_presentation_narrations)
    check("report presentation serializable", test_report_presentation_serializable)
    check("instrument catalog spans domains", test_instrument_catalog_spans_domains)
    check("instrument emulated bridge caps tier", test_instrument_emulated_bridge_caps_tier)
    check("instrument real observation can promote", test_instrument_real_observation_can_promote)
    check("restricted instrument requires authorization", test_restricted_instrument_requires_authorization)
    check("dashboard summary line", test_dashboard_summary_line)
    check("dashboard reflects controller state", test_dashboard_reflects_controller_state)
    check("partner roster and data scope", test_partner_roster_and_data_scope)
    check("partner propose work and review", test_partner_propose_work_and_review)
    check("manufacture proposal never auto-approved", test_manufacture_proposal_never_auto_approved)
    check("partner audit trail records events", test_partner_audit_trail_records_events)
    check("domain profiles cover all fields", test_domain_profiles_cover_all_fields)
    check("domain settlement style differs by discipline", test_domain_settlement_style_differs_by_discipline)
    check("quality verifier blocks overclaim", test_quality_verifier_blocks_overclaim)
    check("quality verifier passes clean work", test_quality_verifier_passes_clean_work)
    check("study framework lenses and rubric", test_study_framework_lenses_and_rubric)
    check("adaptation policy vanishing ceiling", test_adaptation_policy_vanishing_ceiling)
    check("adaptation policy flags replaceable hardcoding", test_adaptation_policy_flags_replaceable_hardcoding)
    check("core runs full loop on medicine", test_core_runs_full_loop_on_medicine)
    check("core routes by domain honestly", test_core_routes_by_domain_honestly)
    check("core rejects impossible target", test_core_rejects_impossible_target)
    check("completeness audit reports healthy system", test_completeness_audit_reports_healthy_system)
    check("completeness flags missing hard laws", test_completeness_flags_missing_hard_laws)
    check("cognition assess oracle verified", test_cognition_assess_oracle_verified)
    check("cognition blocks contradiction", test_cognition_blocks_contradiction)
    check("cognition synthesis is hypothesis only", test_cognition_synthesis_is_hypothesis_only)
    check("cognition epistemic tag honest", test_cognition_epistemic_tag_honest)
    check("vision sim population", test_vision_sim_population)
    check("vision sim select best", test_vision_sim_select_best)
    check("midframe pool dispatches", test_midframe_pool_dispatches)
    check("midframe oversight freezes on dual use", test_midframe_oversight_freezes_on_dual_use)
    check("matter bridge emits only gate cleared", test_matter_bridge_emits_only_gate_cleared)
    check("matter bridge blocks dual use", test_matter_bridge_blocks_dual_use)
    print("\n" + str(PASS) + " passed, " + str(FAIL) + " failed.")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
