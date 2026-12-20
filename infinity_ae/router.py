"""infinity_ae.router - deterministic 8-stage state machine + safety gates.

The router is the only component that promotes `confidence_tier` (and only
with external-oracle evidence) and the only one that routes between
stages. It enforces the Role Contract's stop rules and the three
invariants:

* immutable separation of powers - narrow stage contexts;
* append-only negative archive - every killed/refuted candidate is logged;
* honest stub oracle boundary - stub receipts (`stub::`) can never reach
  `oracle_verified` or `field_proven`.

State machine (mirrors the JS engine's routing table):

    frame -> survey -> craft -> simulate -> falsify -> verify -> learn -> report
       ^                                                                       |
       +--- Learn routes back to Survey/Craft/Frame on falsified/mismatched
            verification; `on_missing_oracle` pivots to probe design; the
            dual-use flag freezes release for a human safety board.
"""

from __future__ import annotations

from dataclasses import replace
from typing import Any

from .oracles import MissingOracleError, OracleRegistry
from .schemas import (
    CONFIDENCE_RANK,
    ConfidenceTier,
    CycleController,
    NegativeArchiveEntry,
    OracleTier,
    PopulationScale,
    ProblemSpec,
    RoleContract,
    RunStatus,
    Stage,
)
from .stages import (
    CraftContext,
    CraftStage,
    FalsifyContext,
    FalsifyStage,
    FrameContext,
    FrameStage,
    LearnContext,
    LearnStage,
    ReportContext,
    ReportDossier,
    ReportStage,
    SimulateContext,
    SimulateStage,
    SurveyContext,
    SurveyStage,
    VerifyContext,
    VerifyStage,
)

_SCALE_COMPUTE_COST: dict[PopulationScale, float] = {
    PopulationScale.CONFIGURABLE_SLICE: 1.0,
    PopulationScale.SAMPLED_TRACTABLE: 10.0,
    PopulationScale.FULL_CLOUD: 50.0,
}


class AuthorityViolationError(RuntimeError):
    """Raised when a stage attempts to exceed its role_contract permissions."""


class InfinityAERouter:
    """Deterministic state-machine orchestrator enforcing the 8-stage Infinity AE loop."""

    def __init__(
        self,
        *,
        raw_goal: str,
        spec: ProblemSpec,
        role_contract: RoleContract,
        controller: CycleController,
        oracle_registry: OracleRegistry,
        frame_stage: FrameStage,
        survey_stage: SurveyStage,
        craft_stage: CraftStage,
        simulate_stage: SimulateStage,
        falsify_stage: FalsifyStage,
        verify_stage: VerifyStage,
        learn_stage: LearnStage,
        report_stage: ReportStage,
        population_scale: PopulationScale = PopulationScale.CONFIGURABLE_SLICE,
        target_oracle_tier: OracleTier = OracleTier.TIER_1,
        protocol_version: str = "proto-1.0.0",
        min_info_gain_threshold: float = 0.02,
        human_safety_signoff: bool = False,
    ) -> None:
        self.raw_goal = raw_goal
        self.spec = spec
        self.role_contract = role_contract
        self.controller = controller
        self.oracle_registry = oracle_registry

        self.frame_stage = frame_stage
        self.survey_stage = survey_stage
        self.craft_stage = craft_stage
        self.simulate_stage = simulate_stage
        self.falsify_stage = falsify_stage
        self.verify_stage = verify_stage
        self.learn_stage = learn_stage
        self.report_stage = report_stage

        self.population_scale = population_scale
        self.target_oracle_tier = target_oracle_tier
        self.protocol_version = protocol_version
        self.min_info_gain_threshold = min_info_gain_threshold
        self.human_safety_signoff = human_safety_signoff

        self.latest_dossier: ReportDossier | None = None
        self.trace: list[str] = []
        self.override_log: list[dict[str, Any]] = []

        self._bottleneck_map: tuple[str, ...] = ()
        self._isomorphisms: tuple[str, ...] = ()
        self._safe_envelopes: dict[str, Any] = {}
        self._negative_entries_this_cycle: list[NegativeArchiveEntry] = []
        self._cycle_oracle_runs: list[Any] = []
        self._pending_retry_stage: Stage = Stage.CRAFT
        self._pending_oracle_eval: bool = False
        self._pending_has_pass: bool = False
        self._used_stub_oracle: bool = False
        self._prior_uncertainty: float = 1.0
        self._current_uncertainty: float = 1.0

    def _log_negative(
        self,
        *,
        candidate_id: str,
        stage: Stage,
        failure_mode: str,
        boundary_condition: str,
    ) -> None:
        entry = self.controller.evidence_ledger.negative_archive.append(
            candidate_id=candidate_id,
            killed_at_stage=stage,
            failure_mode=failure_mode,
            boundary_condition=boundary_condition,
            cycle_index=self.controller.cycle_index,
        )
        self._negative_entries_this_cycle.append(entry)

    def apply_human_override(self, field_name: str, value: Any) -> None:
        if field_name == "kill_switch":
            self.controller.human_kill_switch_tripped = bool(value)
            if self.controller.human_kill_switch_tripped:
                self.controller.status = RunStatus.HALTED_KILL_SWITCH
            self.override_log.append({"field": field_name, "value": value})
            return

        overrides = self.role_contract.human_overrides
        if field_name in overrides.immutable_red_lines:
            raise PermissionError(f"Immutable red line cannot be overridden: {field_name}")
        if field_name not in overrides.editable_fields_mid_run:
            raise PermissionError(f"Field not permitted for mid-run override: {field_name}")

        if field_name == "budget_caps" and isinstance(value, dict):
            if "remaining_compute_units" in value:
                self.controller.budget.remaining_compute_units = float(
                    value["remaining_compute_units"]
                )
            if "remaining_oracle_batches" in value:
                self.controller.budget.remaining_oracle_batches = int(
                    value["remaining_oracle_batches"]
                )
            if "max_cycles" in value:
                self.controller.budget.max_cycles = int(value["max_cycles"])

        self.override_log.append({"field": field_name, "value": value})

    def step(self) -> RunStatus:
        ctrl = self.controller
        if ctrl.human_kill_switch_tripped:
            ctrl.status = RunStatus.HALTED_KILL_SWITCH
            return ctrl.status
        if ctrl.status != RunStatus.RUNNING:
            return ctrl.status

        stage = ctrl.current_stage
        self.trace.append(f"[cycle {ctrl.cycle_index}] {stage.value}")

        if stage == Stage.FRAME:
            self._run_frame()
        elif stage == Stage.SURVEY:
            self._run_survey()
        elif stage == Stage.CRAFT:
            self._run_craft()
        elif stage == Stage.SIMULATE:
            self._run_simulate()
        elif stage == Stage.FALSIFY:
            self._run_falsify()
        elif stage == Stage.VERIFY:
            self._run_verify()
        elif stage == Stage.LEARN:
            self._run_learn()
        elif stage == Stage.REPORT:
            self._run_report()

        return ctrl.status

    def run(self, max_steps: int = 200) -> RunStatus:
        for _ in range(max_steps):
            status = self.step()
            if status != RunStatus.RUNNING:
                return status
        self.controller.status = RunStatus.HALTED_BUDGET
        return self.controller.status

    def _run_frame(self) -> None:
        outcome = self.frame_stage.run(
            FrameContext(
                raw_goal=self.raw_goal,
                spec=self.spec,
                role_contract=self.role_contract,
            )
        )
        if not outcome.feasible:
            self.controller.status = RunStatus.HALTED_INFEASIBLE
            return
        if not outcome.human_approved:
            self.controller.status = RunStatus.AWAITING_HUMAN_SIGNOFF
            return
        self.controller.current_stage = Stage.SURVEY

    def _run_survey(self) -> None:
        outcome = self.survey_stage.run(
            SurveyContext(
                spec=self.spec,
                world_model_version=self.controller.evidence_ledger.world_model_version,
                prior_negative_entries=self.controller.evidence_ledger.negative_archive.entries,
                population_scale=self.population_scale,
            )
        )
        self._bottleneck_map = outcome.bottleneck_map
        self._isomorphisms = outcome.cross_domain_isomorphisms
        self.controller.current_stage = Stage.CRAFT

    def _run_craft(self) -> None:
        archive = self.controller.evidence_ledger.negative_archive
        candidates = self.craft_stage.run(
            CraftContext(
                spec=self.spec,
                bottleneck_map=self._bottleneck_map,
                cross_domain_isomorphisms=self._isomorphisms,
                negative_archive=archive.entries,
                cycle_index=self.controller.cycle_index,
                population_scale=self.population_scale,
            )
        )
        for cand in candidates:
            if cand.confidence != ConfidenceTier.SPECULATIVE:
                raise AuthorityViolationError(
                    f"Craft emitted candidate '{cand.candidate_id}' with forbidden "
                    f"confidence '{cand.confidence.value}'."
                )
            if cand.candidate_id in archive.killed_candidate_ids:
                raise AuthorityViolationError(
                    f"Craft attempted to re-submit killed candidate '{cand.candidate_id}'."
                )
        self.controller.evidence_ledger.active_candidates = list(candidates)
        self.controller.current_stage = Stage.SIMULATE

    def _run_simulate(self) -> None:
        cost = _SCALE_COMPUTE_COST[self.population_scale]
        if self.controller.budget.remaining_compute_units < cost:
            self.controller.status = RunStatus.HALTED_BUDGET
            return
        self.controller.budget.remaining_compute_units -= cost

        outcome = self.simulate_stage.run(
            SimulateContext(
                spec=self.spec,
                candidates=tuple(self.controller.evidence_ledger.active_candidates),
                population_scale=self.population_scale,
            )
        )
        for cand in outcome.survivors:
            if CONFIDENCE_RANK[cand.confidence] > CONFIDENCE_RANK[ConfidenceTier.SIMULATED]:
                raise AuthorityViolationError(
                    f"Simulate cannot promote '{cand.candidate_id}' past simulated."
                )
        for cand, mode, boundary in outcome.failed:
            self._log_negative(
                candidate_id=cand.candidate_id,
                stage=Stage.SIMULATE,
                failure_mode=mode,
                boundary_condition=boundary,
            )

        self.controller.evidence_ledger.active_candidates = list(outcome.survivors)
        if not outcome.survivors:
            self._pending_retry_stage = Stage.CRAFT
            self._pending_oracle_eval = False
            self._pending_has_pass = False
            self.controller.current_stage = Stage.LEARN
            return
        self.controller.current_stage = Stage.FALSIFY

    def _run_falsify(self) -> None:
        outcome = self.falsify_stage.run(
            FalsifyContext(
                spec=self.spec,
                candidates=tuple(self.controller.evidence_ledger.active_candidates),
                falsification_suite=self.spec.falsification_suite,
            )
        )
        for cand, mode, boundary in outcome.minor_edge_breaks:
            self._log_negative(
                candidate_id=cand.candidate_id,
                stage=Stage.FALSIFY,
                failure_mode=mode,
                boundary_condition=boundary,
            )
        for cand, mode, boundary in outcome.core_flaw_breaks:
            self._log_negative(
                candidate_id=cand.candidate_id,
                stage=Stage.FALSIFY,
                failure_mode=mode,
                boundary_condition=boundary,
            )

        promoted = [
            replace(
                cand,
                confidence=ConfidenceTier.STRESS_TESTED,
                falsification_envelope=outcome.safe_operating_envelopes.get(
                    cand.candidate_id, {}
                ),
            )
            for cand in outcome.survivors
        ]
        self._safe_envelopes.update(outcome.safe_operating_envelopes)
        self.controller.evidence_ledger.active_candidates = promoted

        if not promoted:
            self._pending_retry_stage = (
                Stage.SURVEY if outcome.core_flaw_breaks else Stage.CRAFT
            )
            self._pending_oracle_eval = False
            self._pending_has_pass = False
            self.controller.current_stage = Stage.LEARN
            return

        self._prior_uncertainty = sum(c.uncertainty_score for c in promoted) / len(promoted)
        self.controller.current_stage = Stage.VERIFY

    def _run_verify(self) -> None:
        if self.controller.budget.remaining_oracle_batches < 1:
            self.controller.status = RunStatus.HALTED_BUDGET
            return

        try:
            adapter = self.oracle_registry.resolve(self.spec.domain, self.target_oracle_tier)
        except MissingOracleError:
            self.controller.status = RunStatus.PIVOT_ORACLE_DESIGN
            return

        self.controller.budget.remaining_oracle_batches -= 1
        batch = tuple(
            self.controller.evidence_ledger.active_candidates[
                : self.spec.physical_oracle.batch_budget
            ]
        )
        records = self.verify_stage.run(
            VerifyContext(
                spec=self.spec,
                candidates=batch,
                oracle=adapter,
                tier=self.target_oracle_tier,
                protocol_version=self.protocol_version,
            )
        )
        expected_prefix = "stub::" if adapter.is_stub else "oracle::"
        passing_ids: set[str] = set()
        self._cycle_oracle_runs = []

        for rec in records:
            if not rec.receipt_signature.startswith(expected_prefix):
                raise AuthorityViolationError(
                    f"Receipt signature prefix mismatch for oracle '{rec.oracle_id}'."
                )
            self.controller.evidence_ledger.oracle_runs.append(rec)
            self._cycle_oracle_runs.append(rec)
            if rec.passed_thresholds and rec.replicated:
                passing_ids.add(rec.candidate_id)
            else:
                self._log_negative(
                    candidate_id=rec.candidate_id,
                    stage=Stage.VERIFY,
                    failure_mode="oracle_threshold_or_replication_fail",
                    boundary_condition=f"residual_error={rec.residual_error}",
                )

        if adapter.is_stub:
            self._used_stub_oracle = True

        passing_candidates = [
            replace(
                cand,
                confidence=(
                    ConfidenceTier.STRESS_TESTED
                    if adapter.is_stub
                    else ConfidenceTier.ORACLE_VERIFIED
                ),
            )
            for cand in batch
            if cand.candidate_id in passing_ids
        ]
        self.controller.evidence_ledger.active_candidates = passing_candidates
        self._current_uncertainty = (
            sum(r.residual_error for r in records) / len(records)
            if records
            else self._prior_uncertainty
        )
        self._pending_oracle_eval = True
        self._pending_has_pass = bool(passing_candidates)
        self._pending_retry_stage = Stage.CRAFT if not passing_candidates else Stage.REPORT
        self.controller.current_stage = Stage.LEARN

    def _run_learn(self) -> None:
        outcome = self.learn_stage.run(
            LearnContext(
                world_model_version=self.controller.evidence_ledger.world_model_version,
                cycle_index=self.controller.cycle_index,
                had_oracle_eval=self._pending_oracle_eval,
                has_passing_candidate=self._pending_has_pass,
                default_retry_stage=self._pending_retry_stage,
                oracle_runs=tuple(self._cycle_oracle_runs),
                negative_entries_this_cycle=tuple(self._negative_entries_this_cycle),
                prior_mean_uncertainty=self._prior_uncertainty,
                current_mean_uncertainty=self._current_uncertainty,
            )
        )
        self.controller.evidence_ledger.world_model_version = outcome.new_world_model_version

        if self._pending_has_pass:
            best = max(
                (c.confidence for c in self.controller.evidence_ledger.active_candidates),
                key=lambda tier: CONFIDENCE_RANK[tier],
            )
            if self._used_stub_oracle and CONFIDENCE_RANK[best] > CONFIDENCE_RANK[
                ConfidenceTier.STRESS_TESTED
            ]:
                best = ConfidenceTier.STRESS_TESTED
            self.controller.confidence_tier = best
            self.controller.current_stage = Stage.REPORT
            return

        if self._pending_oracle_eval and outcome.info_gain < self.min_info_gain_threshold:
            self.controller.status = RunStatus.HALTED_STAGNATION
            return

        if self.controller.cycle_index >= self.controller.budget.max_cycles:
            self.controller.status = RunStatus.HALTED_BUDGET
            return

        self.controller.cycle_index += 1
        self._negative_entries_this_cycle = []
        self._cycle_oracle_runs = []
        self.controller.current_stage = outcome.next_stage

    def _run_report(self) -> None:
        dossier = self.report_stage.run(
            ReportContext(
                spec=self.spec,
                role_contract=self.role_contract,
                highest_confidence=self.controller.confidence_tier,
                used_stub_oracle=self._used_stub_oracle,
                passing_candidates=tuple(self.controller.evidence_ledger.active_candidates),
                failure_boundary_map=self._safe_envelopes,
                negative_archive=self.controller.evidence_ledger.negative_archive.entries,
                telemetry_hooks=self.controller.telemetry_feedback.post_release_hooks,
                reopen_trigger=self.controller.telemetry_feedback.reopen_trigger,
            )
        )
        self.latest_dossier = dossier
        if dossier.dual_use_audit.flagged:
            self.controller.status = RunStatus.FROZEN_DUAL_USE
            return
        if not self.human_safety_signoff:
            self.controller.status = RunStatus.AWAITING_HUMAN_SIGNOFF
            return
        self.controller.status = RunStatus.COMPLETED


__all__ = [
    "AuthorityViolationError",
    "InfinityAERouter",
]
