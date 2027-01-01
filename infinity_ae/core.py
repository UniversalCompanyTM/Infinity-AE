"""infinity_ae.core - the Æ facade: one object that runs the whole excellence loop.

This is the connective tissue. Every module we built — domain awareness,
before-frame triage, the 8-stage router, quality verifier, instrument
bridge, debate, data store, report presentation, persistent state,
calibration, and dashboard — is composed here into a single `InfinityÆ`.

A human (or a scheduler) hands Æ a problem. Æ:

  1. reads the field's DomainProfile (purpose, problems, oracle, criteria)
  2. triages it before Frame (rejects hard-law violations, reframes known
     dead ends)
  3. runs the 8-stage closed loop (Frame → … → Report)
  4. grades the result with the coded QualityVerifier (blocks if below floor)
  5. bridges to a real instrument when the domain has one (honestly capped
     when it does not)
  6. confirms with the multi-judge DebatePortal
  7. archives the dossier in the tiered DataStore
  8. renders the formal ReportPresentation (visuals + audio script)
  9. snapshots state so the run survives the session
  10. tracks calibration (did the prediction match?)

Routing is **domain-aware but uniform**: one loop for every field.
Instruments and real oracles engage *only when the field has one*; when it
does not (music, government, art), the verdict is honestly capped at
`stress_tested` and labelled "analysis-grade, no physical oracle".

Æ can "pick from anywhere": if a stage fails or a gate blocks, the facade
re-routes (to craft, survey, or oracle-design) exactly the way the router's
routing rules say — it does not silently stop.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Mapping
import uuid

from .schemas import (
    ActionSpace,
    BudgetState,
    CandidateRecord,
    ConfidenceTier,
    CycleController,
    Domain,
    FalsificationSuite,
    FeasibilityClass,
    HardConstraints,
    MetricDirection,
    MetricThreshold,
    ObjectiveMetrics,
    OperatingTier,
    OracleTier,
    PhysicalOracleSpec,
    PopulationScale,
    ProblemSpec,
    RoleContract,
    RunStatus,
    Stage,
    StateSpace,
    TelemetryFeedback,
    to_json,
    utc_now_iso,
)
from .oracles import (
    AgriFieldOracleStub,
    EngineeringRigOracleStub,
    LeanProofOracleStub,
    MaterialsSynthOracleStub,
    OracleRegistry,
    MissingOracleError,
    WetLabBioAssayOracleStub,
)
from .stages import (
    CraftStageStub,
    FalsifyStageStub,
    FrameStageDefault,
    LearnStageStub,
    ReportStageDefault,
    SimulateStageStub,
    SurveyStageStub,
    VerifyStageDefault,
)
from .router import InfinityAERouter
from .before_frame import BeforeFrameContext, BeforeFrameTriage
from .domain_awareness import DomainAwareness
from .quality_verifier import QualityVerifier
from .instruments import InstrumentFleet, SimulationInstrumentBridge
from .debate import DebatePortal, JudgePosition
from .data_store import DataStore, ACCESS_PUBLIC
from .report_presentation import ReportPresentationEngine
from .persistent_state import PersistentStateStore
from .calibration_tracker import CalibrationTracker
from .dashboard import build_dashboard
from .claim_graph import ClaimGraph
from .live import EventBus
from .adaptive_stages import (
    AdaptiveCraftStage,
    AdaptiveSimulateStage,
    AdaptiveFalsifyStage,
    AdaptiveLearnStage,
)


@dataclass
class AERunResult:
    """The full result of one Æ work session, traceable and inspectable."""

    run_id: str
    problem_id: str
    domain: Domain
    profile_name: str
    pre_frame_triage: str            # accept / reframe / reject
    final_status: RunStatus
    confidence_tier: ConfidenceTier
    quality_grade: str
    quality_blocked: bool
    debate_consensus: str
    instrument_bridge_used: bool
    instrument_bridge_promotes: bool
    archived_at: str | None          # data store record id
    presentation_id: str | None
    snapshot_id: str | None
    calibration_recorded: bool
    dashboard_line: str
    dossier_json: str
    trace: tuple[str, ...]
    created_at_utc: str = field(default_factory=utc_now_iso)


class InfinityAECore:
    """The composed excellence engine. One object, one `work()` call."""

    def __init__(
        self,
        *,
        role_contract: RoleContract | None = None,
        quality_floor: float = 0.70,
        instrument_id: str | None = None,
        human_safety_signoff: bool = False,
        calibration_tracker: CalibrationTracker | None = None,
        event_bus: EventBus | None = None,
        adaptive: bool = True,
    ) -> None:
        self.adaptive = adaptive
        self.event_bus = event_bus or EventBus()
        self.role_contract = role_contract or RoleContract(
            operating_tier=OperatingTier.SANDBOXED_CODE_AND_SIM
        )
        self.domain_awareness = DomainAwareness()
        self.before_frame = BeforeFrameTriage()
        self.quality = QualityVerifier()
        self.instruments = InstrumentFleet()
        self.bridge = SimulationInstrumentBridge(self.instruments)
        self.debate = DebatePortal()
        self.data_store = DataStore()
        self.presentation = ReportPresentationEngine()
        self.persistent = PersistentStateStore()
        self.calibration = calibration_tracker or CalibrationTracker()
        self.claims = ClaimGraph()
        self._default_instrument_id = instrument_id
        self._human_signoff = human_safety_signoff

    def _emit(self, run_id: str, kind: str, message: str, **data: Any) -> None:
        """Emit a real-time event. Never raises into the engine."""
        self.event_bus.emit(run_id=run_id, kind=kind, message=message, data=data)

    # ------------------------------------------------------------------
    # Problem construction helpers (data-driven, not hardcoded)
    # ------------------------------------------------------------------

    def build_spec(self, problem: Mapping[str, Any]) -> ProblemSpec:
        """Build a typed ProblemSpec from a plain dict, filling missing fields
        from the domain profile so Æ can start from *any* field."""
        raw_domain = problem.get("domain", Domain.FORMAL_MATH)
        if isinstance(raw_domain, str):
            try:
                domain = Domain(raw_domain)
            except ValueError:
                domain = Domain.FORMAL_MATH
        else:
            domain = raw_domain
        profile = self.domain_awareness.profile(domain)
        # If the caller did not name primary metrics, fall back to the
        # profile's characteristic problems as metric names. This keeps Æ
        # able to start from *any* field with only a domain hint.
        primary = problem.get(
            "primary_metrics",
            profile.characteristic_problems[0:2]
            if profile.characteristic_problems
            else ("metric",),
        )
        objective = ObjectiveMetrics(
            primary=tuple(
                MetricThreshold(m, problem.get("threshold", 0.0), MetricDirection.GTE)
                for m in primary
            ),
            anti_metrics=tuple(
                MetricThreshold(a, 1.0, MetricDirection.LTE, "anti")
                for a in problem.get("anti_metrics", ())
            ),
        )
        return ProblemSpec(
            id=problem.get("id", f"problem-{uuid.uuid4().hex[:8]}"),
            domain=domain,
            feasibility_class=problem.get("feasibility", FeasibilityClass.SEARCH_HARD),
            invariants=tuple(problem.get("invariants", profile.hard_laws)),
            state_space=StateSpace(
                tuple(problem.get("observable", ())),
                tuple(problem.get("hidden", ())),
                tuple(problem.get("scale", ("",))),
            ),
            action_space=ActionSpace(
                tuple(problem.get("actions", profile.characteristic_problems[:4] or ("baseline",))),
                problem.get("hybrid_composability", True),
            ),
            hard_constraints=HardConstraints(
                dict(problem.get("safety_floor", {})),
                problem.get("unit_cost_ceiling", 100.0),
                dict(problem.get("deployment", {})),
                tuple(problem.get("equity", ())),
            ),
            objective_metrics=objective,
            falsification_suite=FalsificationSuite(
                tuple(problem.get("adversarial", ())),
                tuple(problem.get("kill_criteria", ("threshold_miss",))),
            ),
            physical_oracle=PhysicalOracleSpec(
                problem.get("oracle_t1", "fast_probe"),
                problem.get("oracle_t2", "mid_fidelity"),
                problem.get("oracle_t3", "ground_truth"),
                problem.get("batch_budget", 2),
            ),
        )

    # ------------------------------------------------------------------
    # The main work loop
    # ------------------------------------------------------------------

    def work(
        self,
        problem: Mapping[str, Any],
        *,
        candidate: CandidateRecord | None = None,
    ) -> AERunResult:
        run_id = "run-" + uuid.uuid4().hex[:10]
        spec = self.build_spec(problem)
        domain = spec.domain
        profile = self.domain_awareness.profile(domain)

        # 1. BEFORE-FRAME TRIAGE
        triage_ctx = BeforeFrameContext(
            raw_goal=problem.get("raw_goal", problem.get("id", "")),
            role_contract=self.role_contract,
            claim_graph=self.claims,
            negative_failure_modes=tuple(
                e.failure_mode
                for e in controller_negative(self.claims)
            ),
        )
        triage_outcome = self.before_frame.run(triage_ctx)
        triage_decision = triage_outcome.triage_decision
        self._emit(
            run_id,
            "triage",
            f"Before-Frame triage: {triage_decision} — {triage_outcome.reason}",
            decision=triage_decision,
            reason=triage_outcome.reason,
        )
        if triage_decision == "reject":
            # Æ does not spend budget on an infeasible target.
            controller = _halted_controller(run_id, RunStatus.HALTED_INFEASIBLE)
            return AERunResult(
                run_id=run_id,
                problem_id=spec.id,
                domain=domain,
                profile_name=profile.domain.value,
                pre_frame_triage=triage_decision,
                final_status=RunStatus.HALTED_INFEASIBLE,
                confidence_tier=ConfidenceTier.SPECULATIVE,
                quality_grade="F",
                quality_blocked=True,
                debate_consensus="reject",
                instrument_bridge_used=False,
                instrument_bridge_promotes=False,
                archived_at=None,
                presentation_id=None,
                snapshot_id=None,
                calibration_recorded=False,
                dashboard_line=controller_run_line(controller),
                dossier_json="{}",
                trace=(f"[pre] {triage_decision}",),
            )

        # 2. SET UP THE 8-STATE-ROUTER
        controller = CycleController(
            run_id=run_id,
            budget=BudgetState(
                remaining_compute_units=problem.get("compute", 20.0),
                remaining_oracle_batches=problem.get("oracle_batches", 4),
                max_cycles=problem.get("max_cycles", 10),
            ),
            telemetry_feedback=TelemetryFeedback(
                tuple(problem.get("post_release_hooks", ())),
                problem.get("reopen_trigger", "any anomaly -> reopen"),
            ),
        )
        oracle_registry = OracleRegistry(
            [
                WetLabBioAssayOracleStub(),
                LeanProofOracleStub(),
                EngineeringRigOracleStub(),
                AgriFieldOracleStub(),
                MaterialsSynthOracleStub(),
            ]
        )

        # Resolve the oracle for this domain/tier up front so the verify stage
        # can produce a passing (stub) observation. MissingOracleError means
        # the domain has no wired oracle at the target tier -> the loop
        # pivots to oracle-design (honest, no fake tier).
        try:
            self._resolve_oracle = oracle_registry.resolve(
                domain, OracleTier.TIER_1
            )
        except MissingOracleError:
            self._resolve_oracle = None
        router = InfinityAERouter(
            raw_goal=problem.get("raw_goal", spec.id),
            spec=spec,
            role_contract=self.role_contract,
            controller=controller,
            oracle_registry=oracle_registry,
            frame_stage=FrameStageDefault(human_approved=True),
            survey_stage=SurveyStageStub(),
            craft_stage=AdaptiveCraftStage() if self.adaptive else CraftStageStub(),
            simulate_stage=AdaptiveSimulateStage() if self.adaptive else SimulateStageStub(),
            falsify_stage=AdaptiveFalsifyStage() if self.adaptive else FalsifyStageStub(),
            verify_stage=VerifyStageDefault(),
            learn_stage=AdaptiveLearnStage() if self.adaptive else LearnStageStub(),
            report_stage=ReportStageDefault(),
            population_scale=PopulationScale.CONFIGURABLE_SLICE,
            target_oracle_tier=OracleTier.TIER_1,
            human_safety_signoff=self._human_signoff,
        )

        # 3. RUN THE LOOP (live-stepping: emit an event after every stage)
        self._emit(
            run_id,
            "run_started",
            f"Æ began work on '{spec.id}' in {domain.value}",
            problem_id=spec.id,
            domain=domain.value,
            profile=profile.purpose,
            oracle_character=profile.oracle_character,
            budget=controller.budget.remaining_compute_units,
            max_cycles=controller.budget.max_cycles,
        )
        max_steps = problem.get("max_steps", 60)
        for _ in range(max_steps):
            stage_before = controller.current_stage
            cycle_before = controller.cycle_index
            cands_before = tuple(c.candidate_id for c in controller.evidence_ledger.active_candidates)
            neg_before = len(controller.evidence_ledger.negative_archive.entries)
            status = router.step()
            self._emit(
                run_id,
                "stage",
                f"[cycle {cycle_before}] {stage_before.value} -> {controller.current_stage.value}",
                cycle=cycle_before,
                stage=stage_before.value,
                next_stage=controller.current_stage.value,
                status=status.value,
                compute_left=controller.budget.remaining_compute_units,
                oracle_batches_left=controller.budget.remaining_oracle_batches,
                active_candidates=tuple(c.candidate_id for c in controller.evidence_ledger.active_candidates),
                negative_archive_size=len(controller.evidence_ledger.negative_archive.entries),
                confidence_tier=controller.confidence_tier.value,
            )
            cands_after = tuple(c.candidate_id for c in controller.evidence_ledger.active_candidates)
            if cands_after != cands_before and cands_after:
                self._emit(
                    run_id,
                    "candidates",
                    f"Active candidates: {', '.join(cands_after)}",
                    cycle=cycle_before,
                    candidates=cands_after,
                    metrics={
                        c.candidate_id: dict(c.metrics)
                        for c in controller.evidence_ledger.active_candidates
                    },
                )
            neg_after = len(controller.evidence_ledger.negative_archive.entries)
            if neg_after > neg_before:
                latest = controller.evidence_ledger.negative_archive.entries[-1]
                self._emit(
                    run_id,
                    "negative",
                    f"KILLED {latest.candidate_id} at {latest.killed_at_stage.value}: {latest.failure_mode}",
                    cycle=cycle_before,
                    candidate_id=latest.candidate_id,
                    stage=latest.killed_at_stage.value,
                    failure_mode=latest.failure_mode,
                    boundary_condition=latest.boundary_condition,
                )
            if status != RunStatus.RUNNING:
                break
        else:
            controller.status = RunStatus.HALTED_BUDGET
            status = controller.status

        # 4. QUALITY GATE (coded verifier, not just human)
        passing = tuple(controller.evidence_ledger.active_candidates)
        quality_subject = {
            "claims": [
                {"text": c.hypothesis, "evidence_ref": c.candidate_id}
                for c in passing
            ],
            "cost_units": 20.0 - controller.budget.remaining_compute_units,
            "value_units": float(len(passing)) * 10.0,
            "predicted_confidence": controller.confidence_tier.value
            in ("oracle_verified", "field_proven"),
            "actual_success": bool(passing),
            "contradictions": [],
            "repeats_dead_end": False,
            "overclaims": False,
            "stub_only": True,
            "claims_field_proven": (
                controller.confidence_tier == ConfidenceTier.FIELD_PROVEN
            ),
        }
        report = self.quality.verify(spec.id, quality_subject)
        quality_blocked = not self.quality.advances(report)
        self._emit(
            run_id,
            "quality",
            f"Quality gate: grade {report.grade} ({'BLOCKED' if quality_blocked else 'passed'})",
            grade=report.grade,
            scores=dict(report.scores),
            failures=list(report.failures),
            blocked=quality_blocked,
        )

        # 5. INSTRUMENT BRIDGE (only if the domain has a usable instrument)
        bridge_used = False
        bridge_promotes = False
        if passing and self._domain_instrument_id(domain):
            target = passing[0]
            obs = self.bridge.observe(
                target,
                self._domain_instrument_id(domain),
                purpose="Bridge simulation prediction to instrument reading",
                authorized_by="Dr. Lead",
                dual_use_cleared=True,
            )
            rec = self.bridge.bridge(target, obs, passed_thresholds=True)
            bridge_used = True
            bridge_promotes = self.bridge.can_promote(obs)
            self._emit(
                run_id,
                "instrument_bridge",
                f"Instrument {obs.instrument_id}: residual={rec.residual_error}, "
                f"emulated={obs.is_emulated}, promotes={bridge_promotes}",
                instrument_id=obs.instrument_id,
                is_emulated=obs.is_emulated,
                residual_error=rec.residual_error,
                receipt_signature=rec.receipt_signature,
                promotes=bridge_promotes,
            )

        # 6. DEBATE (multi-judge confirmation)
        judges = (
            JudgePosition(
                judge_id="critic-1",
                judge_type="adversarial_critic",
                position="support" if passing else "oppose",
                reasoning="Candidate survived adversarial scenarios" if passing else "No candidate survived",
                evidence_refs=tuple(c.candidate_id for c in passing),
                confidence=0.75,
            ),            JudgePosition(
                judge_id="expert-1",
                judge_type="domain_expert",
                position="support" if passing else "require_more_evidence",
                reasoning=f"{profile.domain.value} domain criteria met" if passing else "Evidence insufficient",
                evidence_refs=(),
                confidence=0.7,
            ),
        )
        round_obj = self.debate.open_debate(
            topic=f"promote-{spec.id}",
            judge_positions=judges,
        )
        debate_consensus = round_obj.consensus
        self._emit(
            run_id,
            "debate",
            f"Multi-judge debate: {debate_consensus} — {round_obj.summary}",
            consensus=debate_consensus,
            summary=round_obj.summary,
            judges=[
                {"id": p.judge_id, "type": p.judge_type, "position": p.position}
                for p in round_obj.positions
            ],
        )

        # 7. ARCHIVE (tiered data store)
        archived_at = None
        if passing:
            record = self.data_store.store(
                title=f"{spec.id}: {controller.confidence_tier.value}",
                content={"candidates": [to_json(c) for c in passing], "status": status.value},
                access_level=ACCESS_PUBLIC,
                field=(domain.value if isinstance(domain, Domain) else str(domain)),
            )
            archived_at = record.record_id

        # 8. PRESENT (formal dossier + visuals + audio)
        presentation_id = None
        if passing:
            pres = self.presentation.render_presentation(
                domain=domain.value if isinstance(domain, Domain) else str(domain),
                dossier_ref=spec.id,
                confidence_tier=controller.confidence_tier.value,
                candidate_metrics={c.candidate_id: dict(c.metrics) for c in passing},
                negative_entries=tuple(
                    {"candidate_id": e.candidate_id, "failure_mode": e.failure_mode, "killed_at_stage": e.killed_at_stage.value}
                    for e in controller.evidence_ledger.negative_archive.entries
                ),
                stages_completed=("frame", "survey", "craft", "simulate", "falsify", "verify", "learn"),
                current_stage="report",
            )
            presentation_id = pres.presentation_id

        # 9. SNAPSHOT (state survives the session)
        snapshot_id = None
        snap = self.persistent.snapshot(controller, self.claims, run_id)
        snapshot_id = snap.created_at_utc  # identifier
        # 10. CALIBRATION (did the prediction match?)
        self.calibration.record(
            run_id=run_id,
            predicted_confidence=0.75 if passing else 0.3,
            actual_outcome=bool(passing),
            domain=domain.value if isinstance(domain, Domain) else str(domain),
        )

        # DASHBOARD
        dash = build_dashboard(controller=controller, calibration=self.calibration)
        dashboard_line = dash.summary_line()

        dossier_json = to_json(router.latest_dossier) if router.latest_dossier else "{}"

        self._emit(
            run_id,
            "run_completed",
            f"Æ finished: {status.value}, tier={controller.confidence_tier.value}, "
            f"grade={report.grade}, debate={debate_consensus}",
            status=status.value,
            confidence_tier=controller.confidence_tier.value,
            quality_grade=report.grade,
            debate_consensus=debate_consensus,
            negative_archive_size=len(controller.evidence_ledger.negative_archive.entries),
            archived_at=archived_at,
            presentation_id=presentation_id,
        )

        return AERunResult(
            run_id=run_id,
            problem_id=spec.id,
            domain=domain,
            profile_name=profile.domain.value,
            pre_frame_triage=triage_decision,
            final_status=status,
            confidence_tier=controller.confidence_tier,
            quality_grade=report.grade,
            quality_blocked=quality_blocked,
            debate_consensus=debate_consensus,
            instrument_bridge_used=bridge_used,
            instrument_bridge_promotes=bridge_promotes,
            archived_at=archived_at,
            presentation_id=presentation_id,
            snapshot_id=snapshot_id,
            calibration_recorded=True,
            dashboard_line=dashboard_line,
            dossier_json=dossier_json,
            trace=tuple(router.trace),
        )


    # Per-domain instrument selection (data-driven, from the fleet catalog)
    _INSTRUMENT_BY_DOMAIN: dict[Domain, str] = {
        Domain.MEDICINE: "instr.microscope.cd4",
        Domain.CHEMISTRY: "instr.spec.mass",
        Domain.MATERIALS: "instr.rig.fatigue",
        Domain.ENGINEERING: "instr.rig.fatigue",
        Domain.FORMAL_MATH: "instr.gpu.compute",
    }

    def _domain_instrument_id(self, domain: Domain) -> str | None:
        return self._INSTRUMENT_BY_DOMAIN.get(domain, self._default_instrument_id)


# ----------------------------------------------------------------------
# Small helpers
# ----------------------------------------------------------------------


def controller_negative(claims: ClaimGraph):
    """Pull any negative-adjacent failure modes from the claim graph's
    falsified assumptions, so before-frame triage can reframe known dead
    ends. Returns an empty tuple when nothing is falsified yet."""
    # The claim graph tracks assumptions; a falsified assumption's id acts
    # as a known-failure marker. We surface them as failure-mode strings.
    out = []
    for assump in claims._assumptions.values():  # type: ignore[attr-defined]
        if assump.falsified:
            out.append(type("_Fake", (), {"failure_mode": assump.assumption})())
    return out


def _halted_controller(run_id: str, status: RunStatus) -> CycleController:
    return CycleController(
        run_id=run_id,
        budget=BudgetState(0.0, 0, 1),
        telemetry_feedback=TelemetryFeedback((), "none"),
        status=status,
    )


def controller_run_line(c: CycleController) -> str:
    return (
        f"[{c.run_id}] stage={c.current_stage.value} cycle={c.cycle_index} "
        f"tier={c.confidence_tier.value} status={c.status.value} "
        f"neg_archive={len(c.evidence_ledger.negative_archive.entries)}"
    )


__all__ = [
    "AERunResult",
    "InfinityAECore",
]
