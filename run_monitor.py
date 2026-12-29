"""Monitor Infinity Æ working on two unsolved problems.

This script runs InfinityAECore.work() on:
  1. The Moving Sofa problem (Moser, 1966): largest area shape that can
     turn a 90-degree corner in a corridor of width 1. Best known area:
     Hammersley/Gerver ~2.2195. Target: beat it OR prove it's the max.
  2. The Kryptos K4 cipher (CIA, 1990): 97 chars of unsolved ciphertext.

The script is a MONITOR only. It:
* Does NOT suggest solution approaches.
* Does NOT tune parameters to force an answer.
* Does NOT interpret Æ's output as a solution.
* Reports faithfully what Æ does: stages, trace, negative archive
  (failed attempts), quality grade, debate verdict, confidence tier.

Everything Æ produces is in-silico. No cure/claim of solving is made.
"""

from __future__ import annotations

import json
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from infinity_ae.core import InfinityAECore


def monitor(problem: dict) -> None:
    """Run Æ on one problem and print a faithful monitor report."""
    ae = InfinityAECore()
    result = ae.work(problem)

    print("=" * 78)
    print(f"MONITOR REPORT — {result.problem_id}")
    print("=" * 78)
    print(f"domain            : {result.domain}")
    print(f"pre-frame triage  : {result.pre_frame_triage}")
    print(f"final status      : {result.final_status.value}")
    print(f"confidence tier   : {result.confidence_tier.value}")
    print(f"quality grade     : {result.quality_grade} "
          f"(blocked={result.quality_blocked})")
    print(f"debate consensus  : {result.debate_consensus}")
    print(f"instrument bridge : used={result.instrument_bridge_used} "
          f"promotes={result.instrument_bridge_promotes}")
    print(f"archived at       : {result.archived_at}")
    print(f"presentation id   : {result.presentation_id}")
    print(f"calibration       : recorded={result.calibration_recorded}")
    print(f"trace stages      : {len(result.trace)}")
    print()
    print("STAGE TRACE:")
    for step in result.trace:
        print("  ", step)
    print()
    print("DOSSIER (abridged):")
    try:
        dossier = json.loads(result.dossier_json)
        print("  verdict_tag:", dossier.get("verdict_tag"))
        print("  stub_dry_run:", dossier.get("stub_dry_run"))
        print("  dual_use_flagged:",
              dossier.get("dual_use_audit", {}).get("flagged"))
        print("  confidence:", dossier.get("confidence_tier"))
        print("  negative_data_count:",
              len(dossier.get("negative_data_summary", [])))
        print("  monitoring/hooks:",
              dossier.get("monitoring_and_kill_switch", {}).get(
                  "post_release_hooks"))
    except Exception:
        print("  (no dossier)")
    print()
    print("END OF MONITOR REPORT")
    print("=" * 78)


def main() -> None:
    # Problem 1: Moving Sofa (geometry / optimization).
    sofa_problem = {
        "id": "moving_sofa_moser_1966",
        "domain": "formal_math",
        "raw_goal": ("Design a 2D shape of area strictly greater than "
                     "2.2195 that can rigidly slide and rotate around a "
                     "90-degree corner inside an L-shaped hallway of "
                     "unit width, or prove 2.2195 is the absolute maximum."),
        "primary_metrics": ("area", "clearance_margin"),
        "threshold": 2.2195,
        "invariants": (
            "rigid_shape_no_deformation",
            "unit_width_corridor",
            "ninety_degree_right_angle",
        ),
        "anti_metrics": ("self_intersection", "wall_penetration"),
        "oracle_batches": 2,
        "compute": 30.0,
        "max_cycles": 8,
    }

    # Problem 2: Kryptos K4 cipher (cryptanalysis).
    kryptos_problem = {
        "id": "kryptos_k4_1990",
        "domain": "formal_math",
        "raw_goal": ("Decrypt the 97-character Kryptos K4 ciphertext "
                     "OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR "
                     "into plain English."),
        "ciphertext": ("OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR"),
        "primary_metrics": ("plaintext_coherence", "known_plaintext_match"),
        "threshold": 0.90,
        "invariants": (
            "exactly_97_characters_input",
            "plain_english_output",
            "reproducible_decryption_key",
        ),
        "anti_metrics": ("gibberish_ratio", "key_length"),
        "oracle_batches": 2,
        "compute": 30.0,
        "max_cycles": 8,
    }

    print("\nINFINITY Æ MONITOR — two unsolved problems\n")
    print("Role: MONITOR ONLY. No help, no hints, no answer interpretation.\n")

    print("\n>>> PROBLEM 1: Moving Sofa (Moser, 1966)")
    monitor(sofa_problem)

    print("\n>>> PROBLEM 2: Kryptos K4 Cipher (CIA, 1990)")
    monitor(kryptos_problem)


if __name__ == "__main__":
    main()
