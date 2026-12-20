// Stage 4 — Simulate: tiered-fidelity funnel
// ----------------------------------------------------------------------------
// Push structurally distinct crafted candidates through a funnel that spends
// cheap compute first and escalates only survivors:
//   Tier 1 (fast/cheap)  : deterministic baseline + floor sanity check.
//   Tier 2 (medium)      : seeded stochastic noise sweep (cohort sensitivity);
//                          survivors must clear pass-rate and baseline gates.
//   Tier 3 (heavy)       : more samples + accumulating long-horizon drift to
//                          expose tail risk; only top tier-2 survivors escalate.
// Every reported interval is an explicit distribution over deterministic
// synthetic samples — a surrogate, never field/clinical ground truth.

import { getFieldAdapter } from "./adapters/index.js";
import { scoreMetrics } from "./synthesis.js";
import { clamp, round, mulberry32, fnv1a } from "./util.js";

export const SIMULATION_TIERS = Object.freeze([
  Object.freeze({ tier: 1, key: "fast-cheap", label: "Tier 1 — fast surrogate sanity check", costUnits: 1, samples: 1 }),
  Object.freeze({ tier: 2, key: "medium", label: "Tier 2 — stochastic noise sweep across operating range", costUnits: 4, samples: 8 }),
  Object.freeze({ tier: 3, key: "heavy", label: "Tier 3 — high-resolution tail-risk & long-horizon drift run", costUnits: 12, samples: 32 }),
]);

export const SIMULATION_HARD_LIMIT = "Simulation tiers are deterministic surrogates and seeded synthetic sweeps. Intervals describe surrogate uncertainty only; falsification and external oracle verification remain mandatory before any real-world claim.";

export const DEFAULT_SIMULATION_SEED = "universal-sim-v1";

function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = clamp(q, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function perturbMetrics(metrics, rand, amplitude) {
  const out = {};
  for (const [k, v] of Object.entries(metrics)) {
    // Sum of three uniforms approximates a bounded noise term centred on zero.
    const noise = (rand() + rand() + rand() - 1.5) / 1.5;
    out[k] = round(clamp(v + noise * amplitude, 0.02, 0.99), 4);
  }
  return out;
}

/** Greedy diversity filter: keep structurally distinct combinations, not clones. */
export function selectDiverseCandidates(candidates, opts = {}) {
  const max = Number.isInteger(opts.max) && opts.max > 0 ? opts.max : 6;
  const pool = [...(Array.isArray(candidates) ? candidates : [])];
  const chosen = [];
  const seenOptions = new Set();
  while (chosen.length < max && pool.length > 0) {
    let bestIdx = 0;
    let bestKey = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const novelty = (c.optionIds ?? []).filter((id) => !seenOptions.has(id)).length;
      // Prefer novelty first so families are represented; score breaks ties.
      const key = novelty * 100 + (Number(c.score) || 0);
      if (key > bestKey) { bestKey = key; bestIdx = i; }
    }
    const pick = pool.splice(bestIdx, 1)[0];
    chosen.push(pick);
    for (const id of pick.optionIds ?? []) seenOptions.add(id);
  }
  return chosen;
}

function summaryStats(scores) {
  const sorted = [...scores].sort((a, b) => a - b);
  const mean = sorted.reduce((s, x) => s + x, 0) / (sorted.length || 1);
  return {
    mean: round(mean, 4),
    p05: round(quantile(sorted, 0.05), 4),
    p10: round(quantile(sorted, 0.10), 4),
    p50: round(quantile(sorted, 0.50), 4),
    p90: round(quantile(sorted, 0.90), 4),
    p95: round(quantile(sorted, 0.95), 4),
    min: round(sorted[0] ?? 0, 4),
    max: round(sorted[sorted.length - 1] ?? 0, 4),
  };
}

function simulateCandidate(spec, candidate, opts, baseline) {
  const adapter = adapterFor(spec);
  const seedStr = (opts.seed ?? DEFAULT_SIMULATION_SEED) + "|" + spec.id + "|" + candidate.id;
  const baseScore = scoreMetrics(spec, candidate.metrics);
  const tierConfig = {
    tier1: { costUnits: opts.tierCostUnits?.[1] ?? SIMULATION_TIERS[0].costUnits },
    tier2: { costUnits: opts.tierCostUnits?.[2] ?? SIMULATION_TIERS[1].costUnits, samples: opts.tier2Samples ?? SIMULATION_TIERS[1].samples },
    tier3: { costUnits: opts.tierCostUnits?.[3] ?? SIMULATION_TIERS[2].costUnits, samples: opts.tier3Samples ?? SIMULATION_TIERS[2].samples },
  };
  const noise2 = opts.tier2Noise ?? 0.045;
  const noise3 = opts.tier3Noise ?? 0.085;

  // ---- Tier 1: baseline + objective floor sanity ----
  const t1Min = Number.isFinite(opts.tier1MinScore) ? opts.tier1MinScore : baseline.score + (opts.minImprovement ?? 0.005);
  const t1Pass = baseScore.meetsFloors && baseScore.score >= t1Min;
  const tier1 = {
    costUnits: tierConfig.tier1.costUnits,
    score: baseScore.score,
    objectiveScore: baseScore.objectiveScore,
    penaltyScore: baseScore.penaltyScore,
    meetsFloors: baseScore.meetsFloors,
    floorFailures: baseScore.floorFailures,
    threshold: round(t1Min, 4),
    passed: t1Pass,
    failureMode: t1Pass ? null : (baseScore.meetsFloors
      ? "base score " + baseScore.score + " below required " + round(t1Min, 4)
      : "floor failure: " + baseScore.floorFailures.map((f) => f.metric + "=" + f.value).join(", ")),
  };
  if (!t1Pass) {
    return { candidate, tier1, tier2: null, tier3: null, passed: false, killedAt: "tier1", costUnitsUsed: tierConfig.tier1.costUnits, failureMode: tier1.failureMode, tier1Score: baseScore.score };
  }

  // ---- Tier 2: seeded noise sweep ----
  const samples2 = Math.max(2, Math.floor(tierConfig.tier2.samples));
  const scores2 = [];
  let floorsMet2 = 0;
  const rand2 = mulberry32(fnv1a(seedStr + "|tier2"));
  for (let s = 0; s < samples2; s++) {
    const m = perturbMetrics(candidate.metrics, rand2, noise2);
    const sc = scoreMetrics(spec, m);
    scores2.push(sc.score);
    if (sc.meetsFloors) floorsMet2++;
  }
  const stats2 = summaryStats(scores2);
  const passRate2 = floorsMet2 / samples2;
  const minPassRate = opts.minPassRate ?? 0.6;
  const t2Pass = stats2.mean >= baseline.score + (opts.minImprovement ?? 0.005) && passRate2 >= minPassRate;
  const uncertaintyHalfWidth = round((stats2.p90 - stats2.p10) / 2, 4);
  const tier2 = {
    costUnits: tierConfig.tier2.costUnits,
    samples: samples2,
    noiseAmplitude: noise2,
    meanScore: stats2.mean,
    p10: stats2.p10,
    p50: stats2.p50,
    p90: stats2.p90,
    interval: [stats2.p10, stats2.p90],
    uncertaintyHalfWidth,
    passRate: round(passRate2, 4),
    baseline: baseline.score,
    passed: t2Pass,
    failureMode: t2Pass ? null : (passRate2 < minPassRate
      ? "floor pass-rate " + round(passRate2, 3) + " below " + minPassRate
      : "mean score " + stats2.mean + " below baseline " + baseline.score),
  };
  if (!t2Pass) {
    return { candidate, tier1, tier2, tier3: null, passed: false, killedAt: "tier2", costUnitsUsed: tierConfig.tier1.costUnits + tierConfig.tier2.costUnits, failureMode: tier2.failureMode, tier1Score: baseScore.score };
  }

  // ---- Tier 3: more samples + accumulating long-horizon drift ----
  const samples3 = Math.max(4, Math.floor(tierConfig.tier3.samples));
  const scores3 = [];
  const rand3 = mulberry32(fnv1a(seedStr + "|tier3"));
  for (let s = 0; s < samples3; s++) {
    const drift = 1 + 0.6 * (s / Math.max(1, samples3 - 1)); // stress accumulates along the horizon
    const m = perturbMetrics(candidate.metrics, rand3, noise3 * drift);
    scores3.push(scoreMetrics(spec, m).score);
  }
  const stats3 = summaryStats(scores3);
  const tailRisk = round(clamp(1 - stats3.p05, 0, 1), 4);
  const minTailScore = opts.minTailScore ?? 0.35;
  const t3Pass = stats3.mean >= baseline.score + (opts.minImprovement ?? 0.005) && stats3.p05 >= minTailScore;
  const tier3 = {
    costUnits: tierConfig.tier3.costUnits,
    samples: samples3,
    noiseAmplitude: noise3,
    meanScore: stats3.mean,
    p05: stats3.p05,
    p50: stats3.p50,
    p95: stats3.p95,
    interval: [stats3.p05, stats3.p95],
    minScore: stats3.min,
    maxScore: stats3.max,
    tailRisk,
    minTailScore,
    passed: t3Pass,
    failureMode: t3Pass ? null : (stats3.p05 < minTailScore
      ? "tail p05 score " + stats3.p05 + " below " + minTailScore
      : "mean score " + stats3.mean + " below baseline " + baseline.score),
  };
  const costUnitsUsed = tierConfig.tier1.costUnits + tierConfig.tier2.costUnits + tierConfig.tier3.costUnits;
  return {
    candidate, tier1, tier2, tier3, passed: t3Pass,
    killedAt: t3Pass ? null : "tier3", costUnitsUsed, failureMode: tier3.failureMode, tier1Score: baseScore.score,
  };
}

function adapterFor(spec) {
  return getFieldAdapter(spec.domain);
}

/**
 * Run the tiered simulation funnel over an array of crafted candidates.
 * `candidates` may be synthesis.ranked entries; the highest-fidelity survivors
 * keep all their original fields plus a `simulation` block.
 */
export function simulateCandidates(spec, candidates, opts = {}) {
  if (!spec) throw new Error("simulateCandidates requires a problem spec");
  const adapter = adapterFor(spec);
  const baselineMetrics = opts.baselineMetrics ?? adapter.synthesis.baseline;
  const baselineScore = scoreMetrics(spec, baselineMetrics);
  const baseline = { score: baselineScore.score, meetsFloors: baselineScore.meetsFloors, metrics: { ...baselineMetrics } };

  const list = (Array.isArray(candidates) ? candidates : []).filter((c) => c && c.id && c.metrics);
  const maxTier3 = Number.isInteger(opts.maxTier3) && opts.maxTier3 > 0 ? opts.maxTier3 : 4;
  const computeBudget = Number.isFinite(opts.computeBudget) && opts.computeBudget >= 0 ? opts.computeBudget : Infinity;
  let computeUnitsUsed = 0;
  let budgetExhausted = false;

  const eliminated = [];
  const tier1Survivors = [];
  const tier2Survivors = [];
  const tier3Recipe = [];

  for (const c of list) {
    const res = simulateCandidate(spec, c, opts, baseline);
    if (computeUnitsUsed + res.costUnitsUsed > computeBudget) {
      budgetExhausted = true;
      eliminated.push({
        candidateId: c.id, stage: "budget", failure_mode: "compute budget exhausted before evaluation",
        boundary_condition: "compute budget " + computeBudget, costUnits: res.costUnitsUsed,
      });
      continue;
    }
    computeUnitsUsed += res.costUnitsUsed;
    if (!res.tier1.passed) {
      eliminated.push({
        candidateId: c.id, stage: "tier1", failure_mode: res.tier1.failureMode,
        boundary_condition: "base score " + res.tier1.score + " < required " + res.tier1.threshold,
        score: res.tier1.score, costUnits: res.costUnitsUsed,
      });
      continue;
    }
    tier1Survivors.push({ candidate: c, res });
    if (!res.tier2 || !res.tier2.passed) {
      eliminated.push({
        candidateId: c.id, stage: "tier2", failure_mode: res.tier2?.failureMode ?? "tier-2 noise sweep failed",
        boundary_condition: "pass rate " + (res.tier2?.passRate ?? 0) + "; interval " + JSON.stringify(res.tier2?.interval ?? []),
        score: res.tier2?.meanScore ?? res.tier1.score, costUnits: res.costUnitsUsed,
      });
      continue;
    }
    tier2Survivors.push({ candidate: c, res });
  }

  // Only top tier-2 survivors escalate to tier 3; add candidates in score order.
  for (const entry of tier2Survivors) tier3Recipe.push(entry);

  const tier3Survivors = [];
  for (const entry of tier3Recipe) {
    const r = entry.res;
    const wasKilledAtTier3 = r.killedAt === "tier3";
    if (tier3Survivors.length >= maxTier3 && r.tier3?.passed) {
      eliminated.push({
        candidateId: entry.candidate.id, stage: "tier3-cap",
        failure_mode: "not escalated to tier 3 (top-" + maxTier3 + " capacity)",
        boundary_condition: "tier-3 escalation cap " + maxTier3,
        score: r.tier2.meanScore, costUnits: r.costUnitsUsed,
      });
      continue;
    }
    if (r.passed) {
      tier3Survivors.push({
        ...entry.candidate,
        simulation: {
          baselineScore: baseline.score,
          tier1: r.tier1,
          tier2: r.tier2,
          tier3: r.tier3,
          interval: r.tier3.interval,
          tailRisk: r.tier3.tailRisk,
          computeUnits: r.costUnitsUsed,
        },
      });
    } else {
      eliminated.push({
        candidateId: entry.candidate.id, stage: "tier3",
        failure_mode: r.failureMode ?? "tier-3 tail-risk run failed",
        boundary_condition: "p05 " + (r.tier3?.p05 ?? "n/a") + " < " + (opts.minTailScore ?? 0.35) + "; tail risk " + (r.tier3?.tailRisk ?? "n/a"),
        score: r.tier3?.meanScore ?? r.tier2.meanScore, costUnits: r.costUnitsUsed,
      });
    }
  }

  const survivors = tier3Survivors.sort((a, b) => b.simulation.tier3.meanScore - a.simulation.tier3.meanScore
    || a.simulation.tier3.tailRisk - b.simulation.tier3.tailRisk
    || a.id.localeCompare(b.id));

  const funnel = {
    entered: list.length,
    tier1Passed: tier1Survivors.length,
    tier2Passed: tier2Survivors.length,
    tier3Passed: survivors.length,
    eliminated: eliminated.length,
  };
  const statement = list.length === 0
    ? "No crafted candidate entered the simulation funnel."
    : "Simulated " + funnel.entered + " candidate(s) through the tiered funnel (cost " + computeUnitsUsed
      + " unit(s)" + (Number.isFinite(computeBudget) ? " of " + computeBudget : "") + "): tier-1 "
      + funnel.tier1Passed + " -> tier-2 " + funnel.tier2Passed + " -> tier-3 " + funnel.tier3Passed
      + " survivor(s); " + eliminated.length + " eliminated" + (budgetExhausted ? " (budget exhausted)" : "")
      + ". Intervals are surrogate uncertainty bands, not physical proof.";

  return {
    phase: "SIMULATE",
    domain: spec.domain,
    problemId: spec.id,
    baseline,
    seed: opts.seed ?? DEFAULT_SIMULATION_SEED,
    tierConfig: {
      tierCostUnits: {
        1: opts.tierCostUnits?.[1] ?? SIMULATION_TIERS[0].costUnits,
        2: opts.tierCostUnits?.[2] ?? SIMULATION_TIERS[1].costUnits,
        3: opts.tierCostUnits?.[3] ?? SIMULATION_TIERS[2].costUnits,
      },
      tier2Samples: opts.tier2Samples ?? SIMULATION_TIERS[1].samples,
      tier3Samples: opts.tier3Samples ?? SIMULATION_TIERS[2].samples,
      tier2Noise: opts.tier2Noise ?? 0.045,
      tier3Noise: opts.tier3Noise ?? 0.085,
      minPassRate: opts.minPassRate ?? 0.6,
      minTailScore: opts.minTailScore ?? 0.35,
      maxTier3,
    },
    tiers: {
      tier1: { passed: funnel.tier1Passed, entered: list.length, label: SIMULATION_TIERS[0].label },
      tier2: { passed: funnel.tier2Passed, entered: funnel.tier1Passed, label: SIMULATION_TIERS[1].label },
      tier3: { passed: funnel.tier3Passed, entered: funnel.tier2Passed, label: SIMULATION_TIERS[2].label },
    },
    funnel,
    survivors,
    eliminated,
    computeUnitsUsed,
    computeBudget: Number.isFinite(computeBudget) ? computeBudget : null,
    budgetExhausted,
    intervalsIncluded: true,
    hardLimit: SIMULATION_HARD_LIMIT,
    statement,
  };
}

export function simulationSummary(simulation) {
  if (!simulation) return null;
  return {
    domain: simulation.domain,
    problemId: simulation.problemId,
    baselineScore: simulation.baseline?.score ?? null,
    funnel: simulation.funnel,
    computeUnitsUsed: simulation.computeUnitsUsed,
    computeBudget: simulation.computeBudget,
    survivorIds: (simulation.survivors ?? []).map((s) => s.id),
    intervalsIncluded: simulation.intervalsIncluded,
    statement: simulation.statement,
  };
}

export default { SIMULATION_TIERS, SIMULATION_HARD_LIMIT, DEFAULT_SIMULATION_SEED, selectDiverseCandidates, simulateCandidates, simulationSummary };
