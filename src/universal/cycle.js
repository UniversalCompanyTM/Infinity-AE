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
import {
  resolveRoleContract, stampRoleContract, applyMidRunOverrides, cycleFocusFor,
  assessRequiredArtifacts, designOracleProbe, ROLE_HARD_LIMIT,
} from "./role-contract.js";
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
  const roleContract = resolveRoleContract(opts.roleContract ?? opts.role_contract ?? opts.contract ?? null);
  const caps = roleContract.budget_and_stop_rules.budget_caps;
  const requestedMaxCycles = Math.floor(num(opts.maxCycles ?? opts.max_cycles ?? budgets.maxCycles ?? budgets.max_cycles, caps.max_cycles));
  const maxCycles = Math.max(1, Math.min(requestedMaxCycles, caps.max_cycles));
  const requestedCompute = num(opts.computeUnits ?? opts.compute_units ?? budgets.computeUnits ?? budgets.remaining_compute_units, Math.min(DEFAULT_CYCLE_BUDGETS.computeUnits, caps.max_compute_units));
  const requestedBatches = num(opts.oracleBatches ?? opts.oracle_batches ?? budgets.oracleBatches ?? budgets.remaining_oracle_batches, Math.min(DEFAULT_CYCLE_BUDGETS.oracleBatches, caps.max_oracle_batches));
  return {
    run_id: String(opts.runId ?? opts.run_id ?? ("run-ae-" + (opts.seed ?? "default"))),
    role_contract: roleContract,
    role_contract_stamp: stampRoleContract(roleContract),
    current_stage: "frame",
    cycle_index: Number.isInteger(opts.cycleIndex ?? opts.cycle_index) ? (opts.cycleIndex ?? opts.cycle_index) : 0,
    compute_and_lab_budget: {
      remaining_compute_units: Math.max(0, Math.min(requestedCompute, caps.max_compute_units)),
      remaining_oracle_batches: Math.floor(Math.max(0, Math.min(requestedBatches, caps.max_oracle_batches))),
      max_cycles: maxCycles,
      info_gain_floor: num(
        opts.infoGainFloor ?? opts.info_gain_floor ?? budgets.infoGainFloor ?? budgets.info_gain_floor,
        caps.info_gain_floor,
      ),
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
    mid_run_overrides: null,
    kill_switch: { engaged: false, reason: null },
    status: "active",
    terminated: false,
  };
}

function normalizeController(input) {
  const base = createCycleController(input);
  if (!input.controller) return base;
  const c = clone(input.controller);
  const roleContract = resolveRoleContract(
    c.role_contract ?? input.roleContract ?? input.role_contract ?? input.contract ?? base.role_contract,
  );
  return {
    ...base, ...c,
    role_contract: roleContract,
    role_contract_stamp: stampRoleContract(roleContract),
    run_id: c.run_id ?? base.run_id,
    current_stage: c.current_stage ?? base.current_stage,
    cycle_index: Number.isInteger(c.cycle_index) ? c.cycle_index : base.cycle_index,
    compute_and_lab_budget: { ...base.compute_and_lab_budget, ...(c.compute_and_lab_budget ?? {}) },
    evidence_ledger: { ...base.evidence_ledger, ...(c.evidence_ledger ?? {}) },
    telemetry_feedback: { ...base.telemetry_feedback, ...(c.telemetry_feedback ?? {}) },
    stage_history: Array.isArray(c.stage_history) ? c.stage_history : [],
    routing_log: Array.isArray(c.routing_log) ? c.routing_log : [],
    mid_run_overrides: c.mid_run_overrides ?? base.mid_run_overrides ?? null,
    kill_switch: { ...(base.kill_switch ?? {}), ...(c.kill_switch ?? {}) },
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

function earlyStop({ state, stoppedAt, reason, extra = {}, stageRecords = [], phase, status = "halted", checksExtra = {} }) {
  state.terminated = true;
  state.status = status;
  state.stage_history = [...(state.stage_history ?? []), ...stageRecords];
  return {
    phase: phase ?? "EXCELLENCE-CYCLE",
    role_contract: state.role_contract,
    role_contract_stamp: state.role_contract_stamp ?? stampRoleContract(state.role_contract),
    runId: state.run_id, cycleIndex: state.cycle_index, round: state.cycle_index,
    stopped: true, stoppedAt, reason,
    ...extra,
    controller: state,
    checks: { ok: true, stoppedEarly: true, hardLawRespected: true, roleContractStamped: true, ...checksExtra },
    roleHardLimit: ROLE_HARD_LIMIT,
    hardLimit: CYCLE_HARD_LIMIT,
    statement: "Excellence cycle stopped at " + stoppedAt + ": " + reason,
  };
}

function roleEscalation(route, roleContract) {
  const base = {
    required: false, trigger: null, action: null, humanDecisionRequired: false,
    rule: null, ruleText: null,
  };
  if (!route) return base;
  if (route.rule === "on_dual_use_flag") {
    return { ...base, required: true, trigger: "dual_use_flag", action: roleContract.budget_and_stop_rules.on_dual_use_flag, humanDecisionRequired: true, rule: route.rule, ruleText: route.ruleText };
  }
  if (route.rule === "on_missing_oracle") {
    return { ...base, required: true, trigger: "missing_oracle", action: roleContract.budget_and_stop_rules.on_missing_oracle, humanDecisionRequired: false, rule: route.rule, ruleText: route.ruleText };
  }
  if (route.rule === "on_verify_stagnation") {
    return { ...base, required: true, trigger: "marginal_info_gain_stall", action: roleContract.budget_and_stop_rules.on_marginal_info_gain_stall, humanDecisionRequired: true, rule: route.rule, ruleText: route.ruleText };
  }
  if (route.rule === "on_budget_exhausted" || route.rule === "on_no_eligible_candidates" || route.rule === "on_frame_infeasible") {
    return { ...base, required: true, trigger: route.rule.slice(3), action: route.action, humanDecisionRequired: true, rule: route.rule, ruleText: route.ruleText };
  }
  return base;
}

export function renderCycleReport(result, opts = {}) {
  if (!result || typeof result !== "object") throw new Error("renderCycleReport requires a cycle result");
  const contract = result.role_contract ?? result.roleContract ?? null;
  const verbosity = opts.verbosity ?? contract?.reporting_format?.verbosity ?? "concise_gate_deltas";
  const stamp = result.role_contract_stamp?.statement ?? "Role contract not stamped.";
  if (result.stopped) {
    return ["## Role Contract", stamp, "", "## Cycle stopped", result.statement ?? result.reason ?? "stopped", "", "Hard limit: " + (result.hardLimit ?? "")].join("\n");
  }
  const gateDeltas = result.reporting?.gateDeltas ?? [];
  const lines = ["## Role Contract", stamp, "", "## Gate Deltas (" + verbosity + ")"];
  for (const g of gateDeltas) lines.push("- " + g.gate + ". " + g.stage + " [" + g.status + "]: " + g.summary);
  if (result.escalation?.required) {
    lines.push("", "## Escalation", "- trigger: " + result.escalation.trigger + " | action: " + result.escalation.action
      + " | human decision required: " + result.escalation.humanDecisionRequired);
  }
  if (verbosity === "exhaustive_dossier") {
    lines.push("", "## Exhaustive Dossier", result.renderDossier ? result.renderDossier() : "No dossier available.");
  } else {
    lines.push("", "Dossier: " + (result.report?.release?.status ?? "n/a") + " at " + (result.confidenceTier ?? "speculative")
      + " | required artifacts complete: " + (result.reporting?.artifactsComplete === true));
  }
  return lines.join("\n");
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

  const options = input.options ?? {};

  // ---- ROLE CONTRACT: optional human mid-run edits (only whitelisted fields) ----
  const midRunPatch = input.midRunOverrides ?? input.mid_run_overrides
    ?? options.midRunOverrides ?? options.mid_run_overrides ?? null;
  if (midRunPatch) {
    const override = applyMidRunOverrides(state.role_contract, midRunPatch);
    if (override.applied_fields.length > 0) {
      state.role_contract = override.role_contract;
      state.role_contract_stamp = stampRoleContract(state.role_contract);
      const caps = state.role_contract.budget_and_stop_rules.budget_caps;
      const capPatch = override.applied_fields.includes("budget_caps") && midRunPatch.budget_caps
        ? midRunPatch.budget_caps : {};
      if (capPatch.max_compute_units !== undefined) {
        state.compute_and_lab_budget.remaining_compute_units = Math.min(state.compute_and_lab_budget.remaining_compute_units, caps.max_compute_units);
      }
      if (capPatch.max_oracle_batches !== undefined) {
        state.compute_and_lab_budget.remaining_oracle_batches = Math.min(state.compute_and_lab_budget.remaining_oracle_batches, caps.max_oracle_batches);
      }
      if (capPatch.max_cycles !== undefined) {
        state.compute_and_lab_budget.max_cycles = Math.max(1, Math.min(state.compute_and_lab_budget.max_cycles, caps.max_cycles));
      }
      if (capPatch.info_gain_floor !== undefined) {
        state.compute_and_lab_budget.info_gain_floor = caps.info_gain_floor;
      }
    }
    state.mid_run_overrides = {
      applied_fields: override.applied_fields,
      rejected_fields: override.rejected_fields,
      notes: override.notes,
      immutable_red_lines_preserved: override.immutable_red_lines_preserved,
      role_contract_hash: override.role_contract.hash,
      statement: override.statement,
    };
  }

  // ---- HUMAN INSTANT KILL SWITCH (cannot be bypassed by resume) ----
  const killEngaged = input.killSwitch === true || input.humanKillSwitch === true || input.kill_switch === true
    || state.kill_switch?.engaged === true;
  if (killEngaged) {
    state.kill_switch = {
      engaged: true, by: "human-lead",
      reason: String(input.killSwitchReason ?? input.kill_switch_reason ?? state.kill_switch?.reason ?? "human instant kill switch engaged"),
      atCycle: state.cycle_index,
    };
    const rec = record("frame", "halted", "human instant kill switch engaged");
    const route = {
      rule: "on_human_kill_switch", ruleText: ROUTING_RULES.on_human_kill_switch,
      nextStage: "halt", action: "halt_branch_immediately",
      terminated: true, frozen: true, awaitingExternalOracle: false, awaitingOracleDesign: false,
      flags: ["human-kill-switch"], reason: state.kill_switch.reason,
    };
    return earlyStop({
      state, stoppedAt: "human-kill-switch", stageRecords: [rec],
      reason: "Human instant kill switch engaged: " + state.kill_switch.reason,
      status: "halted-by-human-kill-switch",
      extra: {
        route, domain: input.domain ?? input.problemSpec?.domain ?? null,
        stagesRun: [], stageOrder: [...STAGE_ORDER],
        midRunOverrides: state.mid_run_overrides ?? null,
        killSwitch: state.kill_switch,
      },
      checksExtra: { humanKillSwitchRespected: true },
    });
  }

  if (state.terminated === true && input.resume !== true) {
    return {
      phase: "EXCELLENCE-CYCLE",
      role_contract: state.role_contract, role_contract_stamp: state.role_contract_stamp,
      runId: state.run_id, cycleIndex: state.cycle_index,
      stopped: true, stoppedAt: "controller-terminated",
      reason: "Controller branch is terminated. Supply resume: true with a fresh budget or new evidence to reopen.",
      controller: state, checks: { ok: true, controllerTerminated: true, roleContractStamped: true },
      roleHardLimit: ROLE_HARD_LIMIT,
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

  const cycleIndex = state.cycle_index;
  const round = Number.isInteger(input.round) ? input.round : cycleIndex;
  const cycleFocus = cycleFocusFor(state.role_contract, cycleIndex);

  // ---- 1. FRAME ----
  const explicitDomain = input.domain ?? input.problemSpec?.domain ?? null;
  const defaultDomain = cycleIndex === 0 && cycleFocus && Number(cycleFocus.share) === 1
    ? cycleFocus.domain : "medicine";
  const baseSpec = input.problemSpec
    ? input.problemSpec
    : createProblemSpec(explicitDomain ?? defaultDomain, input.problem ?? {});
  const frameOptions = options.frame ?? {};
  const reframe = frameOptions.reframe !== false && options.reframe !== false;
  const formal = formalizeProblem(baseSpec, { reframe });
  const workingSpec = formal.spec;
  const adapter = getFieldAdapter(workingSpec.domain);
  // A declared focus is only "applied" when this cycle actually runs in that domain.
  const cycleFocusInfo = cycleFocus ? { ...cycleFocus, applied: adapter.id === cycleFocus.domain } : null;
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
        cycleFocus: cycleFocusInfo, midRunOverrides: state.mid_run_overrides ?? null,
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
  const oracleAvailable = input.oracleAvailable !== false
    && input.oracle?.available !== false
    && verifyOpts.oracleAvailable !== false
    && options.oracle?.available !== false;
  const oracleProbe = oracleAvailable ? null : designOracleProbe(workingSpec, falsification.survivors, {
    note: input.oracle?.note ?? options.oracle?.note ?? null,
  });
  let verification;
  if (!oracleAvailable) {
    // No admissible external oracle exists yet: pivot to designing the fastest
    // measurement probe/sensor. Never schedule a fake oracle or claim verification.
    verification = {
      stage: "VERIFY",
      domain: workingSpec.domain,
      externalOracleOnly: true,
      selfApprovalForbidden: true,
      oracleAvailable: false,
      strategy: "pivot_to_oracle_design",
      oracleDesign: oracleProbe,
      protocol: null,
      program: null,
      verifiedCandidates: [],
      pending: [],
      refuted: [],
      byCandidate: {},
      selection: { selected: [], selectedCount: 0, strategy: "oracle-gap-pivot" },
      ingestions: [],
      rejectedOutcomes: [],
      discrepancies: [],
      outcomesProcessed: 0,
      verified: 0,
      pendingCount: 0,
      refutedCount: 0,
      maxExpectedInformationGain: 0,
      totalExpectedInformationGain: 0,
      newBatchDispatched: false,
      statement: oracleProbe.statement,
      rule: "Missing oracle: pivot to designing the fastest measurement probe/sensor. No candidate may advance past Verify without a pre-registered, version-locked external checker.",
    };
  } else {
    verification = verifyCandidates(workingSpec, falsification.survivors, {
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
  }
  record("verify", !oracleAvailable ? "oracle-gap" : (verification.verifiedCandidates.length ? "verified" : (verification.outcomesProcessed ? "mismatch-or-partial" : "awaiting-oracle")), verification.statement);

  // ---- 7. LEARN ----
  const learnOpts = options.learn ?? {};
  const learning = learnFromCycle({
    spec: workingSpec, survey, craft, simulation: simulate,
    falsification, verification, ledger, controller: state, round,
    options: {
      ...learnOpts,
      infoGainFloor: state.compute_and_lab_budget.info_gain_floor,
      oracleBatchAvailable: batchesBefore > 0,
      oracleAvailable,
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
    ...(verification.ingestions ?? []).map((i) => ({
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
    options: { ...reportOpts, frame, roleContract: state.role_contract },
  });
  record("report", dossier.release.allowed ? "released" : "withheld", dossier.statement);

  const routed = learning.route;
  state.routing_log = [...(state.routing_log ?? []), {
    cycle_index: cycleIndex, stage: "learn", rule: routed.rule, nextStage: routed.nextStage,
    action: routed.action, reason: routed.reason, terminated: routed.terminated === true,
    awaitingExternalOracle: routed.awaitingExternalOracle === true, frozen: routed.frozen === true,
    awaitingOracleDesign: routed.awaitingOracleDesign === true,
    flags: routed.flags ?? [],
  }];
  if (routed.frozen) state.status = "awaiting-human-authorization";
  else if (routed.awaitingOracleDesign) state.status = "oracle-design-required";
  else if (routed.terminated) state.status = "halted";
  else if (dossier.release.allowed) state.status = "released-for-handoff";
  else if (routed.awaitingExternalOracle) state.status = "awaiting-oracle";
  else if (routed.nextStage === "report") state.status = "released-for-handoff";
  else state.status = "active";
  state.terminated = routed.terminated === true;
  state.evidence_ledger.confidence_tier = dossier.confidenceTier;
  state.confidence_tier = dossier.confidenceTier;
  state.routing_rules = { ...ROUTING_RULES };
  state.current_stage = routed.awaitingOracleDesign
    ? "verify"
    : (routed.nextStage === "halt" || routed.nextStage === "human-safety-board"
      ? "report"
      : (STAGE_ORDER.includes(routed.nextStage) ? routed.nextStage : "report"));
  state.cycle_index = cycleIndex + 1;
  state.stage_history = [...(state.stage_history ?? []), ...stageRecords];

  const gateDeltas = stageRecords.map((r, idx) => ({
    gate: idx + 1, stage: r.stage, status: r.status, summary: r.summary,
  }));
  const artifactStatus = assessRequiredArtifacts(state.role_contract, {
    frame, survey, falsification, learning, ledger, dossier,
  });
  const verbosity = state.role_contract.reporting_format.verbosity;
  const reporting = {
    verbosity,
    stamp: state.role_contract_stamp,
    gateDeltas,
    requiredArtifacts: artifactStatus.artifacts,
    artifactsComplete: artifactStatus.complete,
    artifactsStatement: artifactStatus.statement,
    formatRule: verbosity === "exhaustive_dossier"
      ? "Emit full schemas and edge cases at every gate, plus the six-section dossier and required artifacts."
      : "Emit compact gate deltas between milestones; emit the six-section dossier and required artifacts at Report/release gates or on request.",
    exhaustiveRequested: verbosity === "exhaustive_dossier",
  };
  const escalation = roleEscalation(routed, state.role_contract);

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
    roleContractStamped: state.role_contract?.locked === true && state.role_contract?.signed === true
      && state.role_contract_stamp?.hash === state.role_contract.hash
      && dossier.role_contract?.hash === state.role_contract.hash,
    separationOfPowers: state.role_contract.authority_matrix.verify_external_oracle === "external_oracle_only"
      && state.role_contract.authority_matrix.report_and_dual_use_release === "human_safety_signoff_required",
    immutableRedLinesIntact: ["dual_use_safety", "consent_and_ethics", "epistemic_honesty"].every((r) => state.role_contract.human_overrides.immutable_red_lines.includes(r))
      && state.role_contract.hard_constraints_default.epistemic_honesty === "mandatory_tag"
      && state.role_contract.hard_constraints_default.max_self_approved_risk === "zero",
    noPhysicalExecutionByEngine: dossier.release.physicalStepsExecutedByEngine === false,
    missingOraclePivotRespected: oracleAvailable
      || (routed.rule === "on_missing_oracle" && routed.awaitingOracleDesign === true
        && verification.verifiedCandidates.length === 0 && !!verification.oracleDesign),
  };
  checks.ok = Object.values(checks).every(Boolean);

  const report = {
    role_contract: state.role_contract,
    role_contract_stamp: state.role_contract_stamp,
    phase: "EXCELLENCE-CYCLE",
    runId: state.run_id,
    round,
    cycleIndex,
    domain: workingSpec.domain,
    adapter: adapterSummary(adapter),
    stageOrder: [...STAGE_ORDER],
    cycleFocus: cycleFocusInfo,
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
    oracleAvailable,
    oracleDesign: oracleProbe,
    midRunOverrides: state.mid_run_overrides ?? null,
    reporting,
    escalation,
    confidenceTier: dossier.confidenceTier,
    controller: state,
    oracleProgram: verification.program,
    ledger,
    renderDossier: () => renderDossierMarkdown(dossier),
    marks: stageRecords.map((r) => r.stage),
    checks,
    roleHardLimit: ROLE_HARD_LIMIT,
    hardLimit: CYCLE_HARD_LIMIT,
    universalHardLimit: UNIVERSAL_HARD_LIMIT,
    statement: "Excellence cycle [" + workingSpec.domain + ", cycle " + cycleIndex + "] "
      + STAGE_ORDER.join(" -> ") + ": Frame " + frame.feasibilityClass + (frame.reframed ? " reframed" : "")
      + " -> Survey " + survey.bottlenecks.length + " bottleneck(s) / " + survey.priorFailures.entries.length + " prior dead end(s)"
      + " -> Craft " + craft.proposals.length + "/" + craft.synthesis.generated + " proposals"
      + " -> Simulate " + simulate.funnel.tier3Passed + "/" + simulate.funnel.entered + " tier-3 survivor(s)"
      + " -> Falsify " + falsification.survivors.length + "/" + falsification.tested + " survivor(s)"
      + (oracleAvailable
        ? " -> Verify " + verification.verifiedCandidates.length + " verified, " + verification.pending.length + " pending, " + verification.refuted.length + " refuted"
        : " -> Verify ORACLE GAP: pivot to designing the fastest measurement probe/sensor (0 verification claims)")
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
    roleContract: report.role_contract ? {
      engine_name: report.role_contract.engine_name, version: report.role_contract.version,
      operating_tier: report.role_contract.operating_tier,
      verbosity: report.role_contract.reporting_format?.verbosity,
      hash: report.role_contract.hash, locked: report.role_contract.locked,
      stamp: report.role_contract_stamp?.statement ?? null,
    } : null,
    cycleFocus: report.cycleFocus ?? null,
    cycleFocusApplied: report.cycleFocus?.applied ?? null,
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
    oracleAvailable: report.oracleAvailable ?? null,
    oracleDesign: report.oracleDesign ? { kind: report.oracleDesign.kind, domain: report.oracleDesign.domain, statement: report.oracleDesign.statement } : null,
    reporting: report.reporting ? {
      verbosity: report.reporting.verbosity, artifactsComplete: report.reporting.artifactsComplete,
      gateDeltas: report.reporting.gateDeltas, requiredArtifacts: report.reporting.requiredArtifacts,
    } : null,
    escalation: report.escalation ?? null,
    midRunOverrides: report.midRunOverrides ?? null,
    controllerStatus: report.controller?.status,
    checks: report.checks,
    statement: report.statement,
  };
}

export default {
  STAGE_ORDER, CYCLE_CONFIDENCE_TIERS, DEFAULT_CYCLE_BUDGETS, CYCLE_HARD_LIMIT,
  createCycleController, lockFrameContract, runExcellenceCycle, excellenceCycleSummary,
  telemetryReopen, renderDossierMarkdown, renderCycleReport, ROUTING_RULES,
};
