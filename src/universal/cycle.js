// The complete 8-stage Excellence Cycle + loop controller
// ----------------------------------------------------------------------------
//   frame -> survey -> craft -> simulate -> falsify -> verify -> learn -> report
//
// A closed loop, not a pipeline: every stage has an exit gate, Learn routes
// failures back to Frame/Survey/Craft (with permanent negative data and updated
// world-model priors), Verify selects the next max-information physical batch,
// and Report releases a six-section dossier only through the release gate.

import { getFieldAdapter } from "./adapters/index.js";
import { createProblemSpec, formalizeProblem, UNIVERSAL_HARD_LIMIT } from "./formalize.js";
import { surveyProblem } from "./survey.js";
import { craftCandidates } from "./craft.js";
import { simulateCandidates } from "./simulate.js";
import { falsifyCandidates } from "./falsify.js";
import { verifyCandidates } from "./verify.js";
import { learnFromCycle, ROUTING_RULES } from "./learn.js";
import {
  buildDossier, dossierIsComplete, renderDossierMarkdown, DOSSIER_SECTIONS,
} from "./report.js";
import { createNegativeLedger } from "./oracle.js";
import { clone, fnv1aHex } from "./util.js";

export const STAGE_ORDER = Object.freeze([
  "frame", "survey", "craft", "simulate", "falsify", "verify", "learn", "report",
]);
export const CYCLE_CONFIDENCE_TIERS = Object.freeze([
  "speculative", "simulated", "stress_tested", "oracle_verified", "field_proven",
]);
export const DEFAULT_CYCLE_BUDGETS = Object.freeze({
  computeUnits: 400,
  oracleBatches: 6,
  maxCycles: 50,
  infoGainFloor: 0.05,
});
export const CYCLE_HARD_LIMIT = "No stage may convert a surrogate, mechanistic or analogical result into physical proof. External verification and the dual-use human authorization gate are hard gates; post-deployment telemetry can always reopen the loop.";

function num(x, fallback) {
  return Number.isFinite(Number(x)) ? Number(x) : fallback;
}

export function createCycleController(opts = {}) {
  const budgets = opts.budgets ?? {};
  const maxCycles = Math.floor(num(opts.maxCycles ?? opts.max_cycles ?? budgets.maxCycles ?? budgets.max_cycles, DEFAULT_CYCLE_BUDGETS.maxCycles));
  return {
    run_id: String(opts.runId ?? opts.run_id ?? ("run-ae-" + (opts.seed ?? "default"))),
    current_stage: "frame",
    cycle_index: Number.isInteger(opts.cycleIndex ?? opts.cycle_index) ? (opts.cycleIndex ?? opts.cycle_index) : 0,
    compute_and_lab_budget: {
      remaining_compute_units: num(opts.computeUnits ?? opts.compute_units ?? budgets.computeUnits ?? budgets.remaining_compute_units, DEFAULT_CYCLE_BUDGETS.computeUnits),
      remaining_oracle_batches: Math.floor(num(opts.oracleBatches ?? opts.oracle_batches ?? budgets.oracleBatches ?? budgets.remaining_oracle_batches, DEFAULT_CYCLE_BUDGETS.oracleBatches)),
      max_cycles: Math.max(1, maxCycles),
      info_gain_floor: num(opts.infoGainFloor ?? opts.info_gain_floor ?? budgets.info_gain_floor, DEFAULT_CYCLE_BUDGETS.infoGainFloor),
    },
    evidence_ledger: {
      world_model_version: String(opts.worldModelVersion ?? opts.world_model_version ?? "1.0"),
      active_candidates: [],
      negative_archive: [],
      oracle_runs: [],
      confidence_tier: "speculative",
      uncertainty_envelope: null,
    },
    confidence_tier: "speculative",
    routing_rules: { ...ROUTING_RULES },
    telemetry_feedback: {
      post_release_hooks: [
        "primary metric below floor", "anti-metric above ceiling", "adverse-event signal",
        "sensor drift beyond calibration", "manufacturing tolerance excursion",
        "pathogen/pest mutation or weather anomaly", "cost or supply-chain shock",
      ],
      reopen_trigger: "Any primary metric below floor or anti-metric above ceiling on live telemetry -> increment cycle_index and re-enter Survey.",
      last_reopen: null,
    },
    stage_history: [],
    routing_log: [],
    status: "active",
    terminated: false,
  };
}

function normalizeController(input) {
  const base = createCycleController(input);
  if (!input.controller) return base;
  const c = clone(input.controller);
  return {
    ...base, ...c,
    run_id: c.run_id ?? base.run_id,
    current_stage: c.current_stage ?? base.current_stage,
    cycle_index: Number.isInteger(c.cycle_index) ? c.cycle_index : base.cycle_index,
    compute_and_lab_budget: { ...base.compute_and_lab_budget, ...(c.compute_and_lab_budget ?? {}) },
    evidence_ledger: { ...base.evidence_ledger, ...(c.evidence_ledger ?? {}) },
    telemetry_feedback: { ...base.telemetry_feedback, ...(c.telemetry_feedback ?? {}) },
    stage_history: Array.isArray(c.stage_history) ? c.stage_history : [],
    routing_log: Array.isArray(c.routing_log) ? c.routing_log : [],
    confidence_tier: c.confidence_tier ?? c.evidence_ledger?.confidence_tier ?? base.confidence_tier,
    routing_rules: { ...ROUTING_RULES, ...(c.routing_rules ?? {}) },
    status: c.status ?? "active",
    terminated: c.terminated === true,
  };
}

export function lockFrameContract(spec, formal) {
  const primary = spec.objective_metrics?.primary ?? [];
  const anti = spec.objective_metrics?.anti_metrics ?? [];
  const killCriteria = spec.falsification_suite?.stop_loss_kill_criteria ?? [];
  const costCeiling = spec.hard_constraints?.unit_cost_ceiling?.value;
  const safetyFloors = [
    ...(spec.hard_constraints?.safety_floor ? [spec.hard_constraints.safety_floor] : []),
    ...primary.filter((m) => /safety|harm|toxicity/i.test(String(m.id) + " " + String(m.label ?? ""))),
  ];
  const measurable = primary.length > 0
    && primary.every((m) => Number.isFinite(Number(m.threshold)))
    && anti.every((a) => Number.isFinite(Number(a.ceiling)))
    && killCriteria.length > 0
    && Number.isFinite(Number(costCeiling)) && Number(costCeiling) > 0
    && safetyFloors.length > 0
    && Array.isArray(spec.invariants) && spec.invariants.length > 0;
  const core = {
    specId: spec.id, domain: spec.domain, target: spec.target ?? null,
    feasibilityClass: formal?.triage?.feasibilityClass ?? spec.feasibility_class,
    reframed: formal?.triage?.verdict === "reframe",
    primaryThresholds: primary.map((m) => ({ id: m.id, threshold: m.threshold, weight: m.weight ?? 1 })),
    antiCeilings: anti.map((a) => ({ id: a.id, ceiling: a.ceiling, weight: a.weight ?? 1 })),
    safetyFloors: safetyFloors.map((s) => (typeof s === "number"
      ? { threshold: s }
      : { label: s.label ?? null, metric: s.metric ?? null, threshold: s.threshold ?? s.value ?? null })),
    costCeiling: { metric: "unit_cost_ceiling", value: Number(costCeiling), unit: spec.hard_constraints?.unit_cost_ceiling?.unit ?? null },
    killCriteria: killCriteria.map((k) => ({ id: k.id, metric: k.metric, operator: k.operator, threshold: k.threshold })),
    hardConstraints: clone(spec.hard_constraints ?? {}),
    invariants: clone(spec.invariants ?? []),
    measurable,
  };
  const hash = fnv1aHex(JSON.stringify(core));
  return {
    ...core,
    locked: true,
    signed: true,
    signatureType: "deterministic-contract-hash",
    signature: hash,
    hash,
    rule: "The Frame contract locks measurable thresholds, anti-metric ceilings, safety floors, cost ceiling, kill criteria and non-negotiable invariants before Survey. If success is not measurable, the cycle halts.",
  };
}

function adapterSummary(adapter) {
  return {
    id: adapter.id, label: adapter.label, domains: [...adapter.domains],
    bottleneck: adapter.bottleneck, hiddenState: adapter.hiddenState,
    fastOracle: adapter.fastOracle, hardRealityConstraint: adapter.hardRealityConstraint,
    impossibleTarget: adapter.impossibleTarget, feasibilityClass: adapter.feasibilityClass,
    clock: { ...adapter.clock },
  };
}

function earlyStop({ state, stoppedAt, reason, extra = {}, stageRecords = [], phase }) {
  state.terminated = true;
  state.status = "halted";
  state.stage_history = [...(state.stage_history ?? []), ...stageRecords];
  return {
    phase: phase ?? "EXCELLENCE-CYCLE",
    runId: state.run_id, cycleIndex: state.cycle_index, round: state.cycle_index,
    stopped: true, stoppedAt, reason,
    ...extra,
    controller: state,
    checks: { ok: true, stoppedEarly: true, hardLawRespected: true },
    hardLimit: CYCLE_HARD_LIMIT,
    statement: "Excellence cycle stopped at " + stoppedAt + ": " + reason,
  };
}

export function runExcellenceCycle(input = {}) {
  if (!input || typeof input !== "object") throw new Error("runExcellenceCycle requires an options object");
  const state = normalizeController(input);
  const stageRecords = [];
  const record = (stage, status, summary, extra = null) => {
    const rec = { stage, cycle: state.cycle_index, status, summary, ...(extra ?? {}) };
    stageRecords.push(rec);
    return rec;
  };

  if (state.terminated === true && input.resume !== true) {
    return {
      phase: "EXCELLENCE-CYCLE", runId: state.run_id, cycleIndex: state.cycle_index,
      stopped: true, stoppedAt: "controller-terminated",
      reason: "Controller branch is terminated. Supply resume: true with a fresh budget or new evidence to reopen.",
      controller: state, checks: { ok: true, controllerTerminated: true },
      hardLimit: CYCLE_HARD_LIMIT,
      statement: "Excellence cycle not run: controller branch is terminated.",
    };
  }
  if (state.cycle_index >= state.compute_and_lab_budget.max_cycles) {
    const rec = record("frame", "halted", "max_cycles cap reached");
    return earlyStop({
      state, stoppedAt: "controller-budget", stageRecords: [rec],
      reason: "max_cycles cap " + state.compute_and_lab_budget.max_cycles + " reached; branch terminates to prevent endless churn.",
      extra: { stageHistory: stageRecords },
    });
  }

  const options = input.options ?? {};
  const cycleIndex = state.cycle_index;
  const round = Number.isInteger(input.round) ? input.round : cycleIndex;

  // ---- 1. FRAME ----
  const baseSpec = input.problemSpec
    ? input.problemSpec
    : createProblemSpec(input.domain ?? "medicine", input.problem ?? {});
  const frameOptions = options.frame ?? {};
  const reframe = frameOptions.reframe !== false && options.reframe !== false;
  const formal = formalizeProblem(baseSpec, { reframe });
  const workingSpec = formal.spec;
  const adapter = getFieldAdapter(workingSpec.domain);
  const contract = lockFrameContract(workingSpec, formal);
  const frame = {
    stage: "FRAME",
    ok: formal.ok === true && contract.measurable === true,
    specId: workingSpec.id,
    domain: workingSpec.domain,
    target: workingSpec.target,
    originalTarget: baseSpec.target,
    feasibilityClass: formal.triage.feasibilityClass,
    verdict: formal.triage.verdict,
    reframed: formal.triage.verdict === "reframe",
    triage: formal.triage,
    signedProblemSpec: contract,
    thresholdsMeasurable: contract.measurable,
    statement: formal.statement + (contract.measurable
      ? " Contract locked (" + contract.hash + ") with " + contract.primaryThresholds.length + " primary floor(s), "
        + contract.antiCeilings.length + " anti-metric ceiling(s) and " + contract.killCriteria.length + " kill criterion(ies)."
      : " Target is NOT measurable: missing finite thresholds, kill criteria or invariants; halting before Survey."),
  };
  record("frame", frame.ok ? "locked" : "halted", frame.statement);
  if (!frame.ok) {
    const route = {
      rule: "on_frame_infeasible", ruleText: ROUTING_RULES.on_frame_infeasible,
      nextStage: "halt",
      action: formal.ok ? "halt_and_log (unmeasurable target)" : "reframe_to_legal_bound | halt_and_log",
      terminated: true, frozen: false, awaitingExternalOracle: false, flags: ["frame-halted"],
      reason: formal.ok ? "Target lacks measurable pass/fail thresholds or kill criteria." : "Target is physically impossible / failed hard-law triage and was not accepted for work.",
    };
    state.routing_log = [...(state.routing_log ?? []), {
      cycle_index: cycleIndex, stage: "frame", rule: route.rule, nextStage: route.nextStage,
      action: route.action, reason: route.reason, terminated: true, flags: route.flags,
    }];
    return earlyStop({
      state, stoppedAt: "frame", stageRecords,
      reason: route.reason,
      extra: {
        domain: workingSpec.domain, adapter: adapterSummary(adapter),
        frame, route, stagesRun: ["frame"], stageOrder: [...STAGE_ORDER],
      },
    });
  }

  // Reset termination flag if resumed explicitly; budget continues.
  state.terminated = false;

  // ---- 2. SURVEY ----
  const ledger = input.ledger ?? input.oracleProgram?.ledger ?? createNegativeLedger();
  if (typeof ledger.append !== "function" || typeof ledger.query !== "function" || typeof ledger.verify !== "function") {
    throw new Error("ledger must be an append-only negative-data ledger");
  }
  const survey = surveyProblem(workingSpec, {
    ledger, worldVersion: state.evidence_ledger.world_model_version,
  });
  record("survey", "mapped", survey.statement);
  if (state.evidence_ledger.world_model_version == null) state.evidence_ledger.world_model_version = survey.worldModel.version;

  // ---- 3. CRAFT ----
  const craftOpts = options.craft ?? {};
  const craft = craftCandidates(workingSpec, survey, {
    ...craftOpts,
    synthesis: options.synthesis ?? craftOpts.synthesis ?? {},
  });
  record("craft", craft.proposals.length ? "proposed" : "empty", craft.statement);

  // ---- 4. SIMULATE ----
  const remainingComputeBefore = state.compute_and_lab_budget.remaining_compute_units;
  const simOpts = { ...(options.simulate ?? {}) };
  const simulate = simulateCandidates(workingSpec, craft.proposals, {
    ...simOpts,
    computeBudget: Number.isFinite(Number(simOpts.computeBudget)) ? Number(simOpts.computeBudget) : remainingComputeBefore,
  });
  const remainingComputeAfter = Math.max(0, remainingComputeBefore - simulate.computeUnitsUsed);
  state.compute_and_lab_budget.remaining_compute_units = remainingComputeAfter;
  record("simulate", simulate.funnel.tier3Passed > 0 ? "survived" : "empty", simulate.statement);

  // ---- 5. FALSIFY ----
  const falsifyOpts = options.falsify ?? {};
  const falsification = falsifyCandidates(workingSpec, simulate.survivors, {
    seed: falsifyOpts.seed ?? options.falsifySeed ?? simulate.seed,
    ...(falsifyOpts.seed ? falsifyOpts : { ...falsifyOpts }),
  });
  record("falsify", falsification.survivors.length ? "survived" : "killed-or-empty", falsification.statement);

  // ---- 6. VERIFY ----
  const batchesBefore = state.compute_and_lab_budget.remaining_oracle_batches;
  const verifyOpts = options.verify ?? {};
  const verification = verifyCandidates(workingSpec, falsification.survivors, {
    ...verifyOpts,
    round,
    ledger,
    program: input.oracleProgram ?? options.oracleProgram ?? null,
    outcomes: input.oracleOutcomes ?? verifyOpts.outcomes ?? [],
    formalProofs: input.formalProofs ?? verifyOpts.formalProofs ?? [],
    allowNewBatch: batchesBefore > 0 && verifyOpts.allowNewBatch !== false,
  });
  if (verification.newBatchDispatched) {
    state.compute_and_lab_budget.remaining_oracle_batches = Math.max(0, batchesBefore - 1);
  }
  record("verify", verification.verifiedCandidates.length ? "verified" : (verification.outcomesProcessed ? "mismatch-or-partial" : "awaiting-oracle"), verification.statement);

  // ---- 7. LEARN ----
  const learnOpts = options.learn ?? {};
  const learning = learnFromCycle({
    spec: workingSpec, survey, craft, simulation: simulate,
    falsification, verification, ledger, controller: state, round,
    options: {
      ...learnOpts,
      infoGainFloor: state.compute_and_lab_budget.info_gain_floor,
      oracleBatchAvailable: batchesBefore > 0,
      remainingOracleBatches: state.compute_and_lab_budget.remaining_oracle_batches,
      remainingComputeUnits: remainingComputeAfter,
    },
  });
  record("learn", learning.route.terminated ? "terminated" : "routed", learning.statement);

  // Update controller evidence ledger from Learn.
  state.evidence_ledger.world_model_version = learning.worldUpdate.version;
  state.evidence_ledger.uncertainty_envelope = {
    meanMetricUncertainty: learning.priors.meanMetricUncertainty,
    calibrationN: verification.program?.calibration?.n ?? 0,
    brierScore: verification.program?.calibration?.brierScore ?? null,
    uncertaintyScale: verification.program?.uncertaintyScale ?? null,
    updatedAtCycle: cycleIndex,
  };
  state.evidence_ledger.negative_archive = [
    ...(state.evidence_ledger.negative_archive ?? []),
    ...learning.negativeArchive.appended.map((a) => ({
      cycle: cycleIndex, seq: a.seq, candidateId: a.candidateId, stage: a.stage,
      outcome: a.outcome, hash: a.hash,
    })),
  ];
  state.evidence_ledger.oracle_runs = [
    ...(state.evidence_ledger.oracle_runs ?? []),
    ...verification.ingestions.map((i) => ({
      cycle: cycleIndex, experimentId: i.record.experimentId, candidateId: i.record.candidateId,
      predicted: i.record.predictedProbability, observed: i.record.actual,
      residualError: i.record.brier, passed: i.record.passed, oracleTier: i.record.oracleTier,
      replicated: i.record.replicated === true,
    })),
  ];
  state.evidence_ledger.active_candidates = (falsification.survivors ?? []).map((c) => {
    const ver = verification.byCandidate?.[c.id] ?? c.verification ?? null;
    return {
      candidate_id: c.id,
      hypothesis: c.craft?.hypothesis ?? null,
      tier_passed: c.simulation?.tier3 ? 3 : c.simulation?.tier2 ? 2 : 1,
      uncertainty_score: learning.priors.meanMetricUncertainty,
      verification_status: ver?.status ?? "pending-oracle",
      confidence_tier: ver?.verified ? (ver.confidenceTier ?? "oracle_verified") : "stress_tested",
    };
  });

  // ---- 8. REPORT ----
  const reportOpts = options.report ?? {};
  const dossier = buildDossier({
    spec: workingSpec, survey, craft, simulation: simulate,
    falsification, verification, learning, ledger, controller: state,
    runId: state.run_id, round,
    options: { ...reportOpts, frame },
  });
  record("report", dossier.release.allowed ? "released" : "withheld", dossier.statement);

  const routed = learning.route;
  state.routing_log = [...(state.routing_log ?? []), {
    cycle_index: cycleIndex, stage: "learn", rule: routed.rule, nextStage: routed.nextStage,
    action: routed.action, reason: routed.reason, terminated: routed.terminated === true,
    awaitingExternalOracle: routed.awaitingExternalOracle === true, frozen: routed.frozen === true,
    flags: routed.flags ?? [],
  }];
  if (routed.frozen) state.status = "awaiting-human-authorization";
  else if (routed.terminated) state.status = "halted";
  else if (dossier.release.allowed) state.status = "released-for-handoff";
  else if (routed.awaitingExternalOracle) state.status = "awaiting-oracle";
  else if (routed.nextStage === "report") state.status = "released-for-handoff";
  else state.status = "active";
  state.terminated = routed.terminated === true;
  state.evidence_ledger.confidence_tier = dossier.confidenceTier;
  state.confidence_tier = dossier.confidenceTier;
  state.routing_rules = { ...ROUTING_RULES };
  state.current_stage = routed.nextStage === "halt" || routed.nextStage === "human-safety-board"
    ? "report"
    : (STAGE_ORDER.includes(routed.nextStage) ? routed.nextStage : "report");
  state.cycle_index = cycleIndex + 1;
  state.stage_history = [...(state.stage_history ?? []), ...stageRecords];

  const checks = {
    frameLocked: frame.ok === true && frame.signedProblemSpec.locked === true && frame.signedProblemSpec.measurable === true,
    surveyRankedBottlenecks: survey.bottlenecks.length > 0 && survey.edgeConfidence.every((e) => Number.isFinite(e.confidence)),
    craftFilteredAtGeneration: craft.synthesis.ranked.every((c) => c.prechecksPassed === true && c.meetsFloors === true && c.dualUse.cleared === true),
    simulateFunnelRan: Array.isArray(simulate.survivors) && simulate.computeUnitsUsed <= remainingComputeBefore + 1e-9,
    falsifyIndependent: falsification.independent === true && falsification.criticRole === "independent-adversarial-critic",
    verifyExternalOnly: verification.externalOracleOnly === true && verification.selfApprovalForbidden === true,
    noUnverifiedTierClaim: (dossier.confidenceTier !== "oracle_verified" && dossier.confidenceTier !== "field_proven") || verification.verifiedCandidates.length > 0,
    negativeDataPermanent: learning.negativeArchive.ledgerVerified === true && learning.negativeArchive.ledgerSummary.verified === true,
    reportSixSections: dossierIsComplete(dossier) && DOSSIER_SECTIONS.every((k) => dossier.sections[k]),
    dualUseGateRespected: dossier.release.physicalStepsEmitted === false
      || dossier.release.dualUseStatus === "cleared"
      || dossier.release.dualUseStatus === "authorized-for-bounded-step",
    budgetNonNegative: state.compute_and_lab_budget.remaining_compute_units >= 0
      && state.compute_and_lab_budget.remaining_oracle_batches >= 0,
  };
  checks.ok = Object.values(checks).every(Boolean);

  const report = {
    phase: "EXCELLENCE-CYCLE",
    runId: state.run_id,
    round,
    cycleIndex,
    domain: workingSpec.domain,
    adapter: adapterSummary(adapter),
    stageOrder: [...STAGE_ORDER],
    frame,
    survey,
    craft,
    simulate,
    falsify: falsification,
    verify: verification,
    learn: learning,
    report: dossier,
    dossier,
    route: routed,
    confidenceTier: dossier.confidenceTier,
    controller: state,
    oracleProgram: verification.program,
    ledger,
    renderDossier: () => renderDossierMarkdown(dossier),
    marks: stageRecords.map((r) => r.stage),
    checks,
    hardLimit: CYCLE_HARD_LIMIT,
    universalHardLimit: UNIVERSAL_HARD_LIMIT,
    statement: "Excellence cycle [" + workingSpec.domain + ", cycle " + cycleIndex + "] "
      + STAGE_ORDER.join(" -> ") + ": Frame " + frame.feasibilityClass + (frame.reframed ? " reframed" : "")
      + " -> Survey " + survey.bottlenecks.length + " bottleneck(s) / " + survey.priorFailures.entries.length + " prior dead end(s)"
      + " -> Craft " + craft.proposals.length + "/" + craft.synthesis.generated + " proposals"
      + " -> Simulate " + simulate.funnel.tier3Passed + "/" + simulate.funnel.entered + " tier-3 survivor(s)"
      + " -> Falsify " + falsification.survivors.length + "/" + falsification.tested + " survivor(s)"
      + " -> Verify " + verification.verifiedCandidates.length + " verified, " + verification.pending.length + " pending, " + verification.refuted.length + " refuted"
      + " -> Learn world " + learning.worldUpdate.version + ", archived " + learning.negativeArchive.appended.length + ", route " + routed.rule + " -> " + routed.nextStage
      + " -> Report " + dossier.release.status + " at " + dossier.confidenceTier + " confidence.",
  };
  return report;
}

/**
 * Post-release monitoring hook: a live telemetry anomaly reopens a fresh
 * cycle at Survey (never silently re-certifies the deployed design) and
 * records the trigger in controller.telemetry_feedback.last_reopen.
 */
export function telemetryReopen(controller, telemetry = {}) {
  if (!controller || typeof controller !== "object") throw new Error("telemetryReopen requires a cycle controller");
  const nextCycle = Number.isInteger(controller.cycle_index) ? controller.cycle_index + 1 : 1;
  const next = clone(controller);
  const trigger = String(telemetry.trigger ?? telemetry.metric ?? telemetry.reason ?? "telemetry threshold breach");
  next.current_stage = "survey";
  next.cycle_index = nextCycle;
  next.status = "active";
  next.terminated = false;
  next.confidence_tier = "speculative";
  next.evidence_ledger = { ...(next.evidence_ledger ?? {}), confidence_tier: "speculative" };
  next.telemetry_feedback = {
    ...(next.telemetry_feedback ?? {}),
    last_reopen: {
      trigger,
      detail: telemetry.detail ?? null,
      observed: telemetry.observed ?? null,
      at: telemetry.at ?? null,
      reopensAt: "survey",
      cycle_index: nextCycle,
      rule: "A telemetry-triggered reopen invalidates release confidence until the reopened cycle re-verifies externally.",
    },
  };
  return next;
}

export function excellenceCycleSummary(report) {
  if (!report) return null;
  return {
    runId: report.runId,
    cycleIndex: report.cycleIndex,
    domain: report.domain,
    stages: report.stageOrder,
    frame: report.frame ? { feasibilityClass: report.frame.feasibilityClass, reframed: report.frame.reframed, contractHash: report.frame.signedProblemSpec?.hash } : null,
    survey: report.survey ? { bottlenecks: report.survey.bottlenecks?.length, priorFailures: report.survey.priorFailures?.entries?.length, worldVersion: report.survey.worldModel?.version } : null,
    craft: report.craft ? { proposals: report.craft.proposals?.length, generated: report.craft.synthesis?.generated, excludedDeadEnds: report.craft.excludedPriorDeadEnds?.length } : null,
    simulate: report.simulate ? { funnel: report.simulate.funnel, computeUnitsUsed: report.simulate.computeUnitsUsed } : null,
    falsify: report.falsify ? { tested: report.falsify.tested, survivors: report.falsify.survivors?.length, killed: report.falsify.killed?.length } : null,
    verify: report.verify ? {
      verified: report.verify.verifiedCandidates?.length, pending: report.verify.pending?.length,
      refuted: report.verify.refuted?.length, selectedExperiments: report.verify.selection?.selected?.length,
      maxEig: report.verify.maxExpectedInformationGain, protocolHash: report.verify.protocol?.protocolHash,
    } : null,
    learn: report.learn ? {
      worldVersion: report.learn.worldUpdate?.version, archived: report.learn.negativeArchive?.appended?.length,
      routeRule: report.learn.route?.rule, nextStage: report.learn.route?.nextStage, terminated: report.learn.route?.terminated,
    } : null,
    report: report.report ? {
      dossierId: report.report.dossierId, releaseStatus: report.report.release?.status,
      confidenceTier: report.report.confidenceTier, sections: report.report.sectionOrder,
      withheldReasons: report.report.release?.withheldReasons,
    } : null,
    confidenceTier: report.confidenceTier,
    route: report.route ? { rule: report.route.rule, nextStage: report.route.nextStage, action: report.route.action, terminated: report.route.terminated } : null,
    controllerStatus: report.controller?.status,
    checks: report.checks,
    statement: report.statement,
  };
}

export default {
  STAGE_ORDER, CYCLE_CONFIDENCE_TIERS, DEFAULT_CYCLE_BUDGETS, CYCLE_HARD_LIMIT,
  createCycleController, lockFrameContract, runExcellenceCycle, excellenceCycleSummary,
  telemetryReopen, renderDossierMarkdown, ROUTING_RULES,
};
