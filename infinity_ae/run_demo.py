"""End-to-end 2-cycle demo: HIV-1 latent-reservoir target (configurable_1e5_plus).

The demo is intentionally in-silico: Cycle 1 drafts a signed problem spec,
crafts candidates, runs the surrogate funnel, falsifies and routes to
Verify. Because no real external oracle is wired, the router pivots to
`on_missing_oracle -> pivot_to_oracle_design` (invariant #3). Cycle 2 feeds
a *stub* oracle receipt to show that the stub boundary is respected: the
receipt is recorded, but the tier is *not* promoted past `stress_tested`
or `speculative` - only a real admissible tier-3 outcome or a
kernel-checked formal proof may do that.

Run: `python -m infinity_ae.run_demo`
"""

from __future__ import annotations

from .oracles import (
    AgriFieldOracleStub,
    EngineeringRigOracleStub,
    LeanProofOracleStub,
    MaterialsSynthOracleStub,
    OracleRegistry,
    WetLabBioAssayOracleStub,
)
from .router import InfinityAERouter
from .schemas import (
    ActionSpace,
    BudgetState,
    CycleController,
    Domain,
    FalsificationSuite,
    FeasibilityClass,
    HardConstraints,
    MetricDirection,
    MetricThreshold,
    ObjectiveMetrics,
    OperatingTier,
    PhysicalOracleSpec,
    PopulationScale,
    ProblemSpec,
    RoleContract,
    StateSpace,
    TelemetryFeedback,
    to_json,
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


def main() -> None:
    spec = ProblemSpec(
        id="hiv1_latent_reservoir_eradication_v1",
        domain=Domain.MEDICINE,
        feasibility_class=FeasibilityClass.SEARCH_HARD,
        invariants=(
            "preserve_essential_host_gene_integrity",
            "no_bone_marrow_ablation_required",
            "mass_and_pharmacokinetic_conservation",
        ),
        state_space=StateSpace(
            observable_variables=("plasma_viral_load", "cd4_count", "circulating_lnp_pk"),
            hidden_variables=("latent_proviral_integration_site", "sanctuary_tissue_penetration"),
            scale_hierarchy=("molecular", "cellular", "tissue_sanctuary", "host", "population"),
        ),
        action_space=ActionSpace(
            interventions=("lnp_ligand_design", "multiplex_guide_rnas", "epigenetic_lock_payload"),
            hybrid_composability=True,
        ),
        hard_constraints=HardConstraints(
            safety_floor={"max_off_target_edit_rate": 0.001},
            unit_cost_ceiling=50.0,
            deployment_environment={"storage_temp_c": "2-25", "cold_chain_free": True},
            equity_and_access=("multi_clade_coverage", "non_tertiary_clinic_deployable"),
        ),
        objective_metrics=ObjectiveMetrics(
            primary=(
                MetricThreshold(
                    "intact_provirus_reduction_log10",
                    3.0,
                    MetricDirection.GTE,
                    "Log10 drop in replication-competent provirus",
                ),
                MetricThreshold(
                    "off_target_edit_rate",
                    0.001,
                    MetricDirection.LTE,
                    "Ceiling on host off-target edits",
                ),
            ),
            anti_metrics=(
                MetricThreshold(
                    "unit_cost_usd",
                    50.0,
                    MetricDirection.LTE,
                    "Prevent unscalable bespoke therapies",
                ),
            ),
        ),
        falsification_suite=FalsificationSuite(
            adversarial_scenarios=(
                "viral_escape_mutation",
                "off_target_host_silencing",
                "ambient_cold_chain_break",
            ),
            stop_loss_kill_criteria=(
                "off_target_edit_rate_exceeds_safety_floor",
                "viral_rebound_under_mutation_sweep",
            ),
        ),
        physical_oracle=PhysicalOracleSpec(
            tier_1_fast_cheap="automated_primary_cd4_latent_cell_assay",
            tier_2_mid_fidelity="lymphoid_and_brain_organoid_panel",
            tier_3_ground_truth="regulated_multi_clade_clinical_trial",
            batch_budget=4,
        ),
    )

    role = RoleContract(operating_tier=OperatingTier.SANDBOXED_CODE_AND_SIM)
    controller = CycleController(
        run_id="run-hiv1-demo-001",
        budget=BudgetState(
            remaining_compute_units=100.0,
            remaining_oracle_batches=5,
            max_cycles=10,
        ),
        telemetry_feedback=TelemetryFeedback(
            post_release_hooks=("viral_rebound_drift_monitor", "clade_escape_surveillance"),
            reopen_trigger="rebound_rate > 0.01 or novel_escape_variant_detected",
        ),
    )

    registry = OracleRegistry(
        [
            WetLabBioAssayOracleStub(),
            LeanProofOracleStub(),
            EngineeringRigOracleStub(),
            AgriFieldOracleStub(),
            MaterialsSynthOracleStub(),
        ]
    )

    router = InfinityAERouter(
        raw_goal="Eradicate latent HIV-1 reservoirs via scalable in vivo regimen",
        spec=spec,
        role_contract=role,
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
        population_scale=PopulationScale.CONFIGURABLE_SLICE,
        human_safety_signoff=False,
    )

    final_status = router.run()
    print("TRACE:", " -> ".join(router.trace))
    print("FINAL STATUS:", final_status.value)
    print("WORLD MODEL:", controller.evidence_ledger.world_model_version)
    print("CONFIDENCE CAP:", controller.confidence_tier.value)
    print(
        "NEGATIVE ARCHIVE INTEGRITY:",
        controller.evidence_ledger.negative_archive.verify_integrity(),
    )
    print(
        "REMAINING BUDGET:",
        f"compute={controller.budget.remaining_compute_units}, "
        f"oracle_batches={controller.budget.remaining_oracle_batches}",
    )
    if router.latest_dossier is not None:
        print("\nREPORT DOSSIER:")
        print(to_json(router.latest_dossier))


if __name__ == "__main__":
    main()
