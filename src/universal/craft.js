// Stage 3 — Craft: constraint-satisfying, structurally diverse proposals
// ----------------------------------------------------------------------------
// Search the joint mechanism x material/geometry x protocol x delivery space.
// Candidates that fail manufacturability, supply-chain, end-of-life or
// maintainability gates, cost ceilings, objective floors / anti-metric
// ceilings, or the dual-use filter are removed at generation time. Prior
// dead ends loaded during Survey are excluded before ranking. Each surviving
// proposal carries an explicit mechanistic hypothesis and testable predictions.

import { getFieldAdapter } from "./adapters/index.js";
import { synthesizeCandidates } from "./synthesis.js";
import { selectDiverseCandidates } from "./simulate.js";
import { DUAL_USE_HARD_LIMIT } from "./dual-use.js";
import { round } from "./util.js";

export const CRAFT_HARD_LIMIT = "Craft proposals are constraint-satisfying hypotheses, not validated interventions. Every testable prediction requires simulation, adversarial falsification and an external physical oracle.";

export function testablePredictions(spec, candidate) {
  const preds = [];
  for (const m of spec.objective_metrics?.primary ?? []) {
    const predicted = candidate.metrics[m.id];
    preds.push({
      metric: m.id, kind: "primary", predicted: round(predicted, 4),
      threshold: m.threshold, margin: round(predicted - m.threshold, 4),
      passesInSilico: predicted + 1e-9 >= m.threshold,
      falsifiedIf: m.id + " < " + m.threshold + " under the registered protocol",
    });
  }
  for (const a of spec.objective_metrics?.anti_metrics ?? []) {
    const predicted = candidate.metrics[a.id];
    preds.push({
      metric: a.id, kind: "anti", predicted: round(predicted, 4),
      ceiling: a.ceiling, margin: round(a.ceiling - predicted, 4),
      passesInSilico: predicted - 1e-9 <= a.ceiling,
      falsifiedIf: a.id + " > " + a.ceiling + " under the registered protocol",
    });
  }
  return preds;
}

function mechanisticHypothesis(spec, candidate, adapter) {
  const layerLabels = adapter?.synthesis?.layerLabels ?? {};
  const parts = candidate.layers.map((l) => {
    const tag = layerLabels[l.layer] ?? l.layer;
    return tag + "=[" + l.label + "]";
  });
  const primary = (spec.objective_metrics?.primary ?? []).map((m) => m.label ?? m.id).join(", ");
  const anti = (spec.objective_metrics?.anti_metrics ?? []).map((m) => m.label ?? m.id).join(", ");
  return "Joint intervention " + parts.join(" + ") + " is hypothesised to improve " + primary
    + " while keeping " + anti + " below their registered ceilings; any layer that fails ablation or an adversarial kill criterion is removed or the branch is killed.";
}

function validatePredictionCoverage(spec, candidate) {
  const failed = [];
  for (const m of spec.objective_metrics?.primary ?? []) {
    if (!(Number(candidate.metrics?.[m.id]) + 1e-9 >= m.threshold)) failed.push(m.id + " below floor " + m.threshold);
  }
  for (const a of spec.objective_metrics?.anti_metrics ?? []) {
    if (!(Number(candidate.metrics?.[a.id]) - 1e-9 <= a.ceiling)) failed.push(a.id + " above ceiling " + a.ceiling);
  }
  return failed;
}

export function craftCandidates(spec, survey = {}, opts = {}) {
  if (!spec || typeof spec !== "object") throw new Error("craftCandidates requires a problem spec");
  const adapter = getFieldAdapter(spec.domain);
  const deadEndIds = [...new Set([
    ...(survey.priorFailures?.deadEndCandidateIds ?? []),
    ...(Array.isArray(opts.excludeIds) ? opts.excludeIds : []),
  ])].map(String);
  const synthesis = synthesizeCandidates(spec, { ...(opts.synthesis ?? {}), excludeIds: deadEndIds });
  const maxFamilies = Number.isInteger(opts.maxFamilies) && opts.maxFamilies > 0 ? opts.maxFamilies : 6;
  const diverse = selectDiverseCandidates(synthesis.ranked, { max: maxFamilies });

  const proposals = diverse.map((c) => {
    const hypothesis = mechanisticHypothesis(spec, c, adapter);
    const predictions = testablePredictions(spec, c);
    return {
      ...c,
      craft: {
        hypothesis,
        testablePredictions: predictions,
        predictionFailures: validatePredictionCoverage(spec, c),
        ablationCandidates: [...c.optionIds],
        generatedBy: "joint layered synthesis",
      },
    };
  });

  const families = new Map();
  for (const c of synthesis.ranked) {
    const firstOption = c.layers[0]?.optionId ?? "unknown";
    families.set(firstOption, (families.get(firstOption) ?? 0) + 1);
  }
  const gatesAtGeneration = Object.keys(adapter.synthesis?.gates ?? {});
  const excluded = synthesis.candidates.filter((c) => c.priorDeadEnd === true).map((c) => c.id);
  const precheckFailures = synthesis.candidates.filter((c) => !c.prechecksPassed).length;

  return {
    stage: "CRAFT",
    domain: spec.domain,
    adapterId: adapter.id,
    problemId: spec.id,
    maxFamilies,
    synthesis,
    proposals,
    diverseCandidateIds: proposals.map((c) => c.id),
    candidateFamilies: [...families.entries()].map(([hardwareOptionId, count]) => ({ hardwareOptionId, count })),
    constraintsEnforcedAtGeneration: {
      gates: gatesAtGeneration,
      costCeiling: spec.hard_constraints?.unit_cost_ceiling?.value,
      objectiveFloors: (spec.objective_metrics?.primary ?? []).map((m) => ({ metric: m.id, threshold: m.threshold })),
      antiCeilings: (spec.objective_metrics?.anti_metrics ?? []).map((a) => ({ metric: a.id, ceiling: a.ceiling })),
      dualUseFilter: "applied at generation; non-cleared designs never enter ranked proposals",
    },
    excludedPriorDeadEnds: excluded,
    precheckFailures,
    dualUseHardLimit: DUAL_USE_HARD_LIMIT,
    statement: "Crafted " + synthesis.generated + " candidate(s); " + synthesis.counts.precheckPassed
      + " passed generation-time gates and cost, " + synthesis.counts.eligible + " eligible after floors and dual-use filter; "
      + proposals.length + " structurally diverse proposal(s) across " + families.size + " hardware famil"
      + (families.size === 1 ? "y" : "ies") + " sent to Simulate."
      + (deadEndIds.length ? " Excluded " + excluded.length + " prior negative-data dead end(s)." : ""),
    hardLimit: CRAFT_HARD_LIMIT,
  };
}

export default { CRAFT_HARD_LIMIT, craftCandidates, testablePredictions };
