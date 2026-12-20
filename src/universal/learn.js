// Stage 7 — Learn: update priors, archive negative data, route the next move
// ----------------------------------------------------------------------------
// Every failed falsification, simulation elimination and refuted oracle test
// is signal. Learn updates causal-edge priors and error envelopes, writes
// permanent entries into the append-only negative-data ledger, and routes:
//   verified+replicated   -> Report + telemetry
//   pending verification  -> Verify (or terminate if EIG stalls / budget ends)
//   verify mismatch       -> Survey if core flaw, else Craft
//   falsify break         -> Survey if core flaw, else Craft
//   simulation failure    -> archive -> Craft
//   dual-use flag         -> freeze release -> human safety board

import { createNegativeLedger } from "./oracle.js";
import { clamp, round } from "./util.js";

export const LEARN_HARD_LIMIT = "Learning updates structured priors and archives negative data; it never converts a failed in-silico or stress model result into proof. Verified claims still require the external oracle.";

export const ROUTING_RULES = Object.freeze({
  on_frame_infeasible: "reframe_to_legal_bound | halt_and_log",
  on_no_eligible_candidates: "revise_frame_or_constraints -> frame",
  on_human_kill_switch: "halt_branch_immediately",
  on_simulate_fail: "archive_negative -> learn -> craft",
  on_falsify_break: "if minor_edge -> craft | if core_flaw -> learn -> survey",
  on_missing_oracle: "pivot_to_oracle_design (design fastest measurement probe/sensor; no verification claim)",
  on_verify_mismatch: "update_world_model -> learn -> (survey | craft)",
  on_verify_stagnation: "if info_gain_below_floor -> halt_and_escalate",
  on_verify_pending: "schedule_physical_oracle_batch -> verify",
  on_budget_exhausted: "halt_branch_or_resume_with_new_budget",
  on_dual_use_flag: "freeze_release -> human_safety_board",
  on_verify_replicated: "advance_to_report_and_telemetry",
});

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function bumpVersion(prev) {
  const parts = String(prev ?? "1.0").split(".");
  if (parts.length >= 2 && parts.every((p) => /^\d+$/.test(p))) {
    const nums = parts.map(Number);
    nums[1] += 1;
    return nums.join(".");
  }
  return String(prev ?? "1.0") + ".1";
}

function splitTokens(text) {
  return String(text ?? "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
}

function edgeMatchesMetric(edge, nodeById, metricId) {
  const tokens = splitTokens(metricId);
  if (tokens.length === 0) return false;
  const from = nodeById.get(edge.from);
  const to = nodeById.get(edge.to);
  const hay = [edge.from, edge.to, edge.mechanism, from?.label, to?.label].join(" ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return tokens.some((t) => hay.includes(t));
}

function archiveOnce(ledger, markerTag, entry) {
  const existing = ledger.query({ tag: markerTag });
  if (existing.length > 0) return { duplicate: true, entry: existing[0] };
  const added = ledger.append({ ...entry, tags: [...new Set([...(entry.tags ?? []), markerTag])] });
  return { duplicate: false, entry: added };
}

function buildRoute(ctx) {
  const {
    verifiedCandidates, refuted, pending, falsifySurvivors, simSurvivors,
    killEntries, dualUseFlagged, verification, simulation, craft, maxEig,
    infoGainFloor, oracleBatchAvailable, remainingOracleBatches, remainingComputeUnits,
    oracleAvailable,
  } = ctx;

  const flags = [];
  if (dualUseFlagged.length) flags.push("dual-use-flagged");
  if (refuted.length) flags.push("oracle-mismatch");
  if (killEntries.length) flags.push("falsify-kills");
  if (simulation.eliminated?.length) flags.push("simulation-eliminations");
  if (simulation.budgetExhausted) flags.push("simulation-budget-exhausted");
  const routeBase = { decidedBy: "learn-stage-router", flags };

  if (dualUseFlagged.length > 0) {
    return {
      ...routeBase, rule: "on_dual_use_flag", ruleText: ROUTING_RULES.on_dual_use_flag,
      nextStage: "human-safety-board", action: "freeze_release -> human_safety_board",
      terminated: false, frozen: true, awaitingExternalOracle: false,
      reason: dualUseFlagged.length + " candidate(s) carry a dual-use flag (" + dualUseFlagged.map((c) => c.id).join(", ") + "); release is frozen until a human safety board authorizes or prohibits.",
    };
  }
  if (verifiedCandidates.length > 0) {
    return {
      ...routeBase, rule: "on_verify_replicated", ruleText: ROUTING_RULES.on_verify_replicated,
      nextStage: "report", action: "advance_to_report_and_telemetry",
      terminated: false, frozen: false, awaitingExternalOracle: false,
      reason: verifiedCandidates.length + " candidate(s) passed externally verified criteria (" + verifiedCandidates.map((c) => c.id).join(", ") + "); advance to release-gated Report and wire telemetry.",
    };
  }
  if (oracleAvailable === false) {
    return {
      ...routeBase, rule: "on_missing_oracle", ruleText: ROUTING_RULES.on_missing_oracle,
      nextStage: "halt", action: "pivot_to_oracle_design",
      terminated: false, frozen: false, awaitingExternalOracle: false, awaitingOracleDesign: true,
      reason: "No admissible external oracle exists yet for this problem; solving pauses and Verify pivots to designing the fastest measurement probe/sensor. No candidate can advance past Verify or be claimed as verified until that oracle exists.",
    };
  }
  if (refuted.length > 0) {
    const refutedTier3 = refuted.some((v) => (v.evidence ?? []).some((e) => Number(e.oracleTier) >= 3));
    const allSurvivorsRefuted = falsifySurvivors.length > 0 && refuted.length >= falsifySurvivors.length;
    const coreFlaw = refutedTier3 || allSurvivorsRefuted || refuted.length >= 2;
    return {
      ...routeBase, rule: "on_verify_mismatch", ruleText: ROUTING_RULES.on_verify_mismatch,
      nextStage: coreFlaw ? "survey" : "craft",
      action: coreFlaw ? "update_world_model -> survey (core mismatch)" : "update_world_model -> craft (minor mismatch)",
      terminated: false, frozen: false, awaitingExternalOracle: false,
      reason: refuted.length + " candidate(s) refuted by the external oracle; world-model priors updated. "
        + (coreFlaw ? "Repeated / tier-3 mismatch means a core mechanism prior is wrong: re-enter Survey." : "Localised mismatch: re-enter Craft with updated priors."),
    };
  }
  if (falsifySurvivors.length > 0) {
    if (pending.length > 0 || verification.outcomesProcessed === 0) {
      const selectedCount = verification.selection?.selected?.length ?? 0;
      if (!oracleBatchAvailable) {
        return {
          ...routeBase, rule: "on_budget_exhausted", ruleText: ROUTING_RULES.on_budget_exhausted,
          nextStage: "halt", action: "terminate_branch",
          terminated: true, frozen: false, awaitingExternalOracle: true,
          reason: "Oracle batch budget is exhausted while candidates await external verification (" + (Number.isFinite(remainingOracleBatches) ? remainingOracleBatches : 0) + " batch(es) left); branch terminates without claiming verification.",
        };
      }
      if (!(maxEig >= infoGainFloor)) {
        return {
          ...routeBase, rule: "on_verify_stagnation", ruleText: ROUTING_RULES.on_verify_stagnation,
          nextStage: "halt", action: "terminate_branch",
          terminated: true, frozen: false, awaitingExternalOracle: false,
          reason: "Max expected information gain " + maxEig + " bits is below the floor " + infoGainFloor + "; further testing would not reduce uncertainty enough, so the branch terminates.",
        };
      }
      if (selectedCount === 0) {
        return {
          ...routeBase, rule: "on_budget_exhausted", ruleText: ROUTING_RULES.on_budget_exhausted,
          nextStage: "halt", action: "terminate_branch",
          terminated: true, frozen: false, awaitingExternalOracle: true,
          reason: "Oracle scheduling selected no experiment under the batch/cost budget despite " + maxEig + " bits of available information; branch terminates until budget is increased.",
        };
      }
      return {
        ...routeBase, rule: "on_verify_pending", ruleText: ROUTING_RULES.on_verify_pending,
        nextStage: "verify", action: "run_physical_oracle_batch",
        terminated: false, frozen: false, awaitingExternalOracle: true,
        reason: pending.length + " candidate(s) await external verification; next batch expected information gain up to " + maxEig
          + " bits (floor " + infoGainFloor + "). Run the locked physical-oracle protocol and feed outcomes back.",
      };
    }
  }
  if (killEntries.length > 0 || (falsifySurvivors.length === 0 && simSurvivors.length > 0)) {
    const coreFlaw = killEntries.some((k) => k.flawClass === "core-flaw");
    return {
      ...routeBase, rule: "on_falsify_break", ruleText: ROUTING_RULES.on_falsify_break,
      nextStage: coreFlaw ? "survey" : "craft",
      action: coreFlaw ? "learn -> survey (core flaw)" : "craft (minor edge)",
      terminated: false, frozen: false, awaitingExternalOracle: false,
      reason: killEntries.length > 0
        ? "Falsify killed " + killEntries.length + " candidate(s) (" + killEntries.filter((k) => k.flawClass === "core-flaw").length + " core flaw(s)). "
          + (coreFlaw ? "Core mechanism assumption failed under stress: update priors and re-enter Survey." : "Only edge-case stress failures: re-enter Craft with the mapped safe envelope.")
        : "No candidate survived adversarial falsification.",
    };
  }
  if (simSurvivors.length === 0) {
    const eligible = craft?.synthesis?.ranked?.length ?? 0;
    if (eligible === 0) {
      return {
        ...routeBase, rule: "on_no_eligible_candidates", ruleText: ROUTING_RULES.on_no_eligible_candidates,
        nextStage: "frame", action: "revise_target_or_constraints -> frame",
        terminated: false, frozen: false, awaitingExternalOracle: false,
        reason: "Craft produced no eligible candidate after prechecks, floors and the dual-use filter; reframe the target or revisit non-negotiable constraints at Frame.",
      };
    }
    if (simulation.eliminated?.some((e) => e.stage === "budget") && Number.isFinite(remainingComputeUnits) && remainingComputeUnits <= 0) {
      return {
        ...routeBase, rule: "on_budget_exhausted", ruleText: ROUTING_RULES.on_budget_exhausted,
        nextStage: "halt", action: "terminate_branch",
        terminated: true, frozen: false, awaitingExternalOracle: false,
        reason: "Simulation compute budget is exhausted before any candidate survived; terminate or resume with a larger budget.",
      };
    }
    return {
      ...routeBase, rule: "on_simulate_fail", ruleText: ROUTING_RULES.on_simulate_fail,
      nextStage: "craft", action: "archive_negative -> learn -> craft",
      terminated: false, frozen: false, awaitingExternalOracle: false,
      reason: "Simulation funnel eliminated all " + (simulation.eliminated?.length ?? 0) + " evaluated candidate(s); failures are archived and the next cycle returns to Craft.",
    };
  }
  return {
    ...routeBase, rule: "on_verify_stagnation", ruleText: ROUTING_RULES.on_verify_stagnation,
    nextStage: "halt", action: "terminate_branch",
    terminated: true, frozen: false, awaitingExternalOracle: false,
    reason: "No surviving candidate or eligible next experiment remains; branch terminated without a verification claim.",
  };
}

export function learnFromCycle(input = {}) {
  const {
    spec, survey, craft, simulation, falsification, verification, ledger: ledgerIn,
    controller, round: cycleRound = 0, options = {},
  } = input;
  if (!spec || typeof spec !== "object") throw new Error("learnFromCycle requires a spec");
  if (!simulation || !falsification || !verification) throw new Error("learnFromCycle requires simulation, falsification and verification results");
  const ledger = ledgerIn ?? verification.program?.ledger ?? createNegativeLedger();
  if (typeof ledger.append !== "function" || typeof ledger.verify !== "function") {
    throw new Error("learnFromCycle requires a negative-data ledger");
  }
  const adapterId = spec.domain;

  // ---- 1. World-model edge priors & error envelope ----
  const baseModel = survey?.worldModel ?? { edges: [], nodes: [] };
  const updated = clone(baseModel);
  updated.nodes = updated.nodes ?? [];
  updated.edges = (updated.edges ?? []).map((e) => ({
    ...e,
    confidence: Number.isFinite(Number(e.confidence)) ? Number(e.confidence) : 0.75,
  }));
  const nodeById = new Map(updated.nodes.map((n) => [n.id, n]));
  const failureDiscrepancies = [
    ...(falsification.discrepancies ?? []).filter((d) => ["kill-criterion", "floor-breach"].includes(d.type)),
    ...(verification.discrepancies ?? []).filter((d) => d.type === "verify-mismatch"),
  ];
  const primaryIds = (spec.objective_metrics?.primary ?? []).map((m) => m.id);
  const antiIds = (spec.objective_metrics?.anti_metrics ?? []).map((a) => a.id);
  const allMetricIds = [...primaryIds, ...antiIds];
  const passEvidence = [];
  const ingestedPass = new Set(
    (verification.ingestions ?? [])
      .filter((i) => i.record?.passed === true)
      .map((i) => i.record.seq),
  );
  for (const rec of verification.program?.history ?? []) {
    if (rec.passed === true && ingestedPass.has(rec.seq)) {
      const exp = (verification.program.experiments ?? []).find((e) => e.id === rec.experimentId);
      passEvidence.push({ metricId: exp?.metricId ?? null, candidateId: rec.candidateId, experimentId: rec.experimentId });
    }
  }

  const edgeConfidenceChanges = [];
  for (const edge of updated.edges) {
    const prior = edge.confidence;
    let posterior = prior;
    const reasons = [];
    for (const d of failureDiscrepancies) {
      if (!d.metric) continue;
      if (edgeMatchesMetric(edge, nodeById, d.metric)) {
        const delta = d.type === "verify-mismatch" ? -0.035 : -0.025;
        posterior += delta;
        reasons.push(d.type + " on " + d.metric + " " + delta);
      }
    }
    for (const p of passEvidence) {
      if (p.metricId && edgeMatchesMetric(edge, nodeById, p.metricId)) {
        posterior += 0.015;
        reasons.push("verified pass on " + p.metricId + " +0.015");
      }
    }
    posterior = round(clamp(posterior, 0.2, 0.97), 3);
    if (posterior !== prior) {
      edge.confidence = posterior;
      edge.priorConfidence = prior;
      edge.lastUpdatedRound = cycleRound;
      edgeConfidenceChanges.push({
        from: edge.from, to: edge.to, mechanism: edge.mechanism,
        priorConfidence: prior, posteriorConfidence: posterior,
        reason: reasons.join("; "),
      });
    }
  }
  const prevVersion = String(baseModel.version ?? "1.0");
  const nextVersion = bumpVersion(prevVersion);
  updated.version = nextVersion;
  updated.priorUpdatedAtRound = cycleRound;
  updated.updateReason = "Learned from falsification counterexamples and external-oracle outcomes.";

  const metricUncertainty = {};
  const failureCounts = {};
  for (const d of failureDiscrepancies) {
    if (d.metric) failureCounts[d.metric] = (failureCounts[d.metric] ?? 0) + 1;
  }
  const passCounts = {};
  for (const p of passEvidence) {
    if (p.metricId) passCounts[p.metricId] = (passCounts[p.metricId] ?? 0) + 1;
  }
  for (const id of allMetricIds) {
    const v = 0.08 + 0.02 * (failureCounts[id] ?? 0) - 0.015 * (passCounts[id] ?? 0);
    metricUncertainty[id] = round(clamp(v, 0.02, 0.3), 4);
  }
  const meanMetricUncertainty = allMetricIds.length
    ? round(Object.values(metricUncertainty).reduce((s, x) => s + x, 0) / allMetricIds.length, 4)
    : null;
  const prevEnvelope = controller?.evidence_ledger?.uncertainty_envelope ?? null;
  const prevMean = Number.isFinite(Number(prevEnvelope?.meanMetricUncertainty)) ? Number(prevEnvelope.meanMetricUncertainty) : null;
  const narrowed = prevMean != null && meanMetricUncertainty != null && meanMetricUncertainty < prevMean - 1e-9;
  const calibration = verification.program?.calibration ?? null;

  // ---- 2. Permanent negative-data archive ----
  const appended = [];
  let duplicatesSkipped = 0;
  const archive = (marker, entry) => {
    const res = archiveOnce(ledger, marker, entry);
    if (res.duplicate) { duplicatesSkipped++; return; }
    appended.push({
      seq: res.entry.seq, hypothesis: res.entry.hypothesis, outcome: res.entry.outcome,
      summary: res.entry.summary, stage: entry.tags?.find((t) => t.startsWith("stage:"))?.slice(6) ?? null,
      candidateId: entry.tags?.find((t) => t.startsWith("candidate:"))?.slice(10) ?? null,
      hash: res.entry.hash,
    });
  };
  for (const elim of simulation.eliminated ?? []) {
    archive("archive:" + cycleRound + ":simulate:" + elim.candidateId + ":" + elim.stage, {
      recordedAt: null, domain: adapterId, problemId: spec.id,
      hypothesis: "Candidate " + elim.candidateId + " passes the tiered simulation funnel.",
      outcome: "failed",
      evidenceTier: "simulation-surrogate-" + elim.stage,
      oracleId: "simulate:" + elim.stage,
      summary: "Eliminated at " + elim.stage + ": " + elim.failure_mode + ". Boundary: " + elim.boundary_condition,
      tags: ["simulate", "stage:" + elim.stage, "candidate:" + elim.candidateId],
      metrics: elim.score != null ? { scoreAtElimination: elim.score } : null,
      notes: "Surrogate simulation failure, not physical proof; archived so the dead end is never re-proposed unchanged.",
    });
  }
  for (const k of falsification.killed ?? []) {
    archive("archive:" + cycleRound + ":falsify:" + k.candidateId, {
      recordedAt: null, domain: adapterId, problemId: spec.id,
      hypothesis: "Candidate " + k.candidateId + " survives adversarial falsification.",
      outcome: "refuted",
      evidenceTier: "falsification-stress-model",
      oracleId: "falsify:" + k.flawClass,
      summary: "Refuted at Falsify (" + k.flawClass + "): " + (k.reasons ?? []).join(" | "),
      tags: ["falsify", "stage:falsify", "candidate:" + k.candidateId, "flaw:" + k.flawClass],
      metrics: null,
      notes: "Adversarial stress-model refutation; physical oracle confirmation still required for any surviving claim.",
    });
  }
  const oracleFailuresArchived = (verification.ingestions ?? []).filter((i) => i.negativeAppended).length;
  const ledgerCheck = ledger.verify();

  // ---- 3. Route the next move ----
  const flaggedCandidates = [
    ...(verification.verifiedCandidates ?? []),
    ...(falsification.survivors ?? []),
    ...(simulation.survivors ?? []),
  ];
  const seen = new Set();
  const dualUseFlagged = flaggedCandidates.filter((c) => {
    if (!c || seen.has(c.id)) return false;
    seen.add(c.id);
    const st = c.dualUse?.status;
    return !!c.dualUse && !c.dualUse.cleared && st !== "authorized-for-bounded-step";
  });
  const opts = options ?? {};
  const infoGainFloor = Number.isFinite(Number(opts.infoGainFloor)) ? Number(opts.infoGainFloor) : 0.05;
  const route = buildRoute({
    verifiedCandidates: verification.verifiedCandidates ?? [],
    refuted: verification.refuted ?? [],
    pending: verification.pending ?? [],
    falsifySurvivors: falsification.survivors ?? [],
    simSurvivors: simulation.survivors ?? [],
    killEntries: falsification.killed ?? [],
    dualUseFlagged,
    verification, simulation, craft,
    maxEig: Number(verification.maxExpectedInformationGain) || 0,
    infoGainFloor,
    oracleBatchAvailable: opts.oracleBatchAvailable !== false,
    oracleAvailable: opts.oracleAvailable !== false,
    remainingOracleBatches: opts.remainingOracleBatches,
    remainingComputeUnits: opts.remainingComputeUnits,
  });

  const archiveSummary = {
    appended, duplicatesSkipped, oracleFailuresArchived,
    ledgerSummary: ledger.summary(),
    ledgerVerified: ledgerCheck.ok,
    statement: "Archived " + appended.length + " new negative finding(s) this cycle ("
      + (simulation.eliminated?.length ?? 0) + " simulation elimination(s), "
      + (falsification.killed?.length ?? 0) + " falsification refutation(s), "
      + oracleFailuresArchived + " oracle failure(s) already appended during Verify); "
      + duplicatesSkipped + " duplicate(s) skipped; ledger n=" + ledger.length + ", hash chain verified=" + ledgerCheck.ok + ".",
  };

  return {
    stage: "LEARN",
    domain: spec.domain,
    problemId: spec.id,
    worldUpdate: {
      previousVersion: prevVersion, version: nextVersion,
      edgeConfidenceChanges, metricPriors: metricUncertainty,
      failureCounts, passCounts,
      statement: "World model " + prevVersion + " -> " + nextVersion + ": " + edgeConfidenceChanges.length
        + " edge prior(s) updated from " + failureDiscrepancies.length + " failure discrepancy(ies) and "
        + passEvidence.length + " verified pass(es).",
    },
    updatedWorldModel: updated,
    priors: {
      metricUncertainty,
      meanMetricUncertainty,
      calibration,
      uncertaintyScale: verification.program?.uncertaintyScale ?? null,
    },
    uncertainty: {
      previousMean: prevMean, meanMetricUncertainty, narrowed,
      rule: "Error envelope narrows only when verified oracle passes reduce metric uncertainty; failed predictions widen it.",
    },
    negativeArchive: archiveSummary,
    ledger,
    route,
    routingRules: { ...ROUTING_RULES },
    statement: "Learn " + prevVersion + "->" + nextVersion + "; " + archiveSummary.statement
      + " Route: " + route.rule + " -> " + route.nextStage + " (" + route.action + "). " + route.reason,
    hardLimit: LEARN_HARD_LIMIT,
  };
}

export default {
  LEARN_HARD_LIMIT, ROUTING_RULES, learnFromCycle,
};
