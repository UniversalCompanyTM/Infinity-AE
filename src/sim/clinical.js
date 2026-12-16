// Simulation Phase — Phase 5 virtual clinical trials, active learning / RL
// policy, prospective validation ledger and wet-lab proposals.
// ----------------------------------------------------------------------------
// The mortality of in-silico medicine is over-claiming. This module makes the
// limits explicit:
//   - predictions are registered in a PROSPECTIVE ledger before testing;
//   - virtual trials run on 7 independent world-copies and report variability,
//     subgroup equity, safety and statistical power — never a single number;
//   - active learning proposes the most informative wet-lab experiment next;
//   - wet-lab feedback recalibrates exposure, efficacy and toxicity before the
//     next round, and updates the UCB policy over design strategies.
//
// Nothing here claims that simulation is biology. The loop is designed to
// shrink the wet-lab bottleneck by choosing better experiments, not to bypass
// physical reality.

import { buildWorldCopy, WORLD_COPIES } from "../population.js";
import { mulberry32 } from "../rng.js";
import { DESIGN_STRATEGIES, STRATEGY_LABELS } from "./chemistry.js";

function clamp(x, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, x));
}
function clamp01(x) {
  return clamp(x, 0, 1);
}
function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function deepClone(x) {
  return JSON.parse(JSON.stringify(x));
}
function ln(x) {
  return Math.log(x);
}

// ===========================================================================
// 1. DESIGN-STRATEGY POLICY (UCB1 bandit over craft axes; not a neural net)
// ===========================================================================

export function createPolicy(seed = 0) {
  const strategies = {};
  for (const s of DESIGN_STRATEGIES) strategies[s] = { pulls: 0, rewardSum: 0 };
  return { algorithm: "UCB1", exploration: 0.7, seed, totalPulls: 0, strategies };
}

function ensurePolicy(policy) {
  if (policy && policy.strategies) return policy;
  return createPolicy(policy?.seed ?? 0);
}

/** Choose a design strategy via UCB1. Unpulled arms are tried first. */
export function selectStrategy(policyInput, strategies = DESIGN_STRATEGIES) {
  const policy = ensurePolicy(policyInput);
  const start = policy.totalPulls % strategies.length;
  for (let k = 0; k < strategies.length; k++) {
    const s = strategies[(start + k) % strategies.length];
    if ((policy.strategies[s]?.pulls ?? 0) === 0) return s;
  }
  let best = strategies[0];
  let bestScore = -Infinity;
  const total = Math.max(1, policy.totalPulls);
  for (const s of strategies) {
    const arm = policy.strategies[s] ?? { pulls: 0, rewardSum: 0 };
    const mean = arm.pulls > 0 ? arm.rewardSum / arm.pulls : 0;
    const score = mean + (policy.exploration ?? 0.7) * Math.sqrt(ln(total) / arm.pulls);
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return best;
}

/** Record a reward in [0,1] for a selected strategy. Returns a new policy. */
export function updatePolicy(policyInput, strategy, reward) {
  const policy = deepClone(ensurePolicy(policyInput));
  if (!policy.strategies[strategy]) policy.strategies[strategy] = { pulls: 0, rewardSum: 0 };
  policy.strategies[strategy].pulls++;
  policy.strategies[strategy].rewardSum += clamp01(reward);
  policy.totalPulls++;
  return policy;
}

export function summarizePolicy(policyInput) {
  const policy = ensurePolicy(policyInput);
  const rows = Object.entries(policy.strategies).map(([name, arm]) => ({
    strategy: name,
    label: STRATEGY_LABELS[name] ?? name,
    pulls: arm.pulls,
    meanReward: arm.pulls ? round(arm.rewardSum / arm.pulls, 3) : 0,
  }));
  rows.sort((a, b) => b.meanReward - a.meanReward || b.pulls - a.pulls);
  return { algorithm: policy.algorithm ?? "UCB1", totalPulls: policy.totalPulls, strategies: rows };
}

// ===========================================================================
// 2. VIRTUAL CLINICAL TRIAL (7 world-copies, subgroup variability, power)
// ===========================================================================

function erf(x) {
  const sign = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return sign * y;
}
function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}
function twoProportionPower(p1, p2, n) {
  if (n <= 0) return 0;
  const diff = Math.abs(p1 - p2);
  if (diff < 1e-9) return 0.05;
  const se = Math.sqrt(Math.max(1e-9, p1 * (1 - p1) + p2 * (1 - p2)));
  const z = (diff * Math.sqrt(n)) / se - 1.96;
  return clamp01(normalCdf(z));
}
function requiredN80(p1, p2) {
  const diff = Math.abs(p1 - p2);
  if (diff < 0.01) return 5000;
  const se2 = Math.max(1e-4, p1 * (1 - p1) + p2 * (1 - p2));
  const n = Math.ceil(((1.96 + 0.8416) ** 2 * se2) / (diff * diff));
  return Math.max(8, Math.min(5000, n));
}

const AGE_FACTOR = { "0-14": 0.96, "15-29": 1.0, "30-49": 1.01, "50-64": 0.99, "65+": 0.94 };

/**
 * Run a virtual trial for a simulated candidate across 7 independent copies
 * of a virtual population. Every character is treated individually: age,
 * adherence, healthcare access, comorbidity and random PK/PD variability
 * change both the probability of cure and the probability of an adverse event.
 */
export function runVirtualTrial(candidate, contract, domain, opts = {}) {
  const n = opts.populationN ?? 120;
  const seed = hashString(`${contract.id}:${candidate.id}:${opts.seed ?? 0}:trial`);
  const pd = candidate.pkpd.pd;
  const admet = candidate.admet;
  const regimen = candidate.pkpd.regimen;
  const baseCure = clamp01(pd.sterileCureProbability);
  const toxRisk = clamp01(admet.toxicity.overallRisk);
  const sensitive = /three-day|seven-day|oral-course/.test(contract.dosing?.timingId + " " + contract.dosing?.route);
  const endpointIsSafety = /safety/i.test(contract.endpoint?.id ?? "");
  const endpointIsPrevention = /protection|immunity|transmission|prevention/i.test(contract.endpoint?.id ?? "");
  const copies = [];

  for (let w = 0; w < WORLD_COPIES; w++) {
    const world = buildWorldCopy(n, { seed, worldIndex: w });
    const rng = mulberry32((seed ^ ((w + 1) * 0x9e3779b1)) >>> 0 || 1);
    let success = 0;
    let seriousAE = 0;
    let anyAE = 0;
    let resistantBreak = 0;
    const byClimate = {};
    const byEnvironment = {};
    const byAge = {};

    for (const ch of world) {
      const ageF = AGE_FACTOR[ch.age] ?? 1.0;
      const adherence = ch.behavior?.adherence ?? 0.8;
      const healthcare = ch.healthcare ?? 0.5;
      const comorb = ch.comorbidity === "hypo" ? 0.96 : ch.comorbidity === "hyper" ? 1.01 : 1.0;
      const adhereFactor = sensitive ? (0.86 + 0.14 * adherence) : (0.97 + 0.03 * adherence);
      const accessFactor = 0.96 + 0.04 * healthcare;
      const charmFactor = endpointIsPrevention
        ? 0.96 + 0.06 * (1 - (ch.susceptibility ?? 0.5))
        : 1.0;
      // Deterministic lognormal-like variability per character (noise from rng stream).
      const u1 = Math.max(1e-6, rng());
      const u2 = rng();
      const gauss = Math.sqrt(-2 * ln(u1)) * Math.cos(2 * Math.PI * u2);
      const variability = clamp(Math.exp(0.1 * gauss), 0.62, 1.4);
      const p = clamp01(baseCure * ageF * adhereFactor * accessFactor * comorb * charmFactor * variability);
      const isSuccess = endpointIsSafety ? true : rng() < p;
      if (isSuccess) success++;

      // Safety: overall toxicity risk scaled to a serious-AE probability.
      const vuln = (ch.age === "65+" || ch.age === "0-14") ? 1.25 : ch.comorbidity === "hypo" ? 1.2 : 1.0;
      const pAE = clamp01(toxRisk * 0.28 * vuln);
      const aeDraw = rng();
      if (aeDraw < pAE) { seriousAE++; anyAE++; }
      else if (aeDraw < pAE + toxRisk * 0.36) anyAE++;

      if (!isSuccess && (pd.resistanceSelected || (pd.resistantFractionEnd ?? 0) > 0.01)) resistantBreak++;

      const add = (bucket, key) => {
        const b = (bucket[key] ??= { n: 0, success: 0, ae: 0 });
        b.n++; if (isSuccess) b.success++; if (aeDraw < pAE) b.ae++;
      };
      add(byClimate, ch.climate ?? "unknown");
      add(byEnvironment, ch.environment ?? "unknown");
      add(byAge, ch.age ?? "unknown");
    }

    const summarize = (bucket) => Object.fromEntries(Object.entries(bucket).map(([k, v]) => [k, {
      n: v.n,
      successRate: round(v.success / v.n, 4),
      seriousAERate: round(v.ae / v.n, 4),
    }]));
    copies.push({
      worldIndex: w,
      n: world.length,
      successRate: round(success / world.length, 4),
      seriousAERate: round(seriousAE / world.length, 4),
      anyAERate: round(anyAE / world.length, 4),
      resistantBreakthroughRate: round(resistantBreak / world.length, 4),
      byClimate: summarize(byClimate),
      byEnvironment: summarize(byEnvironment),
      byAge: summarize(byAge),
    });
  }

  const means = copies.map((c) => c.successRate);
  const overallMean = means.reduce((a, b) => a + b, 0) / WORLD_COPIES;
  const minCopy = Math.min(...means);
  const maxCopy = Math.max(...means);
  const copyRange = round(maxCopy - minCopy, 4);
  const consistent = copyRange <= (contract.consistencyTolerance ?? 0.04) + 1e-9;
  const seriousAERate = round(copies.reduce((a, c) => a + c.seriousAERate, 0) / WORLD_COPIES, 4);
  const anyAERate = round(copies.reduce((a, c) => a + c.anyAERate, 0) / WORLD_COPIES, 4);
  const resistantBreakthroughRate = round(copies.reduce((a, c) => a + c.resistantBreakthroughRate, 0) / WORLD_COPIES, 4);

  // Pooled subgroups across all copies (for equity analysis).
  const pooled = (key) => {
    const acc = {};
    for (const c of copies) {
      for (const [k, v] of Object.entries(c[key])) {
        const b = (acc[k] ??= { n: 0, success: 0, ae: 0 });
        b.n += v.n; b.success += v.successRate * v.n; b.ae += v.seriousAERate * v.n;
      }
    }
    return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, {
      n: v.n, successRate: round(v.success / v.n, 4), seriousAERate: round(v.ae / v.n, 4),
    }]));
  };
  const subgroups = {
    climate: pooled("byClimate"),
    environment: pooled("byEnvironment"),
    age: pooled("byAge"),
  };
  const climateRates = Object.values(subgroups.climate).map((x) => x.successRate);
  const subgroupMin = round(Math.min(...climateRates), 4);
  const subgroupMax = round(Math.max(...climateRates), 4);
  const equityGap = round(subgroupMax - subgroupMin, 4);

  const controlRate = contract.controlRate ?? 0.5;
  const powerAtN = round(twoProportionPower(overallMean, controlRate, n), 3);
  const requiredN = requiredN80(overallMean, controlRate);
  const efficacyTarget = contract.efficacyTarget ?? 0.9;
  const safetyMaxAE = contract.safetyMaxAE ?? 0.1;
  const primaryEndpointMet = overallMean >= efficacyTarget - 1e-9;
  const safetyPass = seriousAERate <= safetyMaxAE + 1e-9;
  const consistencyPass = consistent;
  const equityPass = subgroupMin >= Math.max(0, efficacyTarget - 0.08) - 1e-9;
  const endpointMet = endpointIsSafety ? safetyPass : primaryEndpointMet;
  const verdict = endpointMet && safetyPass && consistencyPass && equityPass
    ? "pass"
    : endpointMet ? "borderline" : "fail";

  return {
    method: "virtual trial across 7 independent world-copies with per-character covariates + safety draws",
    endpoint: contract.endpoint?.id ?? "primary",
    endpointLabel: contract.endpoint?.label ?? "primary endpoint",
    populationPerCopy: n,
    worldCopies: WORLD_COPIES,
    totalCharacters: n * WORLD_COPIES,
    copies,
    meanCureRate: round(overallMean, 4),
    minCopyRate: round(minCopy, 4),
    maxCopyRate: round(maxCopy, 4),
    copyRange,
    consistentAcrossCopies: consistent,
    seriousAERate,
    anyAERate,
    resistantBreakthroughRate,
    subgroups,
    subgroupMin,
    subgroupMax,
    equityGap,
    controlRate,
    effectDelta: round(overallMean - controlRate, 4),
    power: { atSampleSizePerArm: n, power: powerAtN, alpha: 0.05, requiredNPerArmFor80Power: requiredN },
    thresholds: { efficacyTarget, safetyMaxAE, consistencyTolerance: contract.consistencyTolerance ?? 0.04, subgroupFloor: Math.max(0, efficacyTarget - 0.08) },
    checks: { primaryEndpointMet, safetyPass, consistencyPass, equityPass, endpointMet },
    verdict,
  };
}

// ===========================================================================
// 3. PROSPECTIVE VALIDATION LEDGER + WET-LAB FEEDBACK LOOP
// ===========================================================================

export function createCalibration() {
  return { efficacy: 1, toxicity: 1, exposure: 1, samples: 0 };
}

export function createProgramState(domainId = "human-malaria") {
  return {
    version: 1,
    domainId,
    rounds: 0,
    policy: createPolicy(0),
    calibration: createCalibration(),
    ledger: [],
    wetLabHistory: [],
    roundSummaries: [],
  };
}

function normalizeState(stateInput, domainId) {
  const input = stateInput?.state && typeof stateInput.state === "object" ? stateInput.state : stateInput;
  const base = createProgramState(domainId);
  if (!input || typeof input !== "object") return base;
  return {
    version: 1,
    domainId: input.domainId ?? domainId,
    rounds: input.rounds ?? 0,
    policy: input.policy?.strategies ? input.policy : createPolicy(input.policy?.seed ?? 0),
    calibration: { ...base.calibration, ...(input.calibration ?? {}) },
    ledger: Array.isArray(input.ledger) ? input.ledger : [],
    wetLabHistory: Array.isArray(input.wetLabHistory) ? input.wetLabHistory : [],
    roundSummaries: Array.isArray(input.roundSummaries) ? input.roundSummaries : [],
  };
}

export { normalizeState };

/** Build a prospective prediction entry (registered before wet-lab testing). */
export function makePredictionEntry(candidate, trial, contract, round = 0) {
  const id = `pred:${contract.id}:${candidate.id}:r${round}`;
  return {
    id,
    candidateId: candidate.id,
    moleculeName: candidate.molecule?.name ?? candidate.name,
    strategy: candidate.molecule?.strategy ?? candidate.strategy ?? "reference",
    scaffold: candidate.molecule?.scaffold ?? null,
    round,
    domainId: contract.domainId,
    targetId: contract.target?.id ?? null,
    endpoint: contract.endpoint?.label ?? "primary",
    prediction: {
      primaryCureRate: trial.meanCureRate,
      seriousAERate: trial.seriousAERate,
      anyAERate: trial.anyAERate,
      admetToxicityRisk: candidate.admet?.toxicity?.overallRisk ?? null,
      exposureAucFreeMgLh: candidate.pkpd?.metrics?.aucFreeMgLh ?? null,
      exposureCmaxFreeMgL: candidate.pkpd?.metrics?.cmaxFreeMgL ?? null,
      pdFinalLog10: candidate.pkpd?.pd?.finalLog10 ?? null,
      resistantBreakthroughRate: trial.resistantBreakthroughRate,
    },
    uncertainty: {
      trialRange: trial.copyRange,
      admet: candidate.admet?.uncertainty ?? null,
      dockingPoseConfidence: candidate.docking?.poseConfidence ?? null,
    },
    threshold: trial.thresholds,
    status: "pending",
    actual: null,
    scoring: null,
    registeredBeforeTest: true,
  };
}

/**
 * Ingest wet-lab / field / cell results. Returns a NEW program state with:
 *   - calibration factors updated (exposure, efficacy, toxicity),
 *   - prospective ledger entries scored (supported / partial / refuted),
 *   - UCB design-strategy policy updated with the observed reward,
 *   - wet-lab history appended for multi-modal ingestion next round.
 */
export function ingestWetLabResults(stateInput, results = [], opts = {}) {
  const state = deepClone(normalizeState(stateInput));
  const list = Array.isArray(results) ? results : results ? [results] : [];
  const learningRate = opts.learningRate ?? 0.5;
  const cal = state.calibration;
  const policyRewards = [];

  for (const r of list) {
    const candidateId = r.candidateId ?? r.compoundId ?? r.id;
    const endpoint = r.endpoint ?? "primary";
    const observed = Number(r.value);
    if (!Number.isFinite(observed)) continue;
    // Prefer the still-pending entry; otherwise match the already-scored entry
    // so additional endpoints (exposure, safety, ...) can be scored against the
    // same registered prediction.
    const pendingIdx = state.ledger.findIndex((e) => e.candidateId === candidateId && e.status === "pending");
    const idx = pendingIdx >= 0 ? pendingIdx : state.ledger.findIndex((e) => e.candidateId === candidateId);
    let entry = idx >= 0 ? state.ledger[idx] : null;
    let predictedValue = null;
    let calibrationKey = null;

    if (entry) {
      const p = entry.prediction;
      if (endpoint === "primary" || endpoint === "cure" || endpoint === "efficacy") { predictedValue = p.primaryCureRate; calibrationKey = "efficacy"; }
      else if (endpoint === "safety" || endpoint === "seriousAE") { predictedValue = p.seriousAERate; calibrationKey = "toxicity"; }
      else if (endpoint === "toxicity" || endpoint === "admet-toxicity") { predictedValue = p.admetToxicityRisk; calibrationKey = "toxicity"; }
      else if (endpoint === "exposure" || endpoint === "auc" || endpoint === "pk") { predictedValue = p.exposureAucFreeMgLh; calibrationKey = "exposure"; }
      else if (endpoint === "cmax") { predictedValue = p.exposureCmaxFreeMgL; calibrationKey = "exposure"; }
      else if (endpoint === "pd-clearance") { predictedValue = p.pdFinalLog10; calibrationKey = null; }
    }

    const t = r.tolerance ?? opts.tolerance ?? null;
    let scoring = null;
    if (entry && predictedValue != null) {
      const err = observed - predictedValue;
      const relErr = Math.abs(predictedValue) > 1e-12 ? err / Math.abs(predictedValue) : (err === 0 ? 0 : 1);
      const absTol = t ? (t.abs ?? t) : 0.2;
      const relTol = t && typeof t === "object" && t.rel != null ? t.rel : 0.35;
      const toleranceUsed = r.tolerance?.mode === "relative" ? relTol * Math.max(1e-9, Math.abs(predictedValue)) : absTol;
      const within = Math.abs(err) <= toleranceUsed;
      const status = within ? "supported" : Math.abs(err) <= toleranceUsed * 2 ? "partial" : "refuted";
      scoring = {
        endpoint, observed: round(observed, 4), predicted: round(predictedValue, 4),
        error: round(err, 4), relativeError: round(relErr, 4),
        toleranceUsed, withinTolerance: within, status,
        assay: r.assay ?? null, unit: r.unit ?? null,
      };
      entry.actual = { endpoint, value: observed, unit: r.unit ?? null, assay: r.assay ?? null, source: r.source ?? null, round: r.round ?? state.rounds };
      entry.scorings = { ...(entry.scorings ?? {}), [endpoint]: scoring };
      entry.scoring = scoring;
      const statuses = Object.values(entry.scorings).map((s) => s.status);
      entry.status = statuses.includes("refuted") ? "refuted" : statuses.includes("partial") ? "partial" : "supported";
      if (r.assay || r.source) {
        entry.actual.evidence = { assay: r.assay ?? null, conditions: r.conditions ?? null, source: r.source ?? null };
      }
    } else {
      scoring = {
        endpoint, observed: round(observed, 4), predicted: null, error: null, relativeError: null,
        toleranceUsed: null, withinTolerance: null, status: "unmatched", assay: r.assay ?? null, unit: r.unit ?? null,
      };
    }

    // Calibration update: partial log-scale correction of the ratio obs/pred.
    if (entry && predictedValue != null && calibrationKey && Math.abs(predictedValue) > 1e-9 && observed >= 0) {
      const ratio = clamp(observed / Math.max(1e-9, predictedValue), 0.15, 6);
      const prev = cal[calibrationKey] ?? 1;
      const updated = clamp(prev * Math.exp(learningRate * Math.log(ratio)), 0.5, 1.9);
      cal[calibrationKey] = round(updated, 4);
    }
    cal.samples = (cal.samples ?? 0) + 1;

    // Policy feedback: supported increases the strategy's reward, refuted lowers it.
    if (entry?.strategy) {
      const reward = scoring.status === "supported" ? 0.85 : scoring.status === "partial" ? 0.5 : scoring.status === "refuted" ? 0.15 : 0.5;
      policyRewards.push({ strategy: entry.strategy, reward });
    }

    state.wetLabHistory.push({
      candidateId, endpoint, value: observed, unit: r.unit ?? null, assay: r.assay ?? null,
      conditions: r.conditions ?? null, source: r.source ?? null, round: r.round ?? state.rounds,
      status: scoring.status, predictionId: entry?.id ?? null,
      error: scoring.error, relativeError: scoring.relativeError,
    });
  }

  for (const pr of policyRewards) state.policy = updatePolicy(state.policy, pr.strategy, pr.reward);
  state.calibration = cal;
  return state;
}

export function calibrationSummary(stateInput) {
  const state = normalizeState(stateInput);
  const scored = state.ledger.filter((e) => e.status && e.status !== "pending" && e.scoring);
  const byStatus = { supported: 0, partial: 0, refuted: 0 };
  for (const e of scored) byStatus[e.status] = (byStatus[e.status] ?? 0) + 1;
  const absRel = scored.map((e) => Math.abs(e.scoring.relativeError ?? 0)).filter((x) => Number.isFinite(x));
  return {
    calibration: state.calibration,
    ledger: {
      total: state.ledger.length,
      pending: state.ledger.filter((e) => e.status === "pending").length,
      scored: scored.length,
      byStatus,
      meanAbsRelativeError: absRel.length ? round(absRel.reduce((a, b) => a + b, 0) / absRel.length, 4) : null,
    },
  };
}

// ===========================================================================
// 4. ACTIVE LEARNING + WET-LAB PROPOSALS (human-in-the-loop)
// ===========================================================================

function binaryEntropy(p) {
  const x = clamp(p, 1e-9, 1 - 1e-9);
  return -(x * Math.log2(x) + (1 - x) * Math.log2(1 - x));
}

/**
 * Rank candidate experiments by expected information gain × feasibility and
 * build synthesis + assay proposals. These are proposals for human approval,
 * not automatic pipetting commands.
 */
export function proposeWetLabExperiments(candidates, domain, opts = {}) {
  const maxExperiments = opts.maxExperiments ?? 4;
  const policy = ensurePolicy(opts.policy);
  const scored = candidates
    .filter((c) => c && c.molecule && c.reaction && c.docking && c.admet && c.pkpd && c.trial)
    .map((c) => {
      const trial = c.trial;
      const p = trial.meanCureRate;
      const entropy = binaryEntropy(p) / 1; // 0..1
      const unc = clamp01((c.admet.uncertainty ?? 0.3) * 0.6 + (trial.copyRange ?? 0) * 2.5 + (1 - (c.docking.poseConfidence ?? 0.6)) * 0.4);
      const expectedInformationGain = clamp01(0.45 * entropy + 0.4 * unc + 0.15 * (c.reaction.warnings > 0 ? 0.35 : 0.15));
      const feasibility = clamp01((c.reaction.pass ? 0.72 : 0.15) + 0.28 * (c.reaction.estimatedYield ?? 0.5));
      const cost = clamp01((c.reaction.steps ?? 4) / 8 * 0.6 + (c.reaction.costIndex ?? 0.4) * 0.4);
      const pulls = c.molecule.strategy ? (policy.strategies?.[c.molecule.strategy]?.pulls ?? 0) : 0;
      const explorationBonus = 0.08 / Math.sqrt(1 + pulls);
      const value = clamp01(0.55 * p + 0.25 * (c.mpo?.mpoScore ?? 0) + 0.2);
      const priority = round(clamp01(expectedInformationGain * feasibility * (1.15 - 0.35 * cost) + value * 0.25 + explorationBonus), 4);
      return { candidate: c, expectedInformationGain: round(expectedInformationGain, 4), feasibility: round(feasibility, 4), costProxy: round(cost, 4), priority };
    })
    .sort((a, b) => b.priority - a.priority)
    .slice(0, maxExperiments);

  const experiments = scored.map(({ candidate: c, expectedInformationGain, feasibility, costProxy, priority }, i) => {
    const assays = (domain.assays ?? []).slice(0, 3).map((a) => ({ ...a, status: "proposed" }));
    const primaryAssay = assays[0] ?? { id: "primary-assay", name: "Primary activity assay", readout: "EC50", days: 7 };
    const secondary = assays[1] ?? { id: "secondary-assay", name: "Counter-screen / ADMET assay", readout: "viability / stability", days: 10 };
    return {
      id: `wetlab:${c.id}:r${opts.round ?? 0}`,
      candidateId: c.id,
      moleculeName: c.molecule.name,
      strategy: c.molecule.strategy ?? "reference",
      scaffold: c.molecule.scaffold ?? null,
      priority,
      expectedInformationGain,
      feasibility,
      costProxy,
      synthesis: {
        route: c.reaction.route,
        steps: c.reaction.steps,
        saScore: c.reaction.saScore,
        estimatedYield: c.reaction.estimatedYield,
        warnings: c.reaction.alerts,
        status: c.reaction.pass ? "feasible-sketch" : "blocked-by-reaction-check",
      },
      assays,
      protocol: {
        primaryAssay,
        secondaryAssay: secondary,
        design: "3 biological replicates × 8-point concentration series + vehicle and positive controls",
        readout: primaryAssay.readout,
        decisionRule: `supported if observed ${c.trial.endpointLabel} is within tolerance of predicted ${(c.trial.meanCureRate * 100).toFixed(1)}% and safety within limits; refuted otherwise`,
        killCriteria: ["reaction check hard-fail", "no measurable activity at top concentration", "serious toxicity flag in primary human/animal/plant cells", "prediction refuted by >2× tolerance"],
      },
      approval: {
        humanInTheLoop: true,
        status: "proposed-awaiting-human-approval",
        requiredChecks: ["safety review", "route feasibility by chemist", "model uncertainty reviewed"],
      },
      expected: {
        primaryCureRate: c.trial.meanCureRate,
        seriousAERate: c.trial.seriousAERate,
        exposureAucFreeMgLh: c.pkpd.metrics.aucFreeMgLh,
      },
    };
  });

  return {
    method: "expected-information-gain × feasibility active learning; ranked wet-lab proposals (human-in-the-loop)",
    generatedAtRound: opts.round ?? 0,
    maxExperiments,
    totalEvaluated: candidates.length,
    experiments,
    nextBestExperiment: experiments[0] ?? null,
    humanInTheLoop: {
      enabled: true,
      statement: "Infinity Æ proposes; a human approves synthesis/testing. Every result is ingested back to recalibrate the models before the next round.",
      approvalChecklist: ["chemical safety", "route feasibility", "dose/assay ethics & welfare", "prospective ledger recorded"],
    },
  };
}

export default {
  createPolicy, selectStrategy, updatePolicy, summarizePolicy,
  runVirtualTrial, createProgramState, normalizeState, createCalibration,
  makePredictionEntry, ingestWetLabResults, calibrationSummary,
  proposeWetLabExperiments,
};
