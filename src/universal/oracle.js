// Layer 6 - Active-Learning Physical Loop
// ----------------------------------------------------------------------------
// Choose experiments purely to maximise expected information gain, preferring
// boundary cases near decision thresholds. Ingest physical outcomes, update
// calibration, and archive every failed/refuted run in an append-only hash-
// chained negative-data ledger so no field repeats a dead end.

import { getFieldAdapter } from "./adapters/index.js";
import { dualUseRiskFilter } from "./dual-use.js";
import { UNIVERSAL_HARD_LIMIT } from "./formalize.js";

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function round(x, n = 4) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function deepFreeze(x) {
  if (x && typeof x === "object" && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x)) deepFreeze(v);
  }
  return x;
}

// ---------------------------------------------------------------------------
// Append-only negative-data ledger (hash-chained, no delete/update API)
// ---------------------------------------------------------------------------

const NEGATIVE_OUTCOMES = new Set(["refuted", "failed", "negative", "inconclusive"]);

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function ledgerHash(core) {
  const payload = JSON.stringify([
    core.seq, core.recordedAt, core.domain, core.problemId, core.hypothesis,
    core.outcome, core.evidenceTier, core.oracleId, core.summary, core.tags,
    core.metrics, core.notes, core.prevHash,
  ]);
  return "fnv1a:" + fnv1a(payload).toString(16).padStart(8, "0");
}

export class NegativeDataLedger {
  #entries = [];
  #lastHash = "genesis";

  constructor(findings = []) {
    if (!Array.isArray(findings)) throw new Error("NegativeDataLedger findings must be an array");
    for (const f of findings) this.append(f);
  }

  get length() { return this.#entries.length; }
  get lastHash() { return this.#lastHash; }
  get entries() { return this.#entries.map((e) => clone(e)); }

  append(finding) {
    if (!finding || typeof finding !== "object") throw new Error("negative finding must be an object");
    const hypothesis = finding.hypothesis;
    const summary = finding.summary;
    if (typeof hypothesis !== "string" || !hypothesis.trim()) throw new Error("negative finding requires a hypothesis");
    if (typeof summary !== "string" || !summary.trim()) throw new Error("negative finding requires a summary");
    const outcome = finding.outcome ?? "refuted";
    if (!NEGATIVE_OUTCOMES.has(outcome)) throw new Error("negative finding outcome must be one of " + [...NEGATIVE_OUTCOMES].join(", "));
    const tags = Array.isArray(finding.tags) ? finding.tags.map(String) : [];
    const core = {
      seq: this.#entries.length + 1,
      recordedAt: finding.recordedAt ?? null,
      domain: finding.domain ?? null,
      problemId: finding.problemId ?? null,
      hypothesis,
      outcome,
      evidenceTier: finding.evidenceTier ?? null,
      oracleId: finding.oracleId ?? null,
      summary,
      tags: [...new Set(tags)],
      metrics: finding.metrics && typeof finding.metrics === "object" ? clone(finding.metrics) : null,
      notes: finding.notes ?? null,
      prevHash: this.#lastHash,
    };
    const entry = deepFreeze({ ...core, hash: ledgerHash(core) });
    this.#entries.push(entry);
    this.#lastHash = entry.hash;
    return clone(entry);
  }

  query(filter = {}) {
    const out = this.#entries.filter((e) => {
      if (filter.domain && e.domain !== filter.domain) return false;
      if (filter.problemId && e.problemId !== filter.problemId) return false;
      if (filter.outcome && e.outcome !== filter.outcome) return false;
      if (filter.tag && !e.tags.includes(String(filter.tag))) return false;
      return true;
    });
    return out.map((e) => clone(e));
  }

  verify() {
    let prev = "genesis";
    for (let i = 0; i < this.#entries.length; i++) {
      const e = this.#entries[i];
      const core = {
        seq: e.seq, recordedAt: e.recordedAt, domain: e.domain, problemId: e.problemId, hypothesis: e.hypothesis,
        outcome: e.outcome, evidenceTier: e.evidenceTier, oracleId: e.oracleId, summary: e.summary,
        tags: e.tags, metrics: e.metrics, notes: e.notes, prevHash: e.prevHash,
      };
      if (e.seq !== i + 1 || e.prevHash !== prev || ledgerHash(core) !== e.hash) {
        return { ok: false, length: this.#entries.length, lastHash: this.#lastHash, brokenAt: i + 1 };
      }
      prev = e.hash;
    }
    return { ok: true, length: this.#entries.length, lastHash: this.#lastHash, brokenAt: null };
  }

  summary() {
    const byDomain = {};
    const byOutcome = {};
    for (const e of this.#entries) {
      const d = e.domain ?? "unattributed";
      byDomain[d] = (byDomain[d] ?? 0) + 1;
      byOutcome[e.outcome] = (byOutcome[e.outcome] ?? 0) + 1;
    }
    return {
      type: "negative-data-ledger", length: this.#entries.length, lastHash: this.#lastHash,
      byDomain, byOutcome, verified: this.verify().ok,
      rule: "Negative data is permanent and append-only: refuted/failed hypotheses remain queryable so no field repeats a dead end.",
    };
  }
}

export function createNegativeLedger(findings = []) {
  return new NegativeDataLedger(findings);
}

export function appendNegativeFinding(ledger, finding) {
  if (!ledger || typeof ledger.append !== "function") throw new Error("appendNegativeFinding requires a negative-data ledger");
  return ledger.append(finding);
}

export function queryNegativeData(ledger, filter = {}) {
  if (!ledger || typeof ledger.query !== "function") throw new Error("queryNegativeData requires a negative-data ledger");
  return ledger.query(filter);
}

export function verifyNegativeLedger(ledger) {
  if (!ledger || typeof ledger.verify !== "function") throw new Error("verifyNegativeLedger requires a negative-data ledger");
  return ledger.verify();
}

// ---------------------------------------------------------------------------
// Active learning: expected information gain
// ---------------------------------------------------------------------------

export function binaryEntropy(p) {
  if (!(p > 0 && p < 1)) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

function tierFidelity(adapter, tier) {
  const t = String(tier ?? 1);
  const fromAdapter = adapter?.oracle?.tierFidelity?.[t];
  return Number.isFinite(fromAdapter) ? fromAdapter : 1;
}

export function informationGainBreakdown(item, adapter = null) {
  if (!item || typeof item !== "object") throw new Error("experiment item must be an object");
  const predicted = Number(item.predicted);
  const threshold = Number(item.threshold);
  if (!Number.isFinite(predicted) || !Number.isFinite(threshold)) {
    throw new Error("experiment " + (item.id ?? "?") + " requires finite predicted and threshold values");
  }
  const rawUncertainty = Number(item.uncertainty ?? 0.1);
  if (!Number.isFinite(rawUncertainty) || rawUncertainty < 0) {
    throw new Error("experiment " + (item.id ?? "?") + " has invalid uncertainty");
  }
  const scale = Math.max(1e-6, rawUncertainty);
  const z = (predicted - threshold) / scale;
  const pPass = 1 / (1 + Math.exp(-clamp(z, -60, 60)));
  const boundaryProbability = binaryEntropy(pPass);
  const fidelity = Number.isFinite(Number(item.fidelity)) ? Number(item.fidelity) : tierFidelity(adapter, item.oracleTier ?? item.tier ?? 1);
  const expectedInformationGain = boundaryProbability * clamp(fidelity, 0, 1);
  return {
    experimentId: item.id ?? null,
    z: round(z, 4),
    pPass: round(pPass, 4),
    boundaryProbability: round(boundaryProbability, 4),
    fidelity: round(clamp(fidelity, 0, 1), 4),
    expectedInformationGain: round(expectedInformationGain, 4),
    boundaryCase: Math.abs(z) <= 1.5,
    tier: item.oracleTier ?? item.tier ?? 1,
  };
}

export function expectedInformationGain(item, adapter = null) {
  return informationGainBreakdown(item, adapter).expectedInformationGain;
}

export function designOracleExperiments(spec, candidates, opts = {}) {
  if (!spec) throw new Error("designOracleExperiments requires a spec");
  const adapter = getFieldAdapter(spec.domain);
  const list = Array.isArray(candidates) ? candidates : [];
  const baseUncertainty = Number.isFinite(Number(opts.baseUncertainty)) ? Number(opts.baseUncertainty) : 0.06;
  const items = [];
  for (const c of list) {
    if (!c || !c.metrics) continue;
    const primary = spec.objective_metrics?.primary ?? [];
    const anti = spec.objective_metrics?.anti_metrics ?? [];
    const weakestId = c.weakestMetric?.metric ?? primary[0]?.id;
    const p = primary.find((m) => m.id === weakestId);
    const a = anti.find((m) => m.id === weakestId);
    if (!p && !a) continue;
    const predicted = Number(c.metrics[weakestId]);
    const threshold = Number(p ? p.threshold : a.ceiling);
    if (!Number.isFinite(predicted) || !Number.isFinite(threshold)) continue;
    const robustness = opts.robustnessById?.[c.id] ?? 0.6;
    const uncertainty = round(clamp(baseUncertainty + 0.25 * (1 - robustness), 0.02, 0.35), 4);
    const item = {
      id: "exp:" + c.id + ":" + weakestId,
      candidateId: c.id,
      metricId: weakestId,
      metricLabel: p ? p.label : a.label,
      label: "Boundary test of " + weakestId + " for " + c.optionIds.join("+"),
      predicted, threshold, uncertainty, oracleTier: 1,
      oracleDescription: adapter.oracle.tier_1_fast_cheap,
      dualUseRisk: c.dualUse?.risk ?? 0,
      flags: c.dualUse?.flags ?? [],
    };
    const detail = informationGainBreakdown(item, adapter);
    items.push({ ...item, ...detail, expectedInformationGain: detail.expectedInformationGain });
  }
  items.sort((a, b) => b.expectedInformationGain - a.expectedInformationGain || a.id.localeCompare(b.id));
  return {
    domain: spec.domain,
    oracle: {
      tier_1_fast_cheap: adapter.oracle.tier_1_fast_cheap,
      tier_2_mid_fidelity: adapter.oracle.tier_2_mid_fidelity,
      tier_3_ground_truth: adapter.oracle.tier_3_ground_truth,
      batch_budget: adapter.oracle.batch_budget,
    },
    experiments: items,
    statement: "Designed " + items.length + " boundary experiment(s) for the fastest physical oracle: " + adapter.oracle.tier_1_fast_cheap + ".",
  };
}

/**
 * Select a batch of experiments by expected information gain. Dual-use items
 * that have not cleared the filter are never selected for physical execution.
 * `batchBudget` is a count; an optional `costBudget` caps tier cost units too.
 */
export function selectOracleExperiments(items, opts = {}) {
  if (!Array.isArray(items)) throw new Error("selectOracleExperiments requires an array of experiments");
  const adapter = opts.adapter ?? null;
  const budgetRaw = opts.batchBudget ?? adapter?.oracle?.batch_budget ?? items.length;
  const budget = Number.isFinite(Number(budgetRaw)) ? Math.max(0, Math.floor(Number(budgetRaw))) : items.length;
  const costBudget = Number.isFinite(Number(opts.costBudget)) ? Number(opts.costBudget) : Infinity;
  const costTable = opts.tierCostUnits ?? adapter?.oracle?.tierCostUnits ?? { 1: 1, 2: 4, 3: 20 };

  const enriched = items.map((raw, i) => {
    const detail = raw.expectedInformationGain != null && raw.pPass != null && raw.boundaryProbability != null
      ? {
        experimentId: raw.id ?? null, z: raw.z, pPass: raw.pPass, boundaryProbability: raw.boundaryProbability,
        fidelity: raw.fidelity, expectedInformationGain: raw.expectedInformationGain,
        boundaryCase: !!raw.boundaryCase, tier: raw.oracleTier ?? raw.tier ?? 1,
      }
      : informationGainBreakdown(raw, adapter);
    const tier = Number(raw.oracleTier ?? raw.tier ?? 1);
    const costUnits = Number.isFinite(Number(raw.costUnits)) ? Number(raw.costUnits) : Number(costTable[tier] ?? tier);
    const dualUse = dualUseRiskFilter({ dualUseRisk: raw.dualUseRisk ?? 0, flags: raw.flags ?? [] });
    const blockedByDualUse = !dualUse.cleared;
    return {
      ...raw, ...detail, id: raw.id ?? "experiment-" + (i + 1), tier, costUnits, dualUse, blockedByDualUse,
      eligible: !blockedByDualUse,
    };
  });

  const eligible = enriched
    .filter((e) => e.eligible)
    .sort((a, b) => b.expectedInformationGain - a.expectedInformationGain || a.costUnits - b.costUnits || a.id.localeCompare(b.id));
  const selected = [];
  const skippedForCost = [];
  let totalCostUnits = 0;
  for (const e of eligible) {
    if (selected.length >= budget) break;
    if (totalCostUnits + e.costUnits > costBudget) { skippedForCost.push(e.id); continue; }
    selected.push({ ...e, rank: selected.length + 1 });
    totalCostUnits += e.costUnits;
  }
  const blocked = enriched.filter((e) => e.blockedByDualUse);
  return {
    budget,
    budgetUnit: "experiments",
    costBudget: Number.isFinite(costBudget) ? costBudget : null,
    considered: enriched,
    eligibleCount: eligible.length,
    selected,
    selectedIds: selected.map((e) => e.id),
    blockedByDualUse: blocked.map((e) => ({ id: e.id, risk: e.dualUse.risk, summary: e.dualUse.summary })),
    skippedForCost,
    totalCostUnits,
    statement: "Selected " + selected.length + "/" + budget + " experiment(s) by expected information gain; "
      + blocked.length + " blocked by the dual-use gate; " + skippedForCost.length + " skipped for cost budget.",
  };
}

// ---------------------------------------------------------------------------
// Program state + outcome ingestion
// ---------------------------------------------------------------------------

export function createOracleProgram(opts = {}) {
  const adapter = getFieldAdapter(opts.domain ?? opts.adapter ?? "medicine");
  const ledger = opts.ledger ?? createNegativeLedger();
  if (!ledger || typeof ledger.append !== "function" || typeof ledger.verify !== "function") {
    throw new Error("createOracleProgram requires a negative-data ledger");
  }
  return {
    phase: "ACTIVE-LEARNING-ORACLE",
    domain: adapter.id,
    adapterId: adapter.id,
    problemId: opts.problemId ?? null,
    round: Number.isInteger(opts.round) ? opts.round : 0,
    batchBudget: adapter.oracle.batch_budget,
    uncertaintyScale: 1,
    experiments: [],
    history: [],
    calibration: {
      n: 0, brierSum: 0, brierScore: null, predictedSum: 0, observedSum: 0,
      meanPredicted: null, meanObserved: null, confirmed: 0, refuted: 0,
    },
    ledger,
    hardLimit: UNIVERSAL_HARD_LIMIT,
  };
}

export function ingestOracleOutcome(program, outcome) {
  if (!program || typeof program !== "object") throw new Error("ingestOracleOutcome requires an oracle program");
  if (!outcome || typeof outcome !== "object") throw new Error("ingestOracleOutcome requires an outcome object");
  const experimentId = outcome.experimentId;
  if (typeof experimentId !== "string" || !experimentId.trim()) {
    throw new Error("outcome.experimentId is required");
  }
  let passed = outcome.passed;
  if (typeof passed !== "boolean") {
    if (typeof outcome.outcome === "string") passed = outcome.outcome === "passed" || outcome.outcome === "confirmed";
    else if (outcome.refuted === true) passed = false;
  }
  if (typeof passed !== "boolean") throw new Error("outcome.passed must be boolean");
  if (outcome.refuted === true) passed = false;
  const programExperiments = Array.isArray(program.experiments) ? program.experiments : [];
  const exp = programExperiments.find((e) => e.id === experimentId) ?? null;
  const expMeta = outcome.experiment ?? exp ?? null;
  const pRaw = outcome.predictedProbability ?? expMeta?.pPass ?? expMeta?.expectedInformationGain;
  let predictedProbability = Number(pRaw);
  if (!Number.isFinite(predictedProbability)) predictedProbability = 0.5;
  predictedProbability = clamp(predictedProbability, 0.001, 0.999);

  const actual = passed ? 1 : 0;
  const brier = (predictedProbability - actual) ** 2;
  const surpriseBits = passed ? -Math.log2(predictedProbability) : -Math.log2(1 - predictedProbability);
  const refuted = passed === false || outcome.refuted === true;
  const prevCal = program.calibration ?? { n: 0, brierSum: 0, predictedSum: 0, observedSum: 0, confirmed: 0, refuted: 0 };
  const n = (prevCal.n ?? 0) + 1;
  const brierSum = (prevCal.brierSum ?? 0) + brier;
  const predictedSum = (prevCal.predictedSum ?? 0) + predictedProbability;
  const observedSum = (prevCal.observedSum ?? 0) + actual;
  const calibration = {
    n,
    brierSum: round(brierSum, 6),
    brierScore: round(brierSum / n, 4),
    predictedSum: round(predictedSum, 6),
    observedSum,
    meanPredicted: round(predictedSum / n, 4),
    meanObserved: round(observedSum / n, 4),
    confirmed: (prevCal.confirmed ?? 0) + (passed ? 1 : 0),
    refuted: (prevCal.refuted ?? 0) + (refuted ? 1 : 0),
  };
  const prevScale = Number.isFinite(Number(program.uncertaintyScale)) ? Number(program.uncertaintyScale) : 1;
  const uncertaintyScale = round(clamp(prevScale * (1 + 0.35 * (brier - 0.25)), 0.5, 2.0), 4);
  const record = {
    seq: (program.history?.length ?? 0) + 1,
    experimentId,
    candidateId: outcome.candidateId ?? expMeta?.candidateId ?? null,
    oracleTier: outcome.oracleTier ?? expMeta?.oracleTier ?? expMeta?.tier ?? null,
    predictedProbability: round(predictedProbability, 4),
    actual,
    passed,
    refuted,
    brier: round(brier, 4),
    surpriseBits: round(surpriseBits, 3),
    observed: outcome.observed ?? null,
    notes: outcome.notes ?? null,
    recordedAt: outcome.recordedAt ?? null,
    // External-oracle provenance needed to classify verification confidence.
    replicated: outcome.replicated === true,
    controlled: outcome.controlled === true,
    preRegistered: outcome.preRegistered === true,
    field: outcome.field === true || outcome.postDeployment === true,
    protocolVersion: outcome.protocolVersion ?? null,
    protocolHash: outcome.protocolHash ?? null,
    summary: outcome.summary ?? null,
  };

  let ledgerEntry = null;
  const ledger = program.ledger;
  if (refuted) {
    if (!ledger || typeof ledger.append !== "function") throw new Error("program has no negative-data ledger to archive the failed run");
    const detail = outcome.summary
      ?? ("Physical oracle run " + experimentId + " failed/refuted (predicted pass probability " + record.predictedProbability + ", observed " + (outcome.observed ?? "fail") + ").");
    ledgerEntry = ledger.append({
      recordedAt: outcome.recordedAt ?? null,
      domain: outcome.domain ?? program.domain ?? null,
      problemId: outcome.problemId ?? program.problemId ?? null,
      hypothesis: outcome.hypothesis ?? ("Experiment " + experimentId + " passes its decision threshold."),
      outcome: outcome.refuted === true ? "refuted" : "failed",
      evidenceTier: outcome.evidenceTier ?? (outcome.oracleTier != null ? "oracle-tier-" + outcome.oracleTier : "physical-oracle"),
      oracleId: outcome.oracleId ?? expMeta?.id ?? experimentId,
      summary: detail,
      tags: [...new Set([
        ...(outcome.tags ?? []), "oracle-failure",
        ...(record.candidateId ? ["candidate:" + record.candidateId] : []),
        ...(program.domain ? [program.domain] : []),
      ])],
      metrics: outcome.metrics ?? null,
      notes: outcome.notes ?? null,
    });
  }

  const nextProgram = {
    ...program,
    experiments: programExperiments,
    history: [...(program.history ?? []), record],
    calibration,
    uncertaintyScale,
    lastOutcome: record,
  };
  return {
    program: nextProgram,
    record,
    negativeAppended: !!ledgerEntry,
    ledgerEntry,
    statement: "Ingested oracle outcome for " + experimentId + ": " + (passed ? "confirmed" : "failed/refuted")
      + " (Brier " + record.brier + "); calibration n=" + calibration.n + ", Brier score " + calibration.brierScore + ", uncertainty scale " + uncertaintyScale + "."
      + (refuted ? " Negative data archived append-only at seq " + ledgerEntry.seq + "." : ""),
  };
}

export function oracleProgramSummary(program) {
  if (!program) return null;
  return {
    domain: program.domain,
    problemId: program.problemId,
    round: program.round,
    batchBudget: program.batchBudget,
    uncertaintyScale: program.uncertaintyScale,
    calibration: program.calibration,
    experimentsPlanned: program.experiments?.length ?? 0,
    outcomesIngested: program.history?.length ?? 0,
    negativeData: program.ledger?.summary ? program.ledger.summary() : null,
    hardLimit: program.hardLimit,
  };
}

export default {
  NegativeDataLedger, createNegativeLedger, appendNegativeFinding, queryNegativeData, verifyNegativeLedger,
  binaryEntropy, informationGainBreakdown, expectedInformationGain, designOracleExperiments,
  selectOracleExperiments, createOracleProgram, ingestOracleOutcome, oracleProgramSummary,
};
