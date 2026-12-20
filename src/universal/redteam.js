// Layer 5 - Adversarial Red-Teaming & Uncertainty Calibration
// ----------------------------------------------------------------------------
// An independent critic tries to break every candidate: worst-case weather,
// sensor drift, manufacturing tolerances, mutated pathogens/adversaries,
// corrosive environments and human misuse. Stop-loss criteria are evaluated
// under stress. Then every claim is calibrated into proven / strongly-supported
// / speculative / contradicted, with scope and uncertainty.

import { scoreMetrics } from "./synthesis.js";

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function round(x, n = 4) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

export const EPISTEMIC_CLASSES = Object.freeze(["proven", "strongly-supported", "speculative", "contradicted"]);

export const EVIDENCE_CLASS_RULE = "Proven means either a machine-checked formal proof (within its logic) or replicated, controlled, pre-registered tier-3 ground truth. In-silico, mechanistic and analogical evidence is speculative until a physical oracle confirms it.";

function evaluateKillCriteria(criteria, metrics) {
  const hits = [];
  for (const k of criteria ?? []) {
    const value = metrics[k.metric];
    if (typeof value !== "number") continue;
    const triggered = k.operator === "<" ? value < k.threshold : value > k.threshold;
    if (triggered) {
      hits.push({
        id: k.id, metric: k.metric, operator: k.operator, threshold: k.threshold,
        value, statement: k.statement,
      });
    }
  }
  return hits;
}

function applyStress(spec, metrics, scenario, mitigations) {
  const antiIds = new Set((spec.objective_metrics?.anti_metrics ?? []).map((a) => a.id));
  const mitigation = clamp(Number(mitigations?.[scenario.category] ?? 0), 0, 0.85);
  const residual = scenario.severity * (0.5 + 0.5 * scenario.likelihood) * (1 - mitigation);
  const stressed = { ...metrics };
  const impacts = {};
  for (const id of scenario.stresses ?? []) {
    const value = metrics[id];
    if (typeof value !== "number") continue;
    const anti = antiIds.has(id);
    const delta = anti ? residual * 0.35 * (0.5 + value) : -residual * 0.45 * (0.5 + value);
    stressed[id] = round(clamp(value + delta, 0.02, 0.99), 4);
    impacts[id] = round(delta, 4);
  }
  return { stressed, impacts, mitigation: round(mitigation, 4), residual: round(residual, 4) };
}

export function adversarialRedTeam(spec, candidate, opts = {}) {
  if (!spec || !candidate) throw new Error("adversarialRedTeam requires a spec and a candidate");
  const scenarios = spec.falsification_suite?.adversarial_scenarios ?? [];
  if (!scenarios.length) throw new Error("no adversarial scenarios in the falsification suite");
  if (!candidate.metrics || typeof candidate.metrics !== "object") throw new Error("candidate needs metrics");

  const baseScore = scoreMetrics(spec, candidate.metrics);
  const results = [];
  for (const scenario of scenarios) {
    const stress = applyStress(spec, candidate.metrics, scenario, candidate.mitigations ?? {});
    const stressScore = scoreMetrics(spec, stress.stressed);
    const killHits = evaluateKillCriteria(spec.falsification_suite?.stop_loss_kill_criteria ?? [], stress.stressed);
    results.push({
      scenarioId: scenario.id,
      category: scenario.category,
      label: scenario.label,
      severity: scenario.severity,
      likelihood: scenario.likelihood,
      mitigation: stress.mitigation,
      residualStress: stress.residual,
      stressedMetrics: Object.fromEntries(Object.keys(stress.stressed).filter((k) => (scenario.stresses ?? []).includes(k)).map((k) => [k, stress.stressed[k]])),
      metricImpacts: stress.impacts,
      score: stressScore.score,
      meetsFloors: stressScore.meetsFloors,
      floorFailures: stressScore.floorFailures,
      killHits,
      verdict: killHits.length > 0 ? "kill" : "survive",
    });
  }

  const sortedByScore = [...results].sort((a, b) => a.score - b.score || a.scenarioId.localeCompare(b.scenarioId));
  const worst = sortedByScore[0];
  const totalLikelihood = results.reduce((s, r) => s + r.likelihood, 0) || results.length || 1;
  const expectedStressedScore = round(results.reduce((s, r) => s + r.score * r.likelihood, 0) / totalLikelihood, 4);
  const killHits = results.flatMap((r) => r.killHits.map((k) => ({ scenarioId: r.scenarioId, ...k })));
  const killed = killHits.length > 0;
  const scoreDrop = round(Math.max(0, baseScore.score - worst.score), 4);
  const robustnessScore = round(clamp(1 - scoreDrop, 0, 1), 4);
  const killCategory = [...new Set(results.flatMap((r) => r.killHits.map(() => r.category)))];

  return {
    candidateId: candidate.id,
    baseScore: baseScore.score,
    criteriaCount: (spec.falsification_suite?.stop_loss_kill_criteria ?? []).length,
    scenariosTested: results.length,
    scenarios: results,
    worstScenario: {
      id: worst.scenarioId, category: worst.category, label: worst.label,
      score: worst.score, meetsFloors: worst.meetsFloors,
    },
    worstCaseScore: worst.score,
    expectedStressedScore,
    robustnessScore,
    scoreDrop,
    kills: killHits,
    killCategories: killCategory,
    killed,
    survivors: results.filter((r) => r.verdict === "survive").length,
    verdict: killed ? "fails-kill-criteria" : "survives-red-team",
    statement: killed
      ? "KILLED under adversarial stress: " + killHits.map((k) => k.statement ?? (k.criterionId ?? k.id)).join(" | ")
      : "Survives all " + results.length + " adversarial scenario(s); worst case '" + worst.label + "' score " + worst.score + " (base " + baseScore.score + "); " + killHits.length + " kill criteria triggered.",
    note: "Red-team stress scores are still model predictions; tier-2/3 physical boundary tests remain required.",
  };
}

export function redTeamPortfolio(spec, synthesis, opts = {}) {
  if (!synthesis || !Array.isArray(synthesis.ranked)) throw new Error("redTeamPortfolio requires a synthesis result");
  const topN = Number.isInteger(opts.topN) && opts.topN > 0 ? opts.topN : 5;
  const tested = synthesis.ranked.slice(0, topN);
  const reports = tested.map((c) => adversarialRedTeam(spec, c));
  const byId = new Map(reports.map((r) => [r.candidateId, r]));
  const survivors = tested.filter((c) => !byId.get(c.id).killed);
  const killed = reports.filter((r) => r.killed);
  return {
    tested: reports.length,
    reports,
    survivors,
    killed,
    recommended: survivors[0] ?? null,
    statement: reports.length === 0
      ? "No eligible candidate to red-team."
      : "Red-teamed top " + reports.length + " candidate(s): " + survivors.length + " survived, " + killed.length + " killed by stop-loss criteria. "
        + (survivors.length ? "Highest-scoring survivor: " + survivors[0].id + "." : "No survivor; revise the intervention space or relax the target instead of pushing a failed branch."),
  };
}

// ---------------------------------------------------------------------------
// Uncertainty calibration
// ---------------------------------------------------------------------------

export const EVIDENCE_SOURCES = Object.freeze([
  "formal-proof", "ground-truth", "mid-fidelity", "fast-oracle", "in-silico", "analogy",
]);

function normalizeSource(claim) {
  const raw = String(claim.source ?? claim.evidenceSource ?? "").trim().toLowerCase();
  if (EVIDENCE_SOURCES.includes(raw)) return raw;
  if (claim.inSilicoOnly === true || raw === "surrogate" || raw === "model") return "in-silico";
  if (raw === "analogy" || raw === "isomorphism") return "analogy";
  if (claim.tier === 3 || claim.tier === "3") return "ground-truth";
  if (claim.tier === 2 || claim.tier === "2") return "mid-fidelity";
  if (claim.tier === 1 || claim.tier === "1") return "fast-oracle";
  return "in-silico";
}

export function calibrateUncertainty(claim = {}) {
  const source = normalizeSource(claim);
  const text = claim.text ?? claim.claim ?? null;
  const replicated = claim.replicated === true;
  const controlled = claim.controlled === true;
  const preRegistered = claim.preRegistered === true;
  const kernelChecked = claim.kernelChecked === true;
  const independentLines = Number.isFinite(Number(claim.independentLines)) ? Math.max(0, Math.floor(Number(claim.independentLines))) : 1;
  const contradicted = claim.contradicted === true || claim.outcome === "refuted" || claim.refuted === true || source === "refuted";
  const missing = [];

  if (contradicted) {
    return {
      text, source, class: "contradicted", label: "Contradicted / refuted", confidence: 0, uncertainty: 1,
      allowedLanguage: "State as refuted or falsified for the tested scope; append to the negative-data ledger.",
      scope: claim.scope ?? "recorded test scope", missing: [], statement: "Contradicted by physical evidence; must be archived as negative data, not re-proposed unchanged.", epistemicClass: "contradicted",
    };
  }

  let cls;
  let confidence;
  let scope;
  let allowedLanguage;

  if (source === "formal-proof" && kernelChecked) {
    cls = "proven";
    confidence = 0.99;
    scope = claim.scope ?? "machine-checked formal statement within the logic's audited assumptions";
    allowedLanguage = "May be stated as formally proven within the stated logic and assumptions; this is not empirical proof of the physical world.";
    if (!claim.statementFormalized) missing.push("formalized statement audited against intent");
  } else {
    if (!kernelChecked && source === "formal-proof") missing.push("kernel-checked proof");
    const physical = source === "ground-truth" || source === "mid-fidelity";
    if (!physical) {
      if (source === "in-silico") missing.push("tier-2/3 physical oracle confirmation");
      if (source === "fast-oracle" || source === "analogy") missing.push("tier-2/3 confirmation beyond fast/analogical evidence");
    }
    if (!controlled) missing.push("controlled comparison");
    if (!replicated) missing.push("independent replication");
    if (!preRegistered) missing.push("pre-registration");

    if (source === "ground-truth" && replicated && controlled && preRegistered) {
      cls = "proven";
      confidence = round(clamp(0.90 + 0.02 * Math.min(independentLines, 3), 0.90, 0.97), 3);
      scope = claim.scope ?? "pre-registered, replicated, controlled tier-3 ground truth in the tested population/conditions";
      allowedLanguage = "May be stated as proven within the tested scope; generalisation beyond that scope still requires new evidence.";
    } else if (physical && controlled && (replicated || independentLines >= 2)) {
      cls = "strongly-supported";
      confidence = round(clamp(0.60 + (replicated ? 0.08 : 0) + (preRegistered ? 0.06 : 0) + 0.03 * Math.min(independentLines, 3) + (source === "ground-truth" ? 0.05 : 0), 0.55, 0.85), 3);
      scope = claim.scope ?? "consistent tier-2/3 physical evidence; not yet marketed as proven";
      allowedLanguage = "May be stated as strongly supported by physical evidence, not proven; name the missing replication or pre-registration.";
    } else if (source === "ground-truth" && controlled) {
      cls = "strongly-supported";
      confidence = round(clamp(0.60 + (preRegistered ? 0.05 : 0), 0.55, 0.78), 3);
      scope = claim.scope ?? "single controlled tier-3 result awaiting replication";
      allowedLanguage = "May be stated as strongly supported by one controlled ground-truth study, not proven.";
    } else if (physical && independentLines >= 2) {
      cls = "strongly-supported";
      confidence = round(clamp(0.55 + 0.03 * Math.min(independentLines, 3), 0.55, 0.75), 3);
      scope = claim.scope ?? "multiple independent physical lines without full replication/control";
      allowedLanguage = "May be stated as strongly supported by convergent physical evidence, not proven.";
    } else {
      cls = "speculative";
      const base = source === "ground-truth" ? 0.35 : source === "mid-fidelity" ? 0.30 : source === "fast-oracle" ? 0.20 : 0.12;
      confidence = round(clamp(base + (controlled ? 0.04 : 0) + (replicated ? 0.04 : 0), 0.05, 0.45), 3);
      scope = source === "in-silico" || source === "analogy"
        ? "in-silico / analogical hypothesis only"
        : claim.scope ?? "fast or uncontrolled physical observation only";
      allowedLanguage = source === "in-silico" || source === "analogy"
        ? "Must be stated as speculative / hypothesis only. Never claim a cure, proof or real-world effect from simulation or analogy."
        : "Must be stated as exploratory and unconfirmed until tier-2/3 evidence exists.";
    }
  }

  const uncertainty = round(1 - confidence, 3);
  return {
    text, source, class: cls, label: cls === "proven" ? "Proven within scope" : cls === "strongly-supported" ? "Strongly supported, not proven" : "Speculative / hypothesis only",
    confidence, uncertainty, uncertaintyRange: [round(clamp(uncertainty - 0.10, 0, 1), 3), round(clamp(uncertainty + 0.10, 0, 1), 3)],
    allowedLanguage, scope, missing,
    statement: cls + " (" + Math.round(confidence * 100) + "% confidence, uncertainty " + uncertainty + "): " + allowedLanguage,
    epistemicClass: cls,
  };
}

export function calibrateClaims(claims = []) {
  if (!Array.isArray(claims)) throw new Error("calibrateClaims requires an array");
  return claims.map((c) => calibrateUncertainty(c));
}

export function claimSummary(calibrations) {
  const counts = Object.fromEntries(EPISTEMIC_CLASSES.map((c) => [c, 0]));
  for (const c of calibrations) counts[c.class] = (counts[c.class] ?? 0) + 1;
  return {
    counts,
    statement: "Evidence classes: " + EPISTEMIC_CLASSES.map((c) => c + "=" + counts[c]).join(", ") + ". " + EVIDENCE_CLASS_RULE,
  };
}

export default {
  EPISTEMIC_CLASSES, EVIDENCE_CLASS_RULE, EVIDENCE_SOURCES, adversarialRedTeam,
  redTeamPortfolio, calibrateUncertainty, calibrateClaims, claimSummary,
};
