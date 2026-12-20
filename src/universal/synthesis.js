// Layer 4 - Constraint-Satisfying Synthesis
// ----------------------------------------------------------------------------
// Search the joint space of layered hybrid interventions (hardware + software
// + protocol + delivery). Every candidate is prechecked for manufacturability,
// supply-chain availability, end-of-life / biodegradability, maintainability
// and cost BEFORE it is ranked. Dual-use designs are never auto-recommended.
// Anti-metrics (Goodhart traps) are explicit and penalised.

import { getFieldAdapter } from "./adapters/index.js";
import { dualUseRiskFilter, DUAL_USE_HARD_LIMIT } from "./dual-use.js";

export const LAYER_ORDER = Object.freeze(["hardware", "software", "protocol", "delivery"]);

const EPS = 1e-9;

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function round(x, n = 4) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

export function scoreMetrics(spec, metrics) {
  const primary = spec.objective_metrics?.primary ?? [];
  const anti = spec.objective_metrics?.anti_metrics ?? [];
  const pW = primary.reduce((s, m) => s + (Number.isFinite(m.weight) ? m.weight : 1), 0) || 1;
  const aW = anti.reduce((s, m) => s + (Number.isFinite(m.weight) ? m.weight : 1), 0) || 1;
  const objectiveScore = primary.reduce((s, m) => s + ((Number.isFinite(m.weight) ? m.weight : 1) / pW) * (metrics[m.id] ?? 0), 0);
  const penaltyScore = anti.reduce((s, m) => s + ((Number.isFinite(m.weight) ? m.weight : 1) / aW) * (metrics[m.id] ?? 0), 0);
  const floorFailures = [];
  const margins = {};
  for (const m of primary) {
    const value = metrics[m.id] ?? 0;
    margins[m.id] = round(value - m.threshold, 4);
    if (value + EPS < m.threshold) floorFailures.push({ metric: m.id, kind: "primary", value: round(value, 4), threshold: m.threshold });
  }
  for (const a of anti) {
    const value = metrics[a.id] ?? 0;
    margins[a.id] = round(a.ceiling - value, 4);
    if (value - EPS > a.ceiling) floorFailures.push({ metric: a.id, kind: "anti", value: round(value, 4), ceiling: a.ceiling });
  }
  const weakest = Object.entries(margins).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0] ?? null;
  return {
    objectiveScore: round(objectiveScore, 4),
    penaltyScore: round(penaltyScore, 4),
    score: round(clamp(objectiveScore - 0.5 * penaltyScore, 0, 1), 4),
    meetsFloors: floorFailures.length === 0,
    floorFailures,
    margins,
    weakestMetric: weakest ? { metric: weakest[0], margin: weakest[1] } : null,
  };
}

function cartesian(layers, optionsByLayer) {
  const out = [];
  const build = (i, acc) => {
    if (i === layers.length) {
      out.push([...acc]);
      return;
    }
    for (const o of optionsByLayer[layers[i]]) {
      acc.push(o);
      build(i + 1, acc);
      acc.pop();
    }
  };
  build(0, []);
  return out;
}

export function synthesizeCandidates(spec, opts = {}) {
  const adapter = getFieldAdapter(spec.domain);
  const config = adapter.synthesis;
  const present = [...new Set(config.options.map((o) => o.layer))];
  const layers = [...LAYER_ORDER.filter((l) => present.includes(l)), ...present.filter((l) => !LAYER_ORDER.includes(l))];
  const optionsByLayer = Object.fromEntries(layers.map((l) => [l, config.options.filter((o) => o.layer === l)]));
  const hybrid = spec.action_space?.hybrid_composability !== false;
  let combos;
  if (hybrid) {
    combos = opts.layers ? cartesian(layers.filter((l) => opts.layers.includes(l)), optionsByLayer) : cartesian(layers, optionsByLayer);
  } else {
    combos = config.options.map((o) => [o]);
  }
  if (Number.isInteger(opts.maxCandidates) && opts.maxCandidates > 0) combos = combos.slice(0, opts.maxCandidates);

  const costCeiling = Number(spec.hard_constraints?.unit_cost_ceiling?.value ?? 1);
  // Prior negative-data dead ends can be excluded before ranking so the
  // search never re-spends simulation budget on a known failed candidate.
  const excludedIds = new Set((Array.isArray(opts.excludeIds) ? opts.excludeIds : []).map(String));
  const candidates = [];
  for (const combo of combos) {
    const comboId = combo.map((o) => o.id).join("+");
    const priorDeadEnd = excludedIds.has(comboId);
    const metrics = {};
    for (const [k, base] of Object.entries(config.baseline)) {
      let v = base;
      for (const o of combo) v += o.deltas?.[k] ?? 0;
      metrics[k] = round(clamp(v, 0.02, 0.99), 4);
    }
    const score = scoreMetrics(spec, metrics);

    const gateValues = {};
    const gateThresholds = {};
    const gateLimiting = {};
    const failedGates = [];
    for (const [g, threshold] of Object.entries(config.gates)) {
      let min = 1;
      let limiting = null;
      for (const o of combo) {
        const v = o.attributes?.[g] ?? 0;
        if (v < min) { min = v; limiting = o.id; }
      }
      gateValues[g] = round(min, 4);
      gateThresholds[g] = threshold;
      gateLimiting[g] = limiting;
      if (min + EPS < threshold) failedGates.push({ gate: g, value: round(min, 4), threshold, limitingOption: limiting });
    }

    const costShare = round(config.baseCostShare + combo.reduce((s, o) => s + (o.costShare ?? 0), 0), 4);
    const costPassed = costShare <= costCeiling + EPS;
    const dualUseRisk = round(Math.max(0, ...combo.map((o) => o.dualUseRisk ?? 0)), 4);
    const flags = [...new Set(combo.flatMap((o) => o.flags ?? []))];
    const dualUse = dualUseRiskFilter({ dualUseRisk, flags });

    const prechecksPassed = failedGates.length === 0 && costPassed;
    const rejectedReasons = [];
    for (const f of failedGates) rejectedReasons.push("gate " + f.gate + " = " + f.value + " < " + f.threshold + " (limiting: " + f.limitingOption + ")");
    if (!costPassed) rejectedReasons.push("cost share " + costShare + " > ceiling " + costCeiling);
    for (const f of score.floorFailures) {
      rejectedReasons.push(f.kind === "primary"
        ? "floor " + f.metric + " = " + f.value + " < " + f.threshold
        : "ceiling " + f.metric + " = " + f.value + " > " + f.ceiling);
    }
    if (dualUse.status === "requires-human-authorization") {
      rejectedReasons.push("dual-use risk " + dualUse.risk + " requires human authorization before any physical step");
    } else if (dualUse.status === "prohibited") {
      rejectedReasons.push("prohibited dual-use capability");
    }
    if (priorDeadEnd) rejectedReasons.push("prior negative-data dead end (known failed candidate)");
    const eligible = prechecksPassed && score.meetsFloors && dualUse.cleared && !priorDeadEnd;

    candidates.push({
      id: comboId,
      priorDeadEnd,
      layers: combo.map((o) => ({ layer: o.layer, optionId: o.id, label: o.label })),
      optionIds: combo.map((o) => o.id),
      metrics,
      score: score.score,
      objectiveScore: score.objectiveScore,
      penaltyScore: score.penaltyScore,
      meetsFloors: score.meetsFloors,
      floorFailures: score.floorFailures,
      margins: score.margins,
      weakestMetric: score.weakestMetric,
      gates: {
        values: gateValues, thresholds: gateThresholds, limiting: gateLimiting,
        passed: failedGates.length === 0, failed: failedGates,
      },
      cost: { share: costShare, ceiling: costCeiling, passed: costPassed, baseShare: config.baseCostShare },
      prechecksPassed,
      dualUse,
      eligible,
      rejectedReasons,
      mitigations: combo.reduce((acc, o) => {
        for (const [cat, v] of Object.entries(o.mitigations ?? {})) acc[cat] = round(clamp((acc[cat] ?? 0) + v, 0, 0.85), 4);
        return acc;
      }, {}),
    });
  }

  const ranked = candidates
    .filter((c) => c.eligible)
    .sort((a, b) => b.score - a.score || b.objectiveScore - a.objectiveScore || a.id.localeCompare(b.id));
  const rejected = candidates
    .filter((c) => !c.eligible)
    .map((c) => ({ id: c.id, score: c.score, reasons: c.rejectedReasons }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const bestRejected = rejected[0] ?? null;

  return {
    problemId: spec.id,
    domain: spec.domain,
    adapterId: adapter.id,
    layers,
    layerLabels: { ...config.layerLabels },
    hybridComposability: hybrid,
    generated: candidates.length,
    gateThresholds: { ...config.gates },
    baseCostShare: config.baseCostShare,
    counts: {
      generated: candidates.length,
      precheckPassed: candidates.filter((c) => c.prechecksPassed).length,
      floorPassed: candidates.filter((c) => c.meetsFloors).length,
      dualUseCleared: candidates.filter((c) => c.dualUse.cleared).length,
      eligible: candidates.filter((c) => c.eligible).length,
      excludedByNegativeData: candidates.filter((c) => c.priorDeadEnd).length,
    },
    candidates,
    ranked,
    recommended: ranked[0] ?? null,
    rejected,
    bestRejected,
    dualUseHardLimit: DUAL_USE_HARD_LIMIT,
    statement: "Synthesized " + candidates.length + " layered candidate(s); " + ranked.length + " pass all prechecks, objective floors, anti-metric ceilings and the dual-use filter."
      + (excludedIds.size > 0 ? " Excluded " + candidates.filter((c) => c.priorDeadEnd).length + " prior negative-data dead end(s)." : "")
      + " " + (bestRejected ? "Top rejected: " + bestRejected.id + " (" + (bestRejected.reasons[0] ?? "failed precheck") + ")." : "No candidate was rejected."),
  };
}

export function synthesisSummary(result) {
  const top = result.recommended;
  return {
    generated: result.generated,
    counts: result.counts,
    top: top ? {
      id: top.id, score: top.score, metrics: top.metrics, costShare: top.cost.share,
      weakestMetric: top.weakestMetric,
    } : null,
    bestRejected: result.bestRejected,
    statement: result.statement,
  };
}

export default { LAYER_ORDER, scoreMetrics, synthesizeCandidates, synthesisSummary };
