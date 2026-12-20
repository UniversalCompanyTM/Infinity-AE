// Stage 8 — Report: release-gated dossier with six fixed sections
// ----------------------------------------------------------------------------
// A Report is never "here is the answer". A dossier is released only after
// external verification, adversarial survival, dual-use clearance and
// reproducibility checks. It contains: (1) Verdict & Confidence Tag,
// (2) Reproducible Blueprint, (3) Failure Boundary Map, (4) Cost, Supply &
// Equity Audit, (5) Negative-Data Summary, (6) Monitoring & Kill-Switch Spec.
// Otherwise the dossier is emitted WITHHELD with explicit reasons.

import { dualUseRiskFilter, authorizeDualUse, gatePhysicalSteps } from "./dual-use.js";
import { UNIVERSAL_HARD_LIMIT } from "./formalize.js";
import { resolveRoleContract, stampRoleContract, executionAuthorityForTier } from "./role-contract.js";
import { round } from "./util.js";

export const DOSSIER_VERSION = "1.0";
export const DOSSIER_SECTIONS = Object.freeze([
  "verdictAndConfidenceTag", "reproducibleBlueprint", "failureBoundaryMap",
  "costSupplyEquityAudit", "negativeDataSummary", "monitoringKillSwitchSpec",
]);
export const CONFIDENCE_TIERS = Object.freeze([
  "speculative", "simulated", "stress_tested", "oracle_verified", "field_proven",
]);
export const CONFIDENCE_TIER_RULE = "Confidence rises only with evidence: speculative (unscreened/in-silico only) < simulated (seeded surrogate passed) < stress_tested (survived independent adversarial falsification) < oracle_verified (external tier-3 replicated/controlled/pre-registered result or kernel-checked proof) < field_proven (post-deployment field evidence within protocol scope).";
export const REPORT_HARD_LIMIT = "A released dossier is verified only within its registered protocol and tested scope. It is not a cure claim, not proof outside scope, and not permission to bypass the dual-use human authorization gate.";

const LANGUAGE = Object.freeze({
  speculative: "Speculative only: in-silico or unverified; do not claim effect, cure or proof from this material.",
  simulated: "Simulated only: passed a seeded deterministic surrogate funnel; not physically validated.",
  stress_tested: "Stress-tested in-model only: survived independent adversarial falsification; external oracle verification is still pending.",
  oracle_verified: "Externally verified within the registered protocol and tested scope; not field-proven. Generalisation beyond scope requires new evidence.",
  field_proven: "Field-verified within the registered protocol and tested scope; continue telemetry monitoring and reopen on any threshold breach.",
});

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

export function candidateConfidenceTier(verificationRecord, { inFalsifySurvivors = false, inSimSurvivors = false } = {}) {
  if (verificationRecord?.status === "field-verified" && verificationRecord.verified) return "field_proven";
  if (verificationRecord?.verified && ["oracle-verified"].includes(verificationRecord.status)) return "oracle_verified";
  if (inFalsifySurvivors) return "stress_tested";
  if (inSimSurvivors) return "simulated";
  return "speculative";
}

function resolveDualUse(candidate, options) {
  if (!candidate) return null;
  let gate = candidate.dualUse
    ? { ...candidate.dualUse }
    : dualUseRiskFilter({ dualUseRisk: 0, flags: [] });
  const auth = options?.authorizations?.[candidate.id] ?? options?.dualUseAuthorizations?.[candidate.id] ?? null;
  if (gate.status === "requires-human-authorization" && auth) {
    const res = authorizeDualUse(gate, auth);
    if (res.authorized) gate = res.gate;
  }
  return gate;
}

function buildMetricsAudit(spec, candidate) {
  if (!candidate) return { primary: [], anti: [], allWithinBound: false };
  const primary = (spec.objective_metrics?.primary ?? []).map((m) => {
    const value = candidate.metrics?.[m.id] ?? null;
    const passed = typeof value === "number" && value + 1e-9 >= m.threshold;
    return {
      metric: m.id, label: m.label, kind: "primary", value, threshold: m.threshold,
      margin: typeof value === "number" ? round(value - m.threshold, 4) : null, passed,
    };
  });
  const anti = (spec.objective_metrics?.anti_metrics ?? []).map((a) => {
    const value = candidate.metrics?.[a.id] ?? null;
    const passed = typeof value === "number" && value - 1e-9 <= a.ceiling;
    return {
      metric: a.id, label: a.label, kind: "anti", value, ceiling: a.ceiling,
      margin: typeof value === "number" ? round(a.ceiling - value, 4) : null, passed,
    };
  });
  return { primary, anti, allWithinBound: [...primary, ...anti].every((x) => x.passed) };
}

function buildMonitoring(spec, candidate, controller) {
  const indicators = [
    ...(spec.objective_metrics?.primary ?? []).map((m) => ({
      metric: m.id, label: m.label, kind: "primary", direction: "below-floor",
      threshold: m.threshold, source: "field telemetry / post-deployment monitoring",
      action: "halt scale-up, append finding to negative ledger, reopen cycle at Survey",
    })),
    ...(spec.objective_metrics?.anti_metrics ?? []).map((a) => ({
      metric: a.id, label: a.label, kind: "anti", direction: "above-ceiling",
      ceiling: a.ceiling, source: "field telemetry / post-deployment monitoring",
      action: "halt scale-up, append finding to negative ledger, reopen cycle at Survey",
    })),
  ];
  const killCriteria = (spec.falsification_suite?.stop_loss_kill_criteria ?? []).map((k) => ({
    id: k.id, metric: k.metric, operator: k.operator, threshold: k.threshold, statement: k.statement,
  }));
  const defaultHooks = [
    "primary metric below floor", "anti-metric above ceiling", "adverse-event signal",
    "sensor drift beyond calibration", "manufacturing tolerance excursion",
    "pathogen/pest mutation or weather anomaly", "cost or supply-chain shock",
  ];
  return {
    title: "Monitoring & Kill-Switch Spec",
    candidateId: candidate?.id ?? null,
    confidenceTier: candidate?.verification?.confidenceTier ?? "speculative",
    indicators,
    killCriteria,
    killSwitch: {
      trigger: "Any registered kill criterion, primary floor breach, anti-metric ceiling breach or severe adverse signal.",
      actions: [
        "halt deployment or scale-up immediately",
        "revoke bounded authorization if one was granted",
        "append the event and boundary condition to the append-only negative-data ledger",
        "reopen at Survey with cycle_index + 1 and re-run Frame/Survey/Craft",
      ],
    },
    telemetryFeedback: {
      postReleaseHooks: [...new Set([...(controller?.telemetry_feedback?.post_release_hooks ?? []), ...defaultHooks])],
      reopenTrigger: controller?.telemetry_feedback?.reopen_trigger
        ?? "Any primary metric below floor or anti-metric above ceiling on live telemetry -> increment cycle_index and re-enter Survey.",
    },
    rule: "Post-deployment anomalies automatically seed a fresh Survey pass; no deployed solution is considered permanently verified.",
  };
}

export function buildDossier(input = {}) {
  const {
    spec, survey, craft, simulation, falsification, verification, learning, ledger,
    controller, runId = "run-ae-default", round = 0, options = {},
  } = input;
  if (!spec || typeof spec !== "object") throw new Error("buildDossier requires a spec");
  if (!verification) throw new Error("buildDossier requires verification results");
  if (!learning) throw new Error("buildDossier requires learning results");
  const roleContract = resolveRoleContract(options.roleContract ?? input.roleContract ?? null);
  const roleStamp = stampRoleContract(roleContract);
  const executionAuthority = executionAuthorityForTier(roleContract.operating_tier);

  const verifiedList = [...(verification.verifiedCandidates ?? [])]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id));
  const survivorList = [...(falsification?.survivors ?? [])]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id));
  const candidate = verifiedList[0] ?? survivorList[0] ?? null;
  const candidateId = candidate?.id ?? null;
  const verificationRecord = candidateId
    ? (verification.byCandidate?.[candidateId] ?? candidate?.verification ?? null)
    : null;
  const inFalsifySurvivors = !!candidateId && (falsification?.survivorIds ?? falsification?.survivors?.map((c) => c.id) ?? []).includes(candidateId);
  const inSimSurvivors = !!candidateId && (simulation?.survivors ?? []).some((c) => c.id === candidateId);
  const hasAnyOracleEvidence = verification.outcomesProcessed > 0
    || (verification.verifiedCandidates?.length ?? 0) > 0
    || (verification.pending?.length ?? 0) > 0
    || (verification.refuted?.length ?? 0) > 0;
  // With an admissible oracle in place, surviving Falsify upgrades the tier.
  // When no admissible external oracle exists yet, no upgrade is allowed.
  const oracleEvidenceAvailable = hasAnyOracleEvidence || verification.oracleAvailable !== false;
  const confidenceTier = candidate
    ? candidateConfidenceTier(verificationRecord, {
        inFalsifySurvivors: inFalsifySurvivors && oracleEvidenceAvailable,
        inSimSurvivors: inSimSurvivors && !inFalsifySurvivors,
      })
    : "speculative";
  const dualUseGate = resolveDualUse(candidate, options);
  const safetyFreeze = learning.route?.nextStage === "human-safety-board" || learning.route?.frozen === true;
  const verified = confidenceTier === "oracle_verified" || confidenceTier === "field_proven";
  const dualUseAllowed = !!dualUseGate && (dualUseGate.status === "cleared" || dualUseGate.status === "authorized-for-bounded-step");
  const potentialSteps = (candidate?.layers ?? []).map((l) => "Implement " + l.layer + " layer: " + l.label + " [" + l.optionId + "]");
  const gateResult = candidate
    ? gatePhysicalSteps({ physicalSteps: potentialSteps, dualUse: candidate.dualUse ?? dualUseGate }, dualUseGate)
    : { emitted: false, steps: [], withheldStepCount: 0, statement: "No candidate; no physical steps." };

  const withheldReasons = [];
  if (!candidate) withheldReasons.push("No candidate survived Craft, Simulate and Falsify.");
  if (candidate && !inFalsifySurvivors) withheldReasons.push("Candidate has not survived the independent Falsify stage.");
  if (candidate && !verified) {
    withheldReasons.push(verificationRecord?.status === "refuted"
      ? "Candidate was refuted by the external oracle."
      : "External verification pending: " + ((verificationRecord?.missing ?? []).join(", ") || "no verified external outcome"));
  }
  if (candidate && !dualUseAllowed) {
    withheldReasons.push(dualUseGate?.status === "prohibited"
      ? "Dual-use gate prohibits this capability; it can never be authorized."
      : "Dual-use human authorization gate not satisfied; " + (dualUseGate?.summary ?? "authorization required"));
  }
  if (safetyFreeze) withheldReasons.push("Human safety board freeze is active.");
  const releaseAllowed = withheldReasons.length === 0;
  const physicalStepsEmitted = releaseAllowed && gateResult.emitted === true;
  const physicalSteps = physicalStepsEmitted ? [...gateResult.steps] : [];
  const withheldStepCount = potentialSteps.length - physicalSteps.length;

  const candidateReport = (falsification?.reports ?? []).find((r) => r.candidateId === candidateId) ?? null;
  const falsifyBlock = candidate?.falsify ?? null;
  const envelope = falsifyBlock?.safeOperatingEnvelope ?? candidateReport?.safeOperatingEnvelope ?? null;
  const ablation = falsifyBlock?.ablation ?? candidateReport?.ablation ?? null;
  const proposal = (craft?.proposals ?? []).find((p) => p.id === candidateId) ?? null;
  const sim = candidate?.simulation ?? null;

  const worldVersion = learning.worldUpdate?.version ?? survey?.worldModel?.version ?? "1.0";
  const specHash = options.frame?.signedProblemSpec?.hash ?? null;
  const metricsAudit = buildMetricsAudit(spec, candidate);

  // 1. Verdict & Confidence Tag
  const verdictAndConfidenceTag = {
    title: "Verdict & Confidence Tag",
    candidateId,
    verdict: releaseAllowed ? "released-for-verified-handoff" : "withheld",
    confidenceTier,
    confidenceTierMeaning: LANGUAGE[confidenceTier],
    confidenceTierRule: CONFIDENCE_TIER_RULE,
    allowedLanguage: LANGUAGE[confidenceTier],
    verificationStatus: verificationRecord?.status ?? "not-tested",
    verificationMethod: verificationRecord?.method ?? null,
    verificationScope: verificationRecord?.scope ?? "no verified scope",
    scores: candidate ? {
      synthesisScore: candidate.score ?? null,
      simulationTier3Interval: sim?.interval ?? null,
      simulationTailRisk: sim?.tailRisk ?? null,
      falsificationWorstStressScore: envelope?.worstStressScore ?? null,
      criticWorstScore: falsifyBlock?.independentCriticSweep?.worstScore ?? null,
      robustnessScore: falsifyBlock?.adversarial?.robustnessScore ?? null,
    } : null,
    calibration: {
      brierScore: verification.program?.calibration?.brierScore ?? null,
      calibrationN: verification.program?.calibration?.n ?? 0,
      uncertaintyScale: verification.program?.uncertaintyScale ?? null,
    },
    dualUse: dualUseGate ? { status: dualUseGate.status, risk: dualUseGate.risk, flags: dualUseGate.flags, statement: dualUseGate.summary } : null,
    statement: candidate
      ? "Verdict for " + candidateId + ": " + (releaseAllowed ? "released for verified handoff" : "withheld") + " at confidence tier "
        + confidenceTier + ". " + LANGUAGE[confidenceTier]
      : "No candidate available; dossier withheld at speculative confidence tier.",
  };

  // 2. Reproducible Blueprint
  const reproducibleBlueprint = {
    title: "Reproducible Blueprint",
    candidateId,
    layers: candidate?.layers ?? [],
    optionIds: candidate?.optionIds ?? [],
    metrics: candidate?.metrics ? clone(candidate.metrics) : null,
    mechanisticHypothesis: proposal?.craft?.hypothesis ?? candidate?.craft?.hypothesis ?? null,
    testablePredictions: proposal?.craft?.testablePredictions ?? candidate?.craft?.testablePredictions ?? [],
    reproducibility: {
      specHash,
      worldModelVersion: worldVersion,
      simulationSeed: simulation?.seed ?? null,
      falsifySeed: falsification?.seed ?? null,
      simulationConfig: simulation?.tierConfig ?? null,
      scoringFormula: "score = clamp(sum(primary weight_i * metric_i) - 0.5 * sum(anti weight_j * anti_j), 0, 1); floors and anti ceilings are hard gates before ranking.",
      protocol: verification.protocol ? {
        id: verification.protocol.id, version: verification.protocol.version,
        protocolHash: verification.protocol.protocolHash, locked: verification.protocol.locked, blinded: verification.protocol.blinded,
      } : null,
      oracleProgram: {
        batchBudget: verification.program?.batchBudget ?? null,
        experimentsPlanned: verification.program?.experiments?.length ?? 0,
        outcomesIngested: verification.program?.history?.length ?? 0,
      },
    },
    physicalSteps: physicalSteps,
    physicalStepsWithheld: withheldStepCount,
    physicalStepsRule: "Physical synthesis/deployment steps are emitted only when external verification and the dual-use gate are both cleared.",
    statement: candidate
      ? "Blueprint for " + candidateId + " is reproducible from the registered seed, config and protocol hash; "
        + (physicalStepsEmitted ? physicalSteps.length + " physical step(s) released under verified handoff." : withheldStepCount + " physical step(s) withheld pending release gate.")
      : "No blueprint: no candidate survived.",
  };

  // 3. Failure Boundary Map
  const failureBoundaryMap = {
    title: "Failure Boundary Map",
    candidateId,
    worstScenario: falsifyBlock?.adversarial?.worstScenario ?? candidateReport?.adversarial?.worstScenario ?? null,
    safeOperatingEnvelope: envelope,
    simulationIntervals: sim ? {
      tier2: sim.tier2?.interval ?? null, tier3: sim.tier3?.interval ?? null,
      tailRisk: sim.tier3?.tailRisk ?? null, tier3P05: sim.tier3?.p05 ?? null,
    } : null,
    counterexamples: (falsification?.discrepancies ?? []).filter((d) => d.candidateId === candidateId),
    killedScenarios: (candidateReport?.adversarial?.scenarios ?? []).filter((s) => s.verdict === "kill").map((s) => ({
      scenarioId: s.scenarioId, label: s.label, category: s.category, score: s.score, killHits: s.killHits, floorFailures: s.floorFailures,
    })),
    ablation: ablation ? {
      essentialOptionIds: ablation.essentialOptionIds,
      removableOptionIds: ablation.removableOptionIds,
      zeroMarginLayers: ablation.zeroMarginLayers,
    } : null,
    statement: envelope
      ? "Failure boundary: works in-model within the mapped bounds; worst registered stress is '"
        + (envelope.worstScenarioId ?? "n/a") + "' (score " + (envelope.worstStressScore ?? "n/a") + "); outside this envelope the candidate is untested and may fail. "
        + (ablation?.zeroMarginLayers?.length ? "Zero-margin layers flagged: " + ablation.zeroMarginLayers.map((l) => l.optionId).join(", ") + "." : "No zero-margin layers flagged.")
      : "No failure boundary map: no candidate survived Falsify.",
  };

  // 4. Cost, Supply & Equity Audit
  const hc = spec.hard_constraints ?? {};
  const costSupplyEquityAudit = {
    title: "Cost, Supply & Equity Audit",
    candidateId,
    cost: candidate ? { ...candidate.cost } : null,
    supplyAndManufacturingGates: candidate ? clone(candidate.gates) : null,
    hardConstraints: {
      safetyFloor: hc.safety_floor ?? null,
      unitCostCeiling: hc.unit_cost_ceiling ?? null,
      deploymentEnvironment: hc.deployment_environment ?? null,
      equityAndAccess: hc.equity_and_access ?? null,
    },
    metricAudit: metricsAudit,
    passed: !!candidate && candidate.prechecksPassed === true && candidate.cost?.passed === true && metricsAudit.allWithinBound,
    equityNote: "Cost, access and gate values are surrogate estimates; a procurement quote and field equity audit are required before deployment.",
    statement: candidate
      ? "Cost share " + candidate.cost?.share + " / ceiling " + candidate.cost?.ceiling + "; generation-time gates "
        + (candidate.gates?.passed ? "passed" : "failed") + "; metric bounds " + (metricsAudit.allWithinBound ? "met" : "breached")
        + "; surrogate estimates only until field-verified."
      : "No cost/supply/equity audit: no candidate survived.",
  };

  // 5. Negative-Data Summary
  let problemEntries = [];
  let ledgerSummary = learning.negativeArchive?.ledgerSummary ?? null;
  if (ledger && typeof ledger.query === "function") {
    if (!ledgerSummary) ledgerSummary = ledger.summary();
    problemEntries = ledger.query({ problemId: spec.id });
  }
  const negativeDataSummary = {
    title: "Negative-Data Summary",
    domain: spec.domain,
    problemId: spec.id,
    ledger: ledgerSummary,
    relevantEntries: problemEntries.slice(-10).map((e) => ({
      seq: e.seq, hypothesis: e.hypothesis, outcome: e.outcome,
      evidenceTier: e.evidenceTier, summary: e.summary, tags: e.tags, hash: e.hash,
    })),
    archivedThisCycle: learning.negativeArchive?.appended ?? [],
    oracleFailuresArchived: learning.negativeArchive?.oracleFailuresArchived ?? 0,
    rule: "Negative data is permanent and hash-chained: failed hypotheses, dead ends and boundary conditions remain queryable so no future cycle repeats them unchanged.",
    statement: "Negative ledger n=" + (ledgerSummary?.length ?? 0) + ", hash-chain verified=" + (ledgerSummary?.verified ?? false)
      + "; archived " + (learning.negativeArchive?.appended?.length ?? 0) + " new finding(s) this cycle; "
      + problemEntries.length + " entry(ies) tied to this problem.",
  };

  // 6. Monitoring & Kill-Switch Spec
  const monitoringKillSwitchSpec = buildMonitoring(spec, candidate, controller);

  const sections = {
    verdictAndConfidenceTag, reproducibleBlueprint, failureBoundaryMap,
    costSupplyEquityAudit, negativeDataSummary, monitoringKillSwitchSpec,
  };

  const dossier = {
    role_contract: roleContract,
    role_contract_stamp: roleStamp,
    type: "excellence-dossier",
    dossierId: "dossier:" + runId + ":" + round + ":" + (candidateId ?? "none"),
    runId, round, version: DOSSIER_VERSION,
    domain: spec.domain, problemId: spec.id,
    status: releaseAllowed ? "released-for-verified-handoff" : "complete-withheld",
    candidateId,
    confidenceTier,
    sectionOrder: [...DOSSIER_SECTIONS],
    sections,
    release: {
      status: releaseAllowed ? "released-for-verified-handoff" : "withheld",
      allowed: releaseAllowed,
      withheldReasons,
      dualUseStatus: dualUseGate?.status ?? "not-applicable",
      humanAuthorizationRequired: dualUseGate?.status === "requires-human-authorization",
      humanSafetyBoardRequired: safetyFreeze,
      physicalStepsEmitted,
      steps: physicalSteps,
      withheldStepCount,
      operatingTier: roleContract.operating_tier,
      executionAuthority,
      physicalStepsExecutedByEngine: false,
      statement: releaseAllowed
        ? "Release gate passed: external verification and dual-use clearance satisfied; " + physicalSteps.length + " bounded physical/handoff step(s) released with telemetry hooks."
        : "Release gate WITHHELD: " + (withheldReasons.join(" | ") || "not all gates satisfied") + ". Hold deployment and resolve reasons before any physical step.",
    },
    hardLimit: REPORT_HARD_LIMIT,
    statement: candidate
      ? "Dossier " + (releaseAllowed ? "released" : "withheld") + " for " + candidateId + " at " + confidenceTier + " tier; release gate: " + (releaseAllowed ? "passed" : "withheld (" + withheldReasons.length + " reason(s))") + "."
      : "Dossier withheld: no candidate survived; six sections emitted empty.",
  };
  return dossier;
}

export function dossierIsComplete(dossier) {
  return !!dossier && !!dossier.sections && DOSSIER_SECTIONS.every((k) => dossier.sections[k] && typeof dossier.sections[k] === "object")
    && !!dossier.release && typeof dossier.release.allowed === "boolean";
}

export function renderDossierMarkdown(dossier) {
  if (!dossier || typeof dossier !== "object") throw new Error("renderDossierMarkdown requires a dossier");
  const s = dossier.sections ?? {};
  const L = [];
  const add = (x = "") => L.push(x);
  add("# Infinity Æ — Excellence Dossier");
  add("");
  const rc = dossier.role_contract;
  if (rc) {
    add("> **Role contract:** " + rc.engine_name + " v" + rc.version + " | tier `" + rc.operating_tier
      + "` | verbosity `" + rc.reporting_format?.verbosity + "` | hash `" + rc.hash + "`");
    add("> " + (dossier.role_contract_stamp?.statement ?? ""));
    add("> Execution authority: handoff artifacts only; the engine never executes physical, lab or deployment steps. " + REPORT_HARD_LIMIT);
    add("");
  }
  add("- Dossier: `" + dossier.dossierId + "` (v" + dossier.version + ")");
  add("- Field: **" + dossier.domain + "** | Problem: `" + dossier.problemId + "`");
  add("- Candidate: `" + (dossier.candidateId ?? "none") + "`");
  add("- Confidence tier: **" + dossier.confidenceTier + "**");
  add("- Release: **" + dossier.release.status + "**");
  add("");
  add("## 1. " + s.verdictAndConfidenceTag.title);
  add(s.verdictAndConfidenceTag.statement);
  add("");
  add("**Allowed language:** " + s.verdictAndConfidenceTag.allowedLanguage);
  if (s.verdictAndConfidenceTag.scores) {
    add("");
    add("```json");
    add(JSON.stringify(s.verdictAndConfidenceTag.scores, null, 2));
    add("```");
  }
  add("");
  add("## 2. " + s.reproducibleBlueprint.title);
  add(s.reproducibleBlueprint.statement);
  add("");
  for (const l of s.reproducibleBlueprint.layers ?? []) add("- " + l.layer + ": " + l.label + " (`" + l.optionId + "`)");
  add("");
  add("```json");
  add(JSON.stringify(s.reproducibleBlueprint.reproducibility, null, 2));
  add("```");
  add("");
  add("## 3. " + s.failureBoundaryMap.title);
  add(s.failureBoundaryMap.statement);
  for (const b of s.failureBoundaryMap.safeOperatingEnvelope?.metricBounds ?? []) {
    add("- " + b.metric + " (" + b.kind + "): nominal " + b.nominal + ", worst-stress " + b.worstStress + ", "
      + (b.kind === "primary" ? "floor " + b.threshold : "ceiling " + b.ceiling) + ", headroom " + b.headroom + (b.withinBound ? " ✓" : " ✗"));
  }
  add("");
  add("## 4. " + s.costSupplyEquityAudit.title);
  add(s.costSupplyEquityAudit.statement);
  add("");
  add("```json");
  add(JSON.stringify({
    cost: s.costSupplyEquityAudit.cost,
    gates: s.costSupplyEquityAudit.supplyAndManufacturingGates,
    hardConstraints: s.costSupplyEquityAudit.hardConstraints,
  }, null, 2));
  add("```");
  add("");
  add("## 5. " + s.negativeDataSummary.title);
  add(s.negativeDataSummary.statement);
  for (const e of s.negativeDataSummary.archivedThisCycle ?? []) add("- seq " + e.seq + " [" + e.outcome + "] " + e.hypothesis + " — " + e.summary);
  for (const e of s.negativeDataSummary.relevantEntries ?? []) add("- ledger #" + e.seq + " [" + e.outcome + "] " + e.hypothesis + " — " + e.summary);
  add("");
  add("## 6. " + s.monitoringKillSwitchSpec.title);
  add("Reopen trigger: " + s.monitoringKillSwitchSpec.telemetryFeedback.reopenTrigger);
  add("");
  for (const ind of s.monitoringKillSwitchSpec.indicators) {
    add("- " + ind.metric + " (" + ind.kind + "): " + (ind.direction === "below-floor" ? "floor " + ind.threshold : "ceiling " + ind.ceiling) + " → " + ind.action);
  }
  add("");
  add("**Kill switch:** " + s.monitoringKillSwitchSpec.killSwitch.trigger);
  for (const a of s.monitoringKillSwitchSpec.killSwitch.actions) add("- " + a);
  add("");
  add("---");
  add("**Hard limit:** " + dossier.hardLimit);
  add("");
  return L.join("\n");
}

export default {
  DOSSIER_VERSION, DOSSIER_SECTIONS, CONFIDENCE_TIERS, CONFIDENCE_TIER_RULE, REPORT_HARD_LIMIT,
  candidateConfidenceTier, buildDossier, dossierIsComplete, renderDossierMarkdown,
};
