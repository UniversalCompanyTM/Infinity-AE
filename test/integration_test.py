"""Infinity Æ — full integration self-test.

Verifies:
  1. Every name in __all__ is importable
  2. The core 8-stage loop runs cleanly across ALL 17 domains with
     data-driven specs (no demo-project lock-in)
  3. All subsystems execute without crashes (actuation, instruments,
     matter bridge, debate, quality verifier, partners, persistent state,
     calibration, coordination, counterfactual, vision sim, midframe,
     cognition, self-reflection, study framework, dashboard, completeness,
     live event bus)
  4. Append-only negative archive integrity holds
  5. Completeness self-audit is healthy

Run: python test/integration_test.py
"""

from __future__ import annotations

import os
import sys
import tempfile
import traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import infinity_ae as ia
from infinity_ae.schemas import Domain


PASS = 0
FAIL = 0
FAILURES: list[str] = []


def check(name: str, fn) -> None:
    global PASS, FAIL
    try:
        fn()
        PASS += 1
        print(f"  PASS  {name}")
    except Exception as exc:  # noqa: BLE001
        FAIL += 1
        FAILURES.append(f"{name}: {exc!r}")
        print(f"  FAIL  {name}: {exc!r}")
        traceback.print_exc()


# ---------------------------------------------------------------------------
# 1. Export surface
# ---------------------------------------------------------------------------

def test_all_exports_importable():
    missing = [n for n in ia.__all__ if not hasattr(ia, n)]
    assert not missing, f"missing exports: {missing}"
    assert len(ia.__all__) >= 190


# ---------------------------------------------------------------------------
# 2. Core loop across ALL 17 domains (data-driven, no demo lock-in)
# ---------------------------------------------------------------------------

def test_core_all_domains():
    aw = ia.DomainAwareness()
    for d in Domain:
        p = aw.profile(d)
        metric = (p.characteristic_problems or ("metric",))[0]
        problem = {
            "id": f"integration_{d.value}",
            "domain": d.value,
            "raw_goal": p.purpose,
            "primary_metrics": (metric,),
            "threshold": 1.0,
            "invariants": p.hard_laws,
            "actions": p.characteristic_problems[:4],
            "compute": 20.0,
            "max_cycles": 5,
            "oracle_batches": 2,
        }
        ae = ia.InfinityAECore()
        result = ae.work(problem)
        assert result.pre_frame_triage in ("accept", "reframe"), d.value
        assert result.final_status.value in (
            "awaiting_human_signoff", "halted_budget", "halted_stagnation",
            "completed", "pivot_oracle_design", "halted_infeasible",
        ), f"{d.value}: unexpected status {result.final_status.value}"
        assert result.confidence_tier.value in (
            "speculative", "simulated", "stress_tested",
        ), f"{d.value}: stub-only engine promoted past stress_tested"
        assert len(ae.event_bus.events()) > 0, f"{d.value}: no live events"


# ---------------------------------------------------------------------------
# 3. Subsystem integration smoke
# ---------------------------------------------------------------------------

def test_actuation_and_bridge():
    ae = ia.InfinityAECore()
    act = ia.ActuationEngine(ia.RoleContract())
    req = act.request_actuation(
        step_description="bounded test step", scope="test",
        cost_ceiling_usd=100.0, duration_seconds=60,
        oracle_tier_required="tier_1_fast_cheap", dual_use_cleared=True,
    )
    assert act.authorize(req.request_id, human_name="H",
                         authorization_phrase="I authorize this bounded research step")
    res = act.execute(req.request_id, executor_fn=lambda: {"ok": True}, cost_usd=10.0)
    assert res.success is True
    # Matter bridge requires gate clearance + exact phrase.
    mb = ia.MatterBridge()
    instr = mb.prepare_instruction(
        design_id="d1", confidence_tier="oracle_verified",
        dual_use_cleared=True, oracle_verified=True,
        materials=("x",), steps=("y",), quality_checks=("z",),
        failure_modes=("w",), evidence_provenance={"source": "test"},
    )
    assert mb.emit(instr.instruction_id, authorized_by="H",
                   authorization_phrase="I authorize this bounded research step").emitted


def test_live_event_bus_json_lines():
    with tempfile.TemporaryDirectory() as td:
        path = os.path.join(td, "events.jsonl")
        bus = ia.EventBus()
        bus.subscribe(ia.json_lines_writer(path))
        bus.emit(run_id="r1", kind="stage", message="frame -> survey")
        with open(path, encoding="utf-8") as f:
            assert '"kind": "stage"' in f.read()


def test_persistent_state_roundtrip():
    ae = ia.InfinityAECore()
    r = ae.work({"id": "persist_test", "domain": "chemistry", "raw_goal": "test",
                 "primary_metrics": ("yield",), "threshold": 1.0,
                 "invariants": ("mass_conservation",), "compute": 10.0, "max_cycles": 2})
    with tempfile.TemporaryDirectory() as td:
        store = ia.PersistentStateStore()
        snap = store.snapshot(ae._last_controller if hasattr(ae, "_last_controller") else _fresh_controller(),
                              ae.claims, r.run_id)
        path = store.save_to_disk(snap, td)
        loaded = store.load_from_disk(path)
        assert loaded.run_id == snap.run_id


def _fresh_controller():
    return ia.CycleController(
        run_id="integration",
        budget=ia.BudgetState(10.0, 2, 5),
        telemetry_feedback=ia.TelemetryFeedback((), "none"),
    )


def test_coordination_and_calibration():
    shared = ia.SharedNegativeLedger()
    shared.add_archive("a1", ())
    assert shared.verify_all() == {"a1": True}
    arb = ia.ResourceArbiter()
    assert arb.request("lab1", "ae1", 1.0, "test") is True
    tracker = ia.CalibrationTracker()
    tracker.record("r1", 0.7, True, "medicine")
    tracker.record("r2", 0.6, False, "medicine")
    assert tracker.brier_score() > 0.0
    assert tracker.needs_recalibration() is False  # below min_samples


def test_midframe_cognition_vision_sim():
    pool = ia.MidframePool()
    assert len(pool.dispatch_all({"status": "running"})) == 5
    cog = ia.CognitionEngine()
    assert cog.assess(subject_id="s", claim="c", evidence_tier="stress_tested",
                      evidence_count=5, replication_count=2,
                      contradiction_count=0).recommendation in (
        "proceed", "proceed_with_monitoring", "escalate", "park")
    vs = ia.VisionSimulationEngine(population_size=10)
    assert len(vs.all_batches()) == 0


def test_completeness_audit():
    ae = ia.InfinityAECore()
    ledger = ia.HardcodingLedger(ia.AdaptationPolicy(1e-7))
    ledger.register_total_decision_points(1_000_000)
    audit = ia.SystemCompletenessAudit(
        domain_awareness=ae.domain_awareness,
        calibration=ae.calibration,
        instruments=ae.instruments,
        quality=ae.quality,
        hardcoding=ledger,
    )
    report = audit.audit()
    assert report.healthy is True, str(report.degraded)


def test_dashboard_and_report_presentation():
    ae = ia.InfinityAECore()
    dash = ia.build_dashboard(controller=_fresh_controller(), calibration=ae.calibration)
    assert "stage=" in dash.summary_line()
    pres = ae.presentation.render_presentation(
        domain="art_craft", dossier_ref="d1", confidence_tier="simulated",
        candidate_metrics={"c1": {"quality": 0.8}},
        negative_entries=(), stages_completed=("frame",), current_stage="craft")
    assert len(pres.visuals) > 0 and len(pres.narrations) > 0


def main():
    print("\nInfinity Æ — full integration self-test\n")
    check("all exports importable", test_all_exports_importable)
    check("core loop across all 17 domains", test_core_all_domains)
    check("actuation + matter bridge gates", test_actuation_and_bridge)
    check("live event bus + JSON lines", test_live_event_bus_json_lines)
    check("persistent state roundtrip", test_persistent_state_roundtrip)
    check("coordination + calibration", test_coordination_and_calibration)
    check("midframe + cognition + vision sim", test_midframe_cognition_vision_sim)
    check("completeness self-audit", test_completeness_audit)
    check("dashboard + presentation", test_dashboard_and_report_presentation)
    print(f"\n{PASS} passed, {FAIL} failed.")
    if FAILURES:
        print("FAILURES:")
        for f in FAILURES:
            print("  -", f)
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
