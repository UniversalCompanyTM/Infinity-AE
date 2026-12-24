"""infinity_ae.persistent_state - serialize the full Æ run state to disk.

This module makes Æ runs *survive between sessions*. It snapshots the
CycleController, evidence ledger, and claim graph into a frozen
StateSnapshot (JSON-safe) and can restore that snapshot back into live
objects. No external dependencies - only the stdlib json module.

  - StateSnapshot        : frozen dataclass, JSON-serializable
  - PersistentStateStore : snapshot / restore / save / load / list
"""

from __future__ import annotations

import json
import os
import re
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from .claim_graph import AssumptionEdge, ClaimGraph, ClaimNode
from .schemas import (
    BudgetState,
    CandidateRecord,
    ConfidenceTier,
    CycleController,
    EvidenceLedger,
    NegativeArchiveEntry,
    OracleRunRecord,
    OracleTier,
    RoutingRules,
    RunStatus,
    Stage,
    TelemetryFeedback,
    to_json,
    to_plain,
    utc_now_iso,
)


def _utc_now_compact() -> str:
    """Compact UTC timestamp for file names."""
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


@dataclass(frozen=True)
class StateSnapshot:
    """A complete, JSON-serializable snapshot of an Æ run."""

    run_id: str
    cycle_index: int
    status: str                     # RunStatus.value
    confidence_tier: str           # ConfidenceTier.value
    world_model_version: str
    evidence_ledger_json: str      # canonical JSON string
    claim_graph_json: str          # canonical JSON string
    negative_archive_entries: tuple[dict[str, Any], ...]  # plain dicts
    budget_json: str               # canonical JSON string
    created_at_utc: str = field(default_factory=utc_now_iso)


class PersistentStateStore:
    """Snapshot, restore, save, and load Æ run state to/from disk.

    The store is stateless: it holds no persistent in-memory index.
    Snapshots are written as individual JSON files in a user-chosen
    directory and can be listed, loaded, or restored at any time.
    """

    # ------------------------------------------------------------------
    # Snapshot / Restore
    # ------------------------------------------------------------------

    def snapshot(
        self,
        controller: CycleController,
        claim_graph: ClaimGraph | None,
        run_id: str,
    ) -> StateSnapshot:
        """Capture the current state of a controller + claim graph."""
        ledger = controller.evidence_ledger

        # Evidence ledger: serialize active candidates, oracle runs, and
        # negative archive entries via to_plain / to_json.
        evidence_ledger_json = to_json(
            {
                "world_model_version": ledger.world_model_version,
                "active_candidates": [to_plain(c) for c in ledger.active_candidates],
                "oracle_runs": [to_plain(r) for r in ledger.oracle_runs],
                "negative_archive_entries": [
                    to_plain(e) for e in ledger.negative_archive.entries
                ],
            }
        )

        # Claim graph: serialize claims and assumptions.
        if claim_graph is not None:
            claim_graph_json = json.dumps(
                {
                    "claims": [
                        to_plain(c) for c in claim_graph._claims.values()
                    ],
                    "assumptions": [
                        to_plain(a) for a in claim_graph._assumptions.values()
                    ],
                },
                sort_keys=True,
                default=str,
            )
        else:
            claim_graph_json = json.dumps({"claims": [], "assumptions": []})

        # Negative archive entries as plain dicts
        neg_entries = tuple(
            to_plain(e) for e in ledger.negative_archive.entries
        )

        # Budget
        budget_json = to_json(to_plain(controller.budget))

        return StateSnapshot(
            run_id=run_id,
            cycle_index=controller.cycle_index,
            status=controller.status.value,
            confidence_tier=controller.confidence_tier.value,
            world_model_version=ledger.world_model_version,
            evidence_ledger_json=evidence_ledger_json,
            claim_graph_json=claim_graph_json,
            negative_archive_entries=neg_entries,
            budget_json=budget_json,
        )

    def restore(
        self,
        snapshot: StateSnapshot,
    ) -> tuple[CycleController, ClaimGraph]:
        """Rebuild a CycleController and ClaimGraph from a snapshot."""
        # --- Evidence ledger ---
        ledger_data = json.loads(snapshot.evidence_ledger_json)

        # Rebuild active candidates
        active_candidates: list[CandidateRecord] = []
        for cand in ledger_data.get("active_candidates", []):
            active_candidates.append(
                CandidateRecord(
                    candidate_id=cand["candidate_id"],
                    family=cand["family"],
                    hypothesis=cand["hypothesis"],
                    parameters=cand.get("parameters", {}),
                    tier_passed=cand.get("tier_passed", 0),
                    uncertainty_score=cand.get("uncertainty_score", 1.0),
                    metrics=cand.get("metrics", {}),
                    anti_metrics=cand.get("anti_metrics", {}),
                )
            )

        # Rebuild oracle runs
        oracle_runs: list[OracleRunRecord] = []
        for run in ledger_data.get("oracle_runs", []):
            oracle_runs.append(
                OracleRunRecord(
                    experiment_id=run["experiment_id"],
                    oracle_id=run["oracle_id"],
                    candidate_id=run["candidate_id"],
                    tier=OracleTier(run["tier"]),
                    predicted=run.get("predicted", {}),
                    observed=run.get("observed", {}),
                    residual_error=run.get("residual_error", 0.0),
                    passed_thresholds=run.get("passed_thresholds", False),
                    replicated=run.get("replicated", False),
                    is_stub=run.get("is_stub", False),
                    receipt_signature=run.get("receipt_signature", ""),
                    timestamp_utc=run.get("timestamp_utc", ""),
                )
            )

        # Rebuild negative archive entries
        neg_archive = EvidenceLedger()
        for entry in ledger_data.get("negative_archive_entries", []):
            neg_archive.negative_archive.append(
                candidate_id=entry["candidate_id"],
                killed_at_stage=Stage(entry["killed_at_stage"]),
                failure_mode=entry["failure_mode"],
                boundary_condition=entry["boundary_condition"],
                cycle_index=entry["cycle_index"],
            )

        evidence_ledger = EvidenceLedger(
            world_model_version=ledger_data.get(
                "world_model_version", snapshot.world_model_version
            ),
            active_candidates=active_candidates,
            negative_archive=neg_archive.negative_archive,
            oracle_runs=oracle_runs,
        )

        # --- Budget ---
        budget_data = json.loads(snapshot.budget_json)
        budget = BudgetState(
            remaining_compute_units=budget_data["remaining_compute_units"],
            remaining_oracle_batches=budget_data["remaining_oracle_batches"],
            max_cycles=budget_data.get("max_cycles", 50),
        )

        # --- Controller ---
        controller = CycleController(
            run_id=snapshot.run_id,
            budget=budget,
            telemetry_feedback=TelemetryFeedback(
                post_release_hooks=(),
                reopen_trigger="telemetry_anomaly",
            ),
            status=RunStatus(snapshot.status),
            cycle_index=snapshot.cycle_index,
            evidence_ledger=evidence_ledger,
            confidence_tier=ConfidenceTier(snapshot.confidence_tier),
        )

        # --- Claim graph ---
        claim_graph = self._restore_claim_graph(snapshot.claim_graph_json)

        return controller, claim_graph

    @staticmethod
    def _restore_claim_graph(claim_graph_json: str) -> ClaimGraph:
        data = json.loads(claim_graph_json)
        graph = ClaimGraph()
        for c in data.get("claims", []):
            node = ClaimNode(
                claim_id=c["claim_id"],
                claim=c["claim"],
                confidence=c["confidence"],
                evidence_ids=tuple(c.get("evidence_ids", [])),
                assumption_ids=tuple(c.get("assumption_ids", [])),
                version=c.get("version", 1),
            )
            graph._claims[node.claim_id] = node
        for a in data.get("assumptions", []):
            edge = AssumptionEdge(
                assumption_id=a["assumption_id"],
                assumption=a["assumption"],
                source_claim_id=a.get("source_claim_id"),
                strength=a["strength"],
                falsified=a.get("falsified", False),
                falsified_by=a.get("falsified_by"),
            )
            graph._assumptions[edge.assumption_id] = edge
            if edge.assumption_id:
                for c in data.get("claims", []):
                    if edge.assumption_id in c.get("assumption_ids", []):
                        graph._claim_by_assumption.setdefault(
                            edge.assumption_id, []
                        ).append(c["claim_id"])
        return graph

    # ------------------------------------------------------------------
    # Disk I/O
    # ------------------------------------------------------------------

    def save_to_disk(
        self,
        snapshot: StateSnapshot,
        directory: str,
    ) -> str:
        """Write a snapshot to `{run_id}_{timestamp}.json` in *directory*.

        Returns the full path to the written file.
        """
        os.makedirs(directory, exist_ok=True)
        stamp = _utc_now_compact()
        filename = f"{snapshot.run_id}_{stamp}.json"
        path = os.path.join(directory, filename)

        payload = {
            "run_id": snapshot.run_id,
            "cycle_index": snapshot.cycle_index,
            "status": snapshot.status,
            "confidence_tier": snapshot.confidence_tier,
            "world_model_version": snapshot.world_model_version,
            "evidence_ledger_json": snapshot.evidence_ledger_json,
            "claim_graph_json": snapshot.claim_graph_json,
            "negative_archive_entries": list(snapshot.negative_archive_entries),
            "budget_json": snapshot.budget_json,
            "created_at_utc": snapshot.created_at_utc,
        }
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, sort_keys=True)
        return path

    def load_from_disk(self, path: str) -> StateSnapshot:
        """Load a snapshot from a JSON file written by save_to_disk."""
        with open(path, "r", encoding="utf-8") as f:
            payload = json.load(f)
        return StateSnapshot(
            run_id=payload["run_id"],
            cycle_index=payload["cycle_index"],
            status=payload["status"],
            confidence_tier=payload["confidence_tier"],
            world_model_version=payload["world_model_version"],
            evidence_ledger_json=payload["evidence_ledger_json"],
            claim_graph_json=payload["claim_graph_json"],
            negative_archive_entries=tuple(payload.get("negative_archive_entries", [])),
            budget_json=payload["budget_json"],
            created_at_utc=payload.get("created_at_utc", ""),
        )

    def list_snapshots(self, directory: str) -> tuple[str, ...]:
        """Return all snapshot paths in *directory*, sorted by name."""
        if not os.path.isdir(directory):
            return ()
        pattern = re.compile(r"^.+_\d{8}T\d{6}Z\.json$")
        paths: list[str] = []
        for name in os.listdir(directory):
            if name.endswith(".json") and pattern.match(name):
                paths.append(os.path.join(directory, name))
        return tuple(sorted(paths))


__all__ = [
    "StateSnapshot",
    "PersistentStateStore",
]
