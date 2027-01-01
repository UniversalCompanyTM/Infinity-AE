#!/usr/bin/env python3
"""Monitor Infinity Æ on three problems.

Æ runs the full 8-stage loop on each problem. No help, no hints, no
answer interpretation. Reports faithfully what Æ produces.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from infinity_ae.core import InfinityAECore


def monitor(name: str, problem: dict) -> None:
    ae = InfinityAECore()
    result = ae.work(problem)

    print("=" * 78)
    print(f"MONITOR REPORT — {name}")
    print(f"problem_id : {result.problem_id}")
    print(f"domain     : {result.domain}")
    print(f"triage     : {result.pre_frame_triage}")
    print(f"status     : {result.final_status.value}")
    print(f"tier       : {result.confidence_tier.value}")
    print(f"grade      : {result.quality_grade} (blocked={result.quality_blocked})")
    print(f"debate     : {result.debate_consensus}")
    print(f"bridge     : used={result.instrument_bridge_used} promotes={result.instrument_bridge_promotes}")
    print(f"archive    : {result.archived_at}")
    print(f"presentation: {result.presentation_id}")
    print(f"calibration: recorded={result.calibration_recorded}")
    print(f"trace      : {len(result.trace)} stage steps")
    print()
    print("STAGE TRACE:")
    for step in result.trace:
        print(f"  {step}")
    print()
    print("DOSSIER (abridged):")
    try:
        dossier = json.loads(result.dossier_json)
        print(f"  verdict_tag: {dossier.get('verdict_tag')}")
        print(f"  stub_dry_run: {dossier.get('stub_dry_run')}")
        print(f"  confidence_tier: {dossier.get('confidence_tier')}")
        print(f"  dual_use_flagged: {dossier.get('dual_use_audit', {}).get('flagged')}")
        print(f"  negative_data_count: {len(dossier.get('negative_data_summary', []))}")
        print(f"  hooks: {dossier.get('monitoring_and_kill_switch', {}).get('post_release_hooks')}")
    except Exception:
        print("  (no dossier)")
    print()
    print("REPRODUCIBLE BLUEPRINT:")
    try:
        bp = dossier.get("reproducible_blueprint", {})
        candidates = bp.get("candidates", [])
        for c in candidates:
            print(f"  - {c.get('candidate_id')} ({c.get('family')})")
            print(f"      parameters: {c.get('parameters')}")
            print(f"      metrics: {c.get('metrics')}")
            print(f"      anti_metrics: {c.get('anti_metrics')}")
    except Exception:
        print("  (none)")
    print()
    print("FAILURE BOUNDARY MAP:")
    try:
        fbm = dossier.get("failure_boundary_map", {})
        for cid, env in fbm.items():
            print(f"  {cid}: {env}")
    except Exception:
        print("  (none)")
    print()
    print("NEGATIVE DATA:")
    try:
        for nd in dossier.get("negative_data_summary", []):
            print(f"  {nd.get('candidate_id')} killed at {nd.get('killed_at_stage')}:")
            print(f"    failure_mode: {nd.get('failure_mode')}")
            print(f"    boundary: {nd.get('boundary_condition')}")
            print(f"    cycle: {nd.get('cycle_index')}")
    except Exception:
        print("  (none)")
    print()
    print("END OF MONITOR REPORT")
    print("=" * 78)


def main() -> None:
    print("INFINITY Æ MONITOR — three problems")
    print("Role: MONITOR ONLY. No help, no hints, no answer interpretation.\n")

    # Problem 1: HIV / AIDS treatment (medicine domain)
    hiv_problem = {
        "id": "hiv_aids_treatment_advanced",
        "domain": "medicine",
        "raw_goal": ("Develop an advanced treatment or cure for HIV/AIDS: "
                     "a scalable in vivo regimen that reduces latent HIV-1 "
                     "reservoirs, prevents viral rebound, and is deployable "
                     "globally at sustainable cost."),
        "primary_metrics": ("intact_provirus_reduction_log10", "off_target_edit_rate", "unit_cost_usd"),
        "threshold": 3.0,
        "anti_metrics": ("off_target_edit_rate", "unit_cost_usd"),
        "invariants": (
            "preserve_essential_host_gene_integrity",
            "no_bone_marrow_ablation_required",
            "mass_and_pharmacokinetic_conservation",
            "multi_clade_coverage",
            "non_tertiary_clinic_deployable",
        ),
        "objective_metrics_primary": {
            "intact_provirus_reduction_log10": {"threshold": 3.0, "direction": "gte"},
            "off_target_edit_rate": {"threshold": 0.001, "direction": "lte"},
        },
        "objective_metrics_anti": {
            "unit_cost_usd": {"threshold": 50.0, "direction": "lte"},
        },
        "falsification_scenarios": (
            "viral_escape_mutation",
            "off_target_host_silencing",
            "ambient_cold_chain_break",
        ),
        "kill_criteria": (
            "off_target_edit_rate_exceeds_safety_floor",
            "viral_rebound_under_mutation_sweep",
        ),
        "oracle_tier_1": "automated_primary_cd4_latent_cell_assay",
        "oracle_tier_2": "lymphoid_and_brain_organoid_panel",
        "oracle_tier_3": "regulated_multi_clade_clinical_trial",
        "batch_budget": 4,
        "compute": 30.0,
        "max_cycles": 8,
    }

    # Problem 2: Moving Sofa
    sofa_problem = {
        "id": "moving_sofa_moser_1966",
        "domain": "formal_math",
        "raw_goal": ("Design a 2D shape of area strictly greater than 2.2195 "
                     "that can rigidly slide and rotate around a 90-degree "
                     "corner inside an L-shaped hallway of unit width, or prove "
                     "2.2195 is the absolute maximum possible area."),
        "primary_metrics": ("area", "clearance_margin"),
        "threshold": 2.2195,
        "invariants": (
            "rigid_shape_no_deformation",
            "unit_width_corridor",
            "ninety_degree_right_angle",
        ),
        "anti_metrics": ("self_intersection", "wall_penetration"),
        "compute": 30.0,
        "max_cycles": 8,
    }

    # Problem 3: Kryptos K4
    kryptos_problem = {
        "id": "kryptos_k4_1990",
        "domain": "formal_math",
        "raw_goal": ("Decrypt the 97-character Kryptos K4 ciphertext into "
                     "plain English."),
        "ciphertext": ("OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR"),
        "primary_metrics": ("plaintext_coherence", "known_plaintext_match"),
        "threshold": 0.90,
        "invariants": (
            "exactly_97_characters_input",
            "plain_english_output",
            "reproducible_decryption_key",
        ),
        "anti_metrics": ("gibberish_ratio", "key_length"),
        "compute": 30.0,
        "max_cycles": 8,
    }

    monitor("HIV/AIDS Advanced Treatment (medicine)", hiv_problem)
    monitor("Moving Sofa (Moser, 1966)", sofa_problem)
    monitor("Kryptos K4 Cipher (CIA, 1990)", kryptos_problem)


if __name__ == "__main__":
    main()
