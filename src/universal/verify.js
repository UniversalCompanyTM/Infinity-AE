// Stage 6 — Verify: external oracle / formal prover, never self-approval
// ----------------------------------------------------------------------------
// Craft and Simulate cannot grade their own homework. Verification binds each
// surviving candidate to an external oracle (assay, organoid, pilot, test rig,
// formal kernel) through a version-locked, blinded protocol. Experiments are
// selected by expected information gain, never by convenience. A candidate is
// only oracle-verified with replicated, controlled, pre-registered tier-3
// ground truth, or a kernel-checked formal proof within its stated logic.

import { getFieldAdapter } from "./adapters/index.js";
import {
  designOracleExperiments, selectOracleExperiments, createOracleProgram, ingestOracleOutcome,
} from "./oracle.js";
import { round, fnv1aHex } from "./util.js";
import { UNIVERSAL_HARD_LIMIT } from "./formalize.js";

export const VERIFY_PROTOCOL_VERSION = "1.0";
export const VERIFY_HARD_LIMIT = "Verification requires an external oracle or machine-checked formal kernel. The Craft/Simulate engine never grades its own homework; pending or partially verified candidates must not be described as verified, proven or field-ready.";
export const VERIFICATION_STATUSES = Object.freeze([
  "pending-oracle", "partially-verified", "oracle-verified", "field-verified", "refuted",
]);

function protocolFor(spec, designed, opts) {
  const version = String(opts.protocolVersion ?? VERIFY_PROTOCOL_VERSION);
  const blinded = opts.blinded !== false;
  // Protocol lock excludes the mutable experiment selection so the same
  // versioned/blinded protocol applies across cycles as batches are added.
  const thresholds = {
    primary: (spec.objective_metrics?.primary ?? []).map((m) => [m.id, m.threshold]),
    anti: (spec.objective_metrics?.anti_metrics ?? []).map((a) => [a.id, a.ceiling]),
  };
  const hash = fnv1aHex(JSON.stringify({
    problemId: spec.id, domain: spec.domain, version, blinded, thresholds,
  }));
  const experimentIds = (designed.experiments ?? []).map((e) => e.id).slice().sort();
  return {
    id: "verify:" + spec.domain + ":" + spec.id,
    version, blinded, locked: true, protocolHash: hash,
    experimentIds,
    rule: "Protocol is version-locked and blinded before outcomes are inspected; outcomes carrying a different protocol hash or version are rejected.",
  };
}

function missingOracleEvidence(records) {
  const missing = [];
  const tierOk = records.some((r) => Number(r.oracleTier) >= 3);
  const controlled = records.some((r) => r.controlled === true);
  const replicated = records.some((r) => r.replicated === true);
  const preRegistered = records.some((r) => r.preRegistered === true);
  if (!tierOk) missing.push("tier-3 ground-truth oracle result (tier-1/2 is surrogate or mid-fidelity)");
  if (!controlled) missing.push("controlled comparison");
  if (!replicated) missing.push("independent replication");
  if (!preRegistered) missing.push("pre-registration");
  return missing;
}

function classifyCandidate(candidate, records, proofs) {
  const proof = proofs.find((p) => p && p.candidateId === candidate.id) ?? null;
  const formalOk = !!(proof && proof.kernelChecked === true && proof.statementFormalized === true);
  const formalMissing = [];
  if (proof) {
    if (proof.kernelChecked !== true) formalMissing.push("kernel-checked proof");
    if (proof.statementFormalized !== true) formalMissing.push("formalized statement audited against intent");
  }
  const failed = records.filter((r) => r.passed === false);
  const passed = records.filter((r) => r.passed === true);
  const base = {
    candidateId: candidate.id,
    candidateScore: candidate.score ?? null,
    evidence: records.map((r) => ({
      seq: r.seq, experimentId: r.experimentId, oracleTier: r.oracleTier,
      predictedProbability: r.predictedProbability, passed: r.passed,
      controlled: r.controlled === true, replicated: r.replicated === true,
      preRegistered: r.preRegistered === true, field: r.field === true,
      recordedAt: r.recordedAt ?? null, summary: r.summary ?? null,
    })),
    formalProof: proof ? {
      kernel: proof.kernel ?? null, kernelChecked: proof.kernelChecked === true,
      statementFormalized: proof.statementFormalized === true, proofHash: proof.proofHash ?? null,
      theorem: proof.theorem ?? null,
    } : null,
  };

  if (failed.length > 0) {
    return {
      ...base,
      status: "refuted",
      verified: false,
      method: "external-oracle",
      missing: [],
      statement: "REFUTED by external oracle: " + failed.length + " failed/refuted outcome(s) for "
        + candidate.id + "; routed to Learn and archived in the negative-data ledger.",
    };
  }
  if (formalOk) {
    return {
      ...base,
      status: "oracle-verified",
      verified: true,
      method: "kernel-checked-formal-proof",
      confidenceTier: "oracle_verified",
      missing: [],
      scope: "machine-checked proof within the stated logic and assumptions",
      statement: "Formally verified: kernel-checked proof for " + candidate.id + " within its stated logic; this is not empirical proof of the physical world.",
    };
  }
  if (passed.length > 0) {
    const complete = passed.some((r) => Number(r.oracleTier) >= 3 && r.controlled === true && r.replicated === true && r.preRegistered === true);
    if (complete) {
      const field = passed.some((r) => r.field === true && Number(r.oracleTier) >= 3 && r.controlled === true && r.replicated === true && r.preRegistered === true);
      return {
        ...base,
        status: field ? "field-verified" : "oracle-verified",
        verified: true,
        method: "external-oracle",
        confidenceTier: field ? "field_proven" : "oracle_verified",
        missing: [],
        scope: field ? "post-deployment field evidence within the registered protocol and population" : "replicated, controlled, pre-registered tier-3 result within the tested scope",
        statement: (field ? "Field-verified" : "Oracle-verified") + " for " + candidate.id + " within the registered protocol scope"
          + (field ? "." : "; generalisation beyond that scope requires new evidence."),
      };
    }
    const missing = missingOracleEvidence(passed);
    if (formalMissing.length) missing.push(...formalMissing);
    return {
      ...base,
      status: "partially-verified",
      verified: false,
      method: "external-oracle",
      missing,
      statement: "Partially verified: external outcome passed for " + candidate.id + ", but not yet at oracle-verified standard. Missing: " + missing.join(", ") + ".",
    };
  }
  const missing = proof ? formalMissing : ["external oracle outcome", "independent replication", "controlled, pre-registered protocol"];
  return {
    ...base,
    status: "pending-oracle",
    verified: false,
    method: null,
    missing,
    statement: "Pending external oracle for " + candidate.id + "; no verification claim may be made from simulation or analogy.",
  };
}

export function verifyCandidates(spec, survivors, opts = {}) {
  if (!spec || typeof spec !== "object") throw new Error("verifyCandidates requires a problem spec");
  const adapter = getFieldAdapter(spec.domain);
  const candidates = Array.isArray(survivors) ? survivors.filter((c) => c && c.id) : [];
  let program = opts.program ?? null;
  const ledger = opts.ledger ?? program?.ledger ?? null;
  if (program && ledger && program.ledger && program.ledger !== ledger) {
    throw new Error("oracleProgram.ledger must be the same ledger passed to verifyCandidates");
  }
  if (!program) {
    program = createOracleProgram({
      domain: spec.domain, problemId: spec.id,
      round: Number.isInteger(opts.round) ? opts.round : 0, ledger,
    });
  }
  if (!program.ledger) program = { ...program, ledger };

  const proofs = Array.isArray(opts.formalProofs) ? opts.formalProofs : [];
  const preRecords = program.history ?? [];
  const preClassification = new Map(candidates.map((c) => [c.id, classifyCandidate(c, preRecords.filter((r) => r.candidateId === c.id), proofs)]));
  const needVerification = candidates.filter((c) => !preClassification.get(c.id).verified);

  const robustnessById = { ...(opts.robustnessById ?? {}) };
  for (const c of candidates) {
    if (!Number.isFinite(robustnessById[c.id])) {
      robustnessById[c.id] = c.falsify?.adversarial?.robustnessScore ?? 0.6;
    }
  }
  const designed = designOracleExperiments(spec, needVerification, {
    baseUncertainty: opts.baseUncertainty, robustnessById,
  });
  const protocol = protocolFor(spec, designed, opts);
  const allowNewBatch = opts.allowNewBatch !== false;
  const batchBudget = allowNewBatch ? spec.physical_oracle?.batch_budget : 0;
  let selection = selectOracleExperiments(designed.experiments, {
    adapter, batchBudget,
    costBudget: opts.costBudget,
    tierCostUnits: spec.physical_oracle?.tierCostUnits ?? adapter.oracle.tierCostUnits,
  });
  selection = {
    ...selection,
    selected: selection.selected.map((e) => ({
      ...e, protocolId: protocol.id, protocolVersion: protocol.version,
      protocolHash: protocol.protocolHash, blinded: protocol.blinded, locked: true,
    })),
    budgetExhausted: !allowNewBatch,
  };

  const merged = [...(program.experiments ?? [])];
  const known = new Set(merged.map((e) => e.id));
  let newExperimentsAdded = 0;
  for (const e of selection.selected) {
    if (!known.has(e.id)) {
      merged.push(e);
      known.add(e.id);
      newExperimentsAdded++;
    }
  }
  program = {
    ...program, domain: spec.domain, problemId: spec.id,
    round: Number.isInteger(opts.round) ? opts.round : (program.round ?? 0),
    batchBudget: spec.physical_oracle?.batch_budget,
    experiments: merged,
  };

  const rawOutcomes = Array.isArray(opts.outcomes) ? opts.outcomes.filter((o) => o != null) : [];
  const ingestions = [];
  const rejectedOutcomes = [];
  const discrepancies = [];
  for (const raw of rawOutcomes) {
    if (typeof raw !== "object" || typeof raw.experimentId !== "string" || !raw.experimentId.trim()) {
      throw new Error("verifyCandidates outcome requires an experimentId");
    }
    const exp = (program.experiments ?? []).find((e) => e.id === raw.experimentId) ?? null;
    if (raw.protocolHash && raw.protocolHash !== protocol.protocolHash) {
      rejectedOutcomes.push({ experimentId: raw.experimentId, reason: "protocol hash mismatch" });
      discrepancies.push({
        type: "protocol-mismatch", candidateId: raw.candidateId ?? exp?.candidateId ?? null,
        experimentId: raw.experimentId, expected: protocol.protocolHash, got: raw.protocolHash,
        boundaryCondition: "protocol version-lock check",
      });
      continue;
    }
    if (raw.protocolVersion && String(raw.protocolVersion) !== protocol.version) {
      rejectedOutcomes.push({ experimentId: raw.experimentId, reason: "protocol version mismatch" });
      discrepancies.push({
        type: "protocol-mismatch", candidateId: raw.candidateId ?? exp?.candidateId ?? null,
        experimentId: raw.experimentId, expected: protocol.version, got: raw.protocolVersion,
        boundaryCondition: "protocol version-lock check",
      });
      continue;
    }
    // Fill protocol attribution from the locked protocol when the external
    // oracle returns only the experiment result.
    const normalized = {
      ...raw,
      candidateId: raw.candidateId ?? exp?.candidateId ?? null,
      oracleTier: raw.oracleTier ?? raw.tier ?? exp?.oracleTier ?? exp?.tier ?? 1,
      protocolVersion: protocol.version,
      protocolHash: protocol.protocolHash,
    };
    const res = ingestOracleOutcome(program, normalized);
    program = res.program;
    ingestions.push({
      record: res.record, negativeAppended: res.negativeAppended,
      ledgerSeq: res.ledgerEntry?.seq ?? null, statement: res.statement,
    });
    if (res.record.passed === false) {
      discrepancies.push({
        type: "verify-mismatch",
        candidateId: res.record.candidateId, experimentId: res.record.experimentId,
        predictedProbability: res.record.predictedProbability,
        observed: res.record.observed, brier: res.record.brier,
        oracleTier: res.record.oracleTier,
        boundaryCondition: "external oracle under " + protocol.id + "@" + protocol.version + (res.record.recordedAt ? " at " + res.record.recordedAt : ""),
        summary: res.record.summary ?? null,
      });
    }
  }

  const history = program.history ?? [];
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const verifications = candidates.map((c) => {
    const recs = history.filter((r) => r.candidateId === c.id);
    const classified = classifyCandidate(c, recs, proofs);
    return { ...classified, candidateId: c.id, layers: c.layers ?? null };
  });
  const byId = new Map(verifications.map((v) => [v.candidateId, v]));
  const enriched = candidates.map((c) => ({ ...c, verification: byId.get(c.id) }));
  const verifiedCandidates = enriched.filter((c) => c.verification.verified).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id));
  const refuted = verifications.filter((v) => v.status === "refuted");
  const pending = verifications.filter((v) => v.status === "pending-oracle" || v.status === "partially-verified");
  const maxEig = selection.considered?.length
    ? Math.max(...selection.considered.map((e) => Number(e.expectedInformationGain) || 0))
    : 0;
  const totalSelectedEig = selection.selected.reduce((s, e) => s + (Number(e.expectedInformationGain) || 0), 0);

  return {
    stage: "VERIFY",
    domain: spec.domain,
    adapterId: adapter.id,
    problemId: spec.id,
    externalOracleOnly: true,
    selfApprovalForbidden: true,
    protocol,
    oracle: {
      tier_1_fast_cheap: adapter.oracle.tier_1_fast_cheap,
      tier_2_mid_fidelity: adapter.oracle.tier_2_mid_fidelity,
      tier_3_ground_truth: adapter.oracle.tier_3_ground_truth,
      batch_budget: adapter.oracle.batch_budget,
    },
    candidates: enriched,
    verifications,
    byCandidate: Object.fromEntries(verifications.map((v) => [v.candidateId, v])),
    verifiedCandidates,
    verified: verifications.filter((v) => v.verified),
    refuted,
    pending,
    designed: designed.experiments,
    selection,
    allowNewBatch,
    newBatchDispatched: allowNewBatch && newExperimentsAdded > 0,
    newExperimentsAdded,
    maxExpectedInformationGain: round(maxEig, 4),
    totalSelectedExpectedInformationGain: round(totalSelectedEig, 4),
    ingestions,
    rejectedOutcomes,
    outcomesProcessed: ingestions.length,
    discrepancies,
    program,
    statement: candidates.length === 0
      ? "No falsification survivor reached Verify."
      : "Verify scheduled " + selection.selected.length + "/" + selection.budget + " experiment(s) by expected information gain (max "
        + round(maxEig, 4) + " bits) under locked " + (protocol.blinded ? "blinded " : "") + "protocol " + protocol.version
        + "; ingested " + ingestions.length + " external outcome(s); " + verifiedCandidates.length + " oracle/formal verified, "
        + pending.length + " pending, " + refuted.length + " refuted, " + rejectedOutcomes.length + " rejected by protocol lock.",
    hardLimit: VERIFY_HARD_LIMIT,
    universalHardLimit: UNIVERSAL_HARD_LIMIT,
  };
}

export default {
  VERIFY_PROTOCOL_VERSION, VERIFY_HARD_LIMIT, VERIFICATION_STATUSES, verifyCandidates,
};
