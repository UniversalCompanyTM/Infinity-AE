"""End-to-end demo of the composed Infinity Æ system.

Runs a medicine problem through the *whole* excellence loop —
domain-aware frame → 8 stages → quality gate → instrument bridge →
debate → tiered archival → formal presentation → snapshot → calibration —
and prints a human-readable summary of every subsystem that fired.

Run: `python -m infinity_ae.run_full_demo`
"""

from __future__ import annotations

import json
import os

from .core import InfinityAECore
from .completeness import SystemCompletenessAudit
from .adaptation_policy import AdaptationPolicy, HardcodingLedger


def main() -> None:
    ae = InfinityAECore()

    print("=" * 72)
    print("INFINITY Æ — FULL EXCELLENCE LOOP (medicine, in-silico)")
    print("=" * 72)

    result = ae.work(
        {
            "id": "hiv_latent_reservoir",
            "domain": "medicine",
            "raw_goal": "Eradicate latent HIV-1 reservoirs via scalable in vivo regimen",
            "primary_metrics": ("intact_provirus_reduction_log10",),
            "anti_metrics": ("unit_cost_usd",),
            "threshold": 3.0,
            "invariants": (
                "no_bone_marrow_ablation",
                "cold_chain_free",
                "multi_clade_coverage",
            ),
            "oracle_batches": 4,
            "compute": 25.0,
            "max_cycles": 6,
        }
    )

    print(f"\n[1] BEFORE-FRAME TRIAGE : {result.pre_frame_triage}")
    print(f"[2] FINAL STATUS         : {result.final_status.value}")
    print(f"[3] CONFIDENCE TIER      : {result.confidence_tier.value}")
    print(f"[4] QUALITY GRADE        : {result.quality_grade} "
          f"(blocked={result.quality_blocked})")
    print(f"[5] DEBATE CONSENSUS     : {result.debate_consensus}")
    print(f"[6] INSTRUMENT BRIDGE    : used={result.instrument_bridge_used} "
          f"promotes={result.instrument_bridge_promotes}")
    print(f"[7] ARCHIVED AT          : {result.archived_at}")
    print(f"[8] PRESENTATION ID      : {result.presentation_id}")
    print(f"[9] SNAPSHOT ID          : {result.snapshot_id}")
    print(f"[10] CALIBRATION RECORDED: {result.calibration_recorded}")
    print(f"\nDASHBOARD LINE: {result.dashboard_line}")
    print(f"\nTRACED {len(result.trace)} stage steps:")
    for step in result.trace[:12]:
        print("   ", step)

    # Completeness: Æ watches itself.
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
    print("\n" + "=" * 72)
    print("SYSTEM COMPLETENESS AUDIT (Æ watching itself)")
    print("=" * 72)
    print(report.summary())
    for sub in report.subsystems:
        flag = "ok " if sub.healthy else "OFF"
        print(f"  [{flag}] {sub.name:28s} {sub.score:5.2f}  {sub.detail}")

    print("\nDone. The loop ran, the result was graded, debated, archived,")
    print("presented, and snapshotted — all in one composed Æ call.")


if __name__ == "__main__":
    main()
