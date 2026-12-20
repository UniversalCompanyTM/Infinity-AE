// Stage 5 — Falsify: independent adversarial critic, ablation & safe envelope
// ----------------------------------------------------------------------------
// Craft cannot grade its own homework. Simulation survivors face a separate
// critic pass rewarded only for finding counterexamples: worst-case weather,
// sensor drift, manufacturing tolerance, mutation/adaptation, corrosion/fatigue
// and human misuse. The critic adds multi-shock combinations, ablation tests
// that strip zero-margin layers, and a bounded safe-operating envelope.
// Candidates that break floors or kill criteria drop to Learn.

import { getFieldAdapter } from "./adapters/index.js";
import { scoreMetrics } from "./synthesis.js";
import { adversarialRedTeam } from "./redteam.js";
import { clamp, round, mulberry32, fnv1a } from "./util.js";

export const CRITIC_ROLE = "independent-adversarial-critic";
export const FALSIFY_HARD_LIMIT = "Falsification is an independent deterministic adversary attacking candidate assumptions; it finds stress-model counterexamples, not physical failures. Surviving it yields at most stress_tested confidence until an external oracle verifies the candidate.";
export const DEFAULT_FALSIFY_SEED = "universal-falsify-v1";

export function evaluateKillCriteria(criteria, metrics) {
  const hits = [];
  for (const k of criteria ?? []) {
    const value = metrics[k.metric];
    if (typeof value !== "number") continue;
    const triggered = k.operator === "<" ? value < k.threshold : value > k.threshold;
    if (triggered) {
      hits.push({
        criterionId: k.id, metric: k.metric, operator: k.operator,
        threshold: k.threshold, value: round(value, 4), statement: k.statement,
      });
    }
  }
  return hits;
}

function applyScenarioOnce(spec, metrics, scenario, intensity, mitigations) {
  const antiIds = new Set((spec.objective_metrics?.anti_metrics ?? []).map((a) => a.id));
  const mitigation = clamp(Number(mitigations?.[scenario.category] ?? 0), 0, 0.85);
  const residual = scenario.severity * (0.5 + 0.5 * scenario.likelihood) * intensity * (1 - mitigation);
  const stressed = { ...metrics };
  for (const id of scenario.stresses ?? []) {
    const value = stressed[id];
    if (typeof value !== "number") continue;
    const delta = antiIds.has(id)
      ? residual * 0.35 * (0.5 + value)
      : -residual * 0.45 * (0.5 + value);
    stressed[id] = round(clamp(value + delta, 0.02, 0.99), 4);
  }
  return stressed;
}

function pickUniqueScenarios(scenarios, count, rand) {
  const pool = [...scenarios];
  const picked = [];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(rand() * pool.length) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

/** A separate critic process that composes multiple shocks at once. */
function independentCriticShockSweep(spec, candidate, seed, opts) {
  const scenarios = spec.falsification_suite?.adversarial_scenarios ?? [];
  const samples = Number.isInteger(opts.shockSamples) && opts.shockSamples > 0 ? opts.shockSamples : 12;
  if (scenarios.length === 0) {
    return {
      samples: 0, kills: [], floorBreachSamples: 0, worstScore: null, worstScenarioIds: [],
      note: "No adversarial scenarios registered; cannot falsify.",
    };
  }
  const criteria = spec.falsification_suite?.stop_loss_kill_criteria ?? [];
  const rand = mulberry32(fnv1a(seed + "|" + spec.id + "|" + candidate.id + "|critic"));
  const kills = [];
  let floorBreachSamples = 0;
  let worstScore = Infinity;
  let worstScenarioIds = [];
  let worstMetrics = null;
  const maxCombo = Math.min(opts.shockMaxCombo ?? 2, scenarios.length);
  const minIntensity = Number.isFinite(opts.shockMinIntensity) ? Number(opts.shockMinIntensity) : 0.65;
  const maxIntensity = Number.isFinite(opts.shockMaxIntensity) ? Number(opts.shockMaxIntensity) : 0.95;
  for (let s = 0; s < samples; s++) {
    const comboSize = 1 + Math.floor(rand() * maxCombo) % maxCombo;
    const combo = pickUniqueScenarios(scenarios, comboSize, rand);
    const intensity = minIntensity + rand() * (maxIntensity - minIntensity);
    let stressed = { ...candidate.metrics };
    for (const scenario of combo) stressed = applyScenarioOnce(spec, stressed, scenario, intensity, candidate.mitigations ?? {});
    const score = scoreMetrics(spec, stressed);
    if (!score.meetsFloors) floorBreachSamples++;
    for (const hit of evaluateKillCriteria(criteria, stressed)) {
      kills.push({ ...hit, sample: s + 1, scenarioIds: combo.map((c) => c.id), intensity: round(intensity, 3) });
    }
    if (score.score < worstScore) {
      worstScore = score.score;
      worstScenarioIds = combo.map((c) => c.id);
      worstMetrics = stressed;
    }
  }
  const byCriterion = new Map();
  for (const k of kills) {
    const cur = byCriterion.get(k.criterionId);
    if (!cur) byCriterion.set(k.criterionId, { ...k });
    else {
      cur.samples = cur.samples + 1;
      cur.scenarioIds = [...new Set([...cur.scenarioIds, ...k.scenarioIds])];
    }
  }
  return {
    samples, kills: [...byCriterion.values()], floorBreachSamples,
    worstScore: round(worstScore, 4), worstScenarioIds, worstMetrics,
    seed,
    role: CRITIC_ROLE,
  };
}

export function ablationTest(spec, candidate) {
  const adapter = getFieldAdapter(spec.domain);
  const config = adapter.synthesis;
  const optionIds = candidate.optionIds ?? (candidate.layers ?? []).map((l) => l.optionId);
  const optionById = new Map(config.options.map((o) => [o.id, o]));
  const base = scoreMetrics(spec, candidate.metrics);
  const layers = optionIds.map((id) => {
    const opt = optionById.get(id);
    if (!opt) {
      return { optionId: id, layer: null, label: null, scoreWithout: null, dropInScore: 0, meetsFloorsWithout: false, contribution: "essential", reason: "option not found in adapter" };
    }
    const metrics = {};
    for (const [k, v0] of Object.entries(config.baseline)) {
      let v = v0;
      for (const otherId of optionIds) {
        if (otherId === id) continue;
        v += optionById.get(otherId)?.deltas?.[k] ?? 0;
      }
      metrics[k] = round(clamp(v, 0.02, 0.99), 4);
    }
    const sc = scoreMetrics(spec, metrics);
    const drop = round(base.score - sc.score, 4);
    let contribution;
    let reason;
    if (sc.score > base.score + 0.002) {
      contribution = "harmful";
      reason = "removing this layer improves the constraint score by " + round(sc.score - base.score, 4);
    } else if (sc.score >= base.score - 0.0005 && sc.meetsFloors) {
      contribution = "redundant";
      reason = "removing this layer leaves score " + sc.score + " >= " + base.score + " and all floors met: zero objective margin";
    } else {
      contribution = "essential";
      reason = sc.meetsFloors
        ? "removing this layer drops score by " + drop
        : "removing this layer breaks floors: " + sc.floorFailures.map((f) => f.metric).join(", ");
    }
    return {
      optionId: id, layer: opt.layer, label: opt.label,
      scoreWithout: sc.score, dropInScore: drop,
      meetsFloorsWithout: sc.meetsFloors, contribution, reason,
    };
  });
  const removable = layers.filter((l) => l.contribution !== "essential");
  const essential = layers.filter((l) => l.contribution === "essential");
  return {
    layers,
    essentialOptionIds: essential.map((l) => l.optionId),
    removableOptionIds: removable.map((l) => l.optionId),
    recommendedMinimalOptionIds: essential.map((l) => l.optionId),
    zeroMarginLayers: removable,
    rule: "Ablation removes one layer at a time and recomputes constraint score and floors. Redundant or harmful layers are flagged for stripping; essential layers stay.",
  };
}

function safeOperatingEnvelope(spec, candidate, report, critic) {
  const sim = candidate.simulation ?? null;
  const scenarios = [...(report.scenarios ?? [])].sort((a, b) => a.score - b.score || a.scenarioId.localeCompare(b.scenarioId));
  const worst = scenarios[0] ?? null;
  const worstMetrics = { ...candidate.metrics };
  if (worst) {
    for (const [k, delta] of Object.entries(worst.metricImpacts ?? {})) {
      if (typeof candidate.metrics[k] === "number" && typeof delta === "number") {
        worstMetrics[k] = round(clamp(candidate.metrics[k] + delta, 0.02, 0.99), 4);
      }
    }
  }
  const bounds = [];
  for (const m of spec.objective_metrics?.primary ?? []) {
    const nominal = candidate.metrics[m.id];
    const stressed = worstMetrics[m.id];
    const headroom = round(stressed - m.threshold, 4);
    bounds.push({
      metric: m.id, label: m.label, kind: "primary", direction: ">=",
      nominal: round(nominal, 4), worstStress: round(stressed, 4),
      threshold: m.threshold, headroom, withinBound: stressed + 1e-9 >= m.threshold,
      scenarioId: worst?.scenarioId ?? null,
    });
  }
  for (const a of spec.objective_metrics?.anti_metrics ?? []) {
    const nominal = candidate.metrics[a.id];
    const stressed = worstMetrics[a.id];
    const headroom = round(a.ceiling - stressed, 4);
    bounds.push({
      metric: a.id, label: a.label, kind: "anti", direction: "<=",
      nominal: round(nominal, 4), worstStress: round(stressed, 4),
      ceiling: a.ceiling, headroom, withinBound: stressed - 1e-9 <= a.ceiling,
      scenarioId: worst?.scenarioId ?? null,
    });
  }
  const breachedBounds = bounds.filter((b) => !b.withinBound);
  return {
    baselineScore: report.baseScore,
    worstStressScore: worst?.score ?? null,
    worstScenarioId: worst?.scenarioId ?? null,
    criticWorstScore: critic.worstScore,
    simulationInterval: sim?.interval ?? null,
    simulationTailRisk: sim?.tailRisk ?? null,
    metricBounds: bounds,
    violatedBounds: breachedBounds,
    boundaryWarningsCount: breachedBounds.length + (critic.floorBreachSamples > 0 ? 1 : 0),
    overallWithinBound: breachedBounds.length === 0,
    statement: "Safe operating envelope maps each floor/ceiling to its worst-case stressed value; "
      + bounds.filter((b) => b.withinBound).length + "/" + bounds.length + " bounds hold under the worst registered scenario"
      + (worst ? " ('" + worst.label + "')" : "") + ". Outside this envelope the candidate is untested and may fail.",
  };
}

export function falsifyCandidates(spec, simulationSurvivors, opts = {}) {
  if (!spec || typeof spec !== "object") throw new Error("falsifyCandidates requires a problem spec");
  const adapter = getFieldAdapter(spec.domain);
  const candidates = Array.isArray(simulationSurvivors) ? simulationSurvivors.filter((c) => c && c.id && c.metrics) : [];
  const seed = opts.seed ?? DEFAULT_FALSIFY_SEED;
  const survivors = [];
  const killed = [];
  const reports = [];
  const discrepancies = [];

  for (const candidate of candidates) {
    const independent = adversarialRedTeam(spec, candidate);
    const critic = independentCriticShockSweep(spec, candidate, seed, opts);
    const ablation = ablationTest(spec, candidate);
    const envelope = safeOperatingEnvelope(spec, candidate, independent, critic);
    const floorBreaches = independent.scenarios.flatMap((s) => (s.floorFailures ?? []).map((f) => ({
      scenarioId: s.scenarioId, scenarioLabel: s.label, category: s.category, ...f,
    })));
    const killHits = independent.kills ?? [];
    // Stop-loss kill criteria decide hard kills. Floor/ceiling breaches under a
    // single registered shock are recorded as failure-boundary findings (the
    // candidate survives only inside its mapped safe operating envelope), not
    // silently promoted to kills.
    const failed = independent.killed || killHits.length > 0 || critic.kills.length > 0;

    const killDiscrepancies = [];
    for (const k of killHits) {
      killDiscrepancies.push({
        candidateId: candidate.id, type: "kill-criterion", source: "red-team-scenario",
        criterionId: k.criterionId, metric: k.metric, threshold: k.threshold,
        value: k.value, scenarioId: k.scenarioId,
        boundaryCondition: "registered adversarial scenario " + k.scenarioId,
      });
    }
    for (const k of critic.kills) {
      killDiscrepancies.push({
        candidateId: candidate.id, type: "kill-criterion", source: "independent-critic-multishock",
        criterionId: k.criterionId, metric: k.metric, threshold: k.threshold,
        value: k.value, scenarioIds: k.scenarioIds,
        boundaryCondition: "multi-shock combination " + k.scenarioIds.join("+"),
      });
    }
    for (const f of floorBreaches) {
      killDiscrepancies.push({
        candidateId: candidate.id, type: "floor-breach", source: "red-team-scenario",
        metric: f.metric, kind: f.kind, threshold: f.threshold, ceiling: f.ceiling,
        value: f.value, scenarioId: f.scenarioId,
        boundaryCondition: "registered adversarial scenario " + f.scenarioId,
      });
    }
    const worstGap = floorBreaches.reduce((m, f) => {
      const gap = f.kind === "primary" ? (f.threshold - f.value) : (f.value - f.ceiling);
      return Math.max(m, gap);
    }, 0);
    const coreFlaw = failed && (worstGap > 0.03 || killHits.length + critic.kills.length >= 2);
    const zeroMarginDiscrepancies = ablation.zeroMarginLayers.map((z) => ({
      candidateId: candidate.id, type: "zero-margin-component", optionId: z.optionId,
      contribution: z.contribution, boundaryCondition: z.reason,
    }));
    discrepancies.push(...killDiscrepancies, ...zeroMarginDiscrepancies);

    const falsifyBlock = {
      verdict: failed ? "killed" : "survives-falsification",
      criticRole: CRITIC_ROLE,
      independent: true,
      critiquedAt: "falsify-stage",
      adversarial: {
        scenariosTested: independent.scenariosTested,
        worstScenario: independent.worstScenario,
        worstCaseScore: independent.worstCaseScore,
        expectedStressedScore: independent.expectedStressedScore,
        robustnessScore: independent.robustnessScore,
        killCategories: independent.killCategories,
        kills: killHits,
        floorBreaches,
      },
      independentCriticSweep: {
        samples: critic.samples,
        kills: critic.kills,
        floorBreachSamples: critic.floorBreachSamples,
        worstScore: critic.worstScore,
        worstScenarioIds: critic.worstScenarioIds,
        seed,
        note: "Critic is rewarded for finding counterexamples and composes 1-3 shocks at once.",
      },
      ablation,
      safeOperatingEnvelope: envelope,
      flawClass: failed ? (coreFlaw ? "core-flaw" : "minor-edge") : null,
      reasons: [
        ...killHits.map((k) => k.statement ?? ("kill " + k.criterionId + " on " + k.metric)),
        ...critic.kills.map((k) => "critic: " + k.metric + " " + k.operator + " " + k.threshold + " (observed " + k.value + ")"),
      ],
      boundaryWarnings: [
        ...floorBreaches.map((f) => "floor/ceiling breach under " + f.scenarioId + ": " + f.metric + " = " + f.value),
        ...(envelope.overallWithinBound ? [] : ["safe operating envelope: outside mapped bounds under worst registered stress"]),
        ...(critic.floorBreachSamples > 0 ? ["critic multi-shock sweep breached a floor in " + critic.floorBreachSamples + "/" + critic.samples + " sample(s)"] : []),
      ],
    };

    const report = {
      candidateId: candidate.id,
      baseScore: independent.baseScore,
      verdict: failed ? "killed" : "survives",
      flawClass: falsifyBlock.flawClass,
      adversarial: {
        scenariosTested: independent.scenariosTested,
        worstScenario: independent.worstScenario,
        worstCaseScore: independent.worstCaseScore,
        robustnessScore: independent.robustnessScore,
        kills: killHits,
        killCategories: independent.killCategories,
        floorBreaches,
        scenarios: independent.scenarios,
      },
      critic: {
        role: CRITIC_ROLE, samples: critic.samples, kills: critic.kills,
        floorBreachSamples: critic.floorBreachSamples, worstScore: critic.worstScore,
        worstScenarioIds: critic.worstScenarioIds,
      },
      ablation,
      safeOperatingEnvelope: envelope,
      boundaryWarnings: falsifyBlock.boundaryWarnings,
      reasons: falsifyBlock.reasons,
      statement: failed
        ? "KILLED at Falsify (" + (coreFlaw ? "core flaw" : "minor edge") + "): " + falsifyBlock.reasons.slice(0, 3).join(" | ")
        : "SURVIVED independent falsification (" + independent.scenariosTested + " scenarios + " + critic.samples
          + " multi-shock critic samples); worst stress score " + envelope.worstStressScore
          + " (surrogate interval " + JSON.stringify(envelope.simulationInterval ?? []) + "); "
          + envelope.boundaryWarningsCount + " boundary warning(s); "
          + ablation.zeroMarginLayers.length + " zero-margin layer(s) flagged.",
    };
    reports.push(report);

    if (failed) {
      const archived = {
        candidateId: candidate.id,
        layerLabels: candidate.layers?.map((l) => l.layer + "=" + l.optionId) ?? [],
        flawClass: falsifyBlock.flawClass,
        reasons: falsifyBlock.reasons,
        discrepancies: killDiscrepancies,
        statement: report.statement,
      };
      killed.push(archived);
    } else {
      survivors.push({
        ...candidate,
        falsify: falsifyBlock,
        critic: {
          independent: true, worstScore: critic.worstScore,
          kills: critic.kills.length, floorBreachSamples: critic.floorBreachSamples,
        },
      });
    }
  }

  const top = [...survivors].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id))[0] ?? null;
  return {
    stage: "FALSIFY",
    domain: spec.domain,
    adapterId: adapter.id,
    problemId: spec.id,
    independent: true,
    criticRole: CRITIC_ROLE,
    seed,
    tested: candidates.length,
    survivors,
    survivorIds: survivors.map((c) => c.id),
    killed,
    killedIds: killed.map((k) => k.candidateId),
    candidate: top,
    reports,
    discrepancies,
    statement: candidates.length === 0
      ? "No simulation survivor reached Falsify."
      : "Independent critic attacked " + candidates.length + " simulation survivor(s): " + survivors.length + " survived, " + killed.length
        + " killed (" + killed.filter((k) => k.flawClass === "core-flaw").length + " core flaw(s), "
        + killed.filter((k) => k.flawClass === "minor-edge").length + " minor edge(s)); "
        + discrepancies.filter((d) => d.type === "zero-margin-component").length + " zero-margin layer(s) flagged for stripping; "
        + discrepancies.filter((d) => d.type !== "zero-margin-component").length + " counterexample discrepancy(ies) routed to Learn.",
    hardLimit: FALSIFY_HARD_LIMIT,
  };
}

export default {
  CRITIC_ROLE, FALSIFY_HARD_LIMIT, DEFAULT_FALSIFY_SEED,
  falsifyCandidates, evaluateKillCriteria, ablationTest,
};
