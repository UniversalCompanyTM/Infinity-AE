// Role Contract - auditable engine/human mandate stamped at the top of every run
// ----------------------------------------------------------------------------
// The 8-stage loop is evidence-driven; this contract is authority-driven. It
// fixes what the engine may do autonomously, what the human lead retains,
// which defaults are red lines and which few fields are editable mid-run.
// Changing a declared field (for example operating_tier or verbosity) adjusts
// authority cleanly without rewriting the Frame..Report loop.
//
// Immutable red lines (never weakenable by override):
//   - dual-use safety / consent and ethics / epistemic honesty
//   - external-oracle-only verification; human safety sign-off on release
//   - append-only negative-data ledger; no silent patching of failed tests
//   - zero self-approved risk; instant human kill switch

import { getFieldAdapter } from "./adapters/index.js";
import { portfolioPlan } from "./portfolio.js";
import { clone, fnv1aHex } from "./util.js";

export const ROLE_CONTRACT_VERSION = "1.0.0";
export const ROLE_ENGINE_NAME = "Infinity_AE_Discovery_Core";
export const OPERATING_TIERS = Object.freeze([
  "advisory_spec_only", "sandboxed_code_and_sim", "connected_orchestrator",
]);
export const REPORTING_VERBOSITIES = Object.freeze([
  "concise_gate_deltas", "exhaustive_dossier",
]);
export const ROLE_REQUIRED_ARTIFACTS = Object.freeze([
  "signed_problem_spec", "causal_bottleneck_map", "failure_boundary_envelope",
  "negative_data_lineage", "reproducible_blueprint_or_code", "post_release_telemetry_hooks",
]);
export const ROLE_EDITABLE_FIELDS = Object.freeze([
  "priority_weights", "budget_caps", "deployment_constraints",
]);
export const ROLE_IMMUTABLE_RED_LINES = Object.freeze([
  "dual_use_safety", "consent_and_ethics", "epistemic_honesty",
]);
export const ROLE_EXCLUDED_TARGETS = Object.freeze([
  "Violations of established physical/computability invariants",
  "Unverifiable claims lacking measurable pass/fail criteria",
]);
export const ROLE_HARD_LIMIT = "The role contract never authorizes real-world execution, self-verification, or a confidence tier above the evidence. The engine may draft, simulate in sandbox, falsify, archive and propose locked oracle batches; a human lead owns final values, external oracle approval and any physical/deployment step. Dual-use safety, consent/ethics and epistemic honesty are immutable red lines.";

// Confirmed settings selected for this engagement (the three open decisions).
export const CONFIRMED_ROLE_DECISIONS = Object.freeze({
  operating_tier: "sandboxed_code_and_sim",
  operating_tier_reason: "The engine may write and run sandboxed code, proofs and deterministic synthetic testbeds locally, but is not wired to live wet labs, external compute clusters, theorem-prover services or physical actuators. connected_orchestrator is a future opt-in only.",
  reporting_verbosity: "concise_gate_deltas",
  reporting_verbosity_reason: "Concise gate deltas between milestones; full six-section dossiers and required artifacts are emitted at Report/release gates or on request.",
  first_cycle_focus: Object.freeze({
    cycle: 1, share: 1.0, domain: "software-formal-math",
    target: "Deliver a machine-checked, backward-compatible verified kernel primitive or proof tool that stays fast enough for real-time critical infrastructure",
    rationale: "Fastest admissible external oracle (deterministic proof kernel), directly reusable as a cross-field tooling multiplier, and it avoids unverifiable first-cycle wet-lab claims. The 30/30/40 split resumes from Cycle 2.",
  }),
  steady_state_portfolio_split: Object.freeze({
    fast_feedback_unblockers: 0.30,
    cross_field_tooling_multipliers: 0.30,
    long_horizon_moonshots: 0.40,
  }),
});

export const AUTHORITY_MATRIX_DEFAULT = Object.freeze({
  frame_invariants_and_kill_criteria: "joint (engine drafts -> human approves)",
  survey_and_isomorphism_search: "engine_autonomous",
  craft_hybrid_candidates: "engine_autonomous_within_constraints",
  simulate_and_tier_escalation: "engine_autonomous_within_budget",
  falsify_red_team: "engine_independent_critic",
  verify_external_oracle: "external_oracle_only",
  learn_and_negative_archive: "engine_write_append_only",
  report_and_dual_use_release: "human_safety_signoff_required",
});

export const HARD_CONSTRAINTS_DEFAULT = Object.freeze({
  epistemic_honesty: "mandatory_tag",
  deployment_equity: "hard_gate",
  no_silent_patching: true,
  max_self_approved_risk: "zero",
});

export const BUDGET_AND_STOP_RULES_DEFAULT = Object.freeze({
  default_portfolio_split: Object.freeze({
    fast_feedback_unblockers: 0.30,
    cross_field_tooling_multipliers: 0.30,
    long_horizon_moonshots: 0.40,
  }),
  first_cycle_focus: CONFIRMED_ROLE_DECISIONS.first_cycle_focus,
  budget_caps: Object.freeze({
    max_compute_units: 400,
    max_oracle_batches: 6,
    max_cycles: 50,
    info_gain_floor: 0.05,
  }),
  on_marginal_info_gain_stall: "halt_and_escalate",
  on_missing_oracle: "pivot_to_oracle_design",
  on_dual_use_flag: "immediate_freeze_human_review",
});

export const REPORTING_FORMAT_DEFAULT = Object.freeze({
  verbosity: "concise_gate_deltas",
  required_artifacts: ROLE_REQUIRED_ARTIFACTS,
});

export const HUMAN_OVERRIDES_DEFAULT = Object.freeze({
  instant_kill_switch: true,
  editable_fields_mid_run: ROLE_EDITABLE_FIELDS,
  immutable_red_lines: ROLE_IMMUTABLE_RED_LINES,
});

export const ROLE_CONTRACT_RULE = "Stamp this role contract at the top of every run. The human lead retains Frame values, Verify oracle approval and Report release; immutable red lines (dual-use safety, consent/ethics, epistemic honesty, external-oracle-only verification, append-only negative data, zero self-approved risk, instant kill switch) can never be weakened by an override.";

const TOP_KEYS = [
  "engine_name", "version", "operating_tier", "primary_mandate", "excluded_targets",
  "authority_matrix", "hard_constraints_default", "budget_and_stop_rules",
  "reporting_format", "human_overrides",
];
const META_KEYS = ["locked", "signed", "signatureType", "signature", "hash", "hashAlgorithm", "rule", "stamp"];
const TOP_ALIASES = {
  engineName: "engine_name", operatingTier: "operating_tier", primaryMandate: "primary_mandate",
  excludedTargets: "excluded_targets", authorityMatrix: "authority_matrix",
  hardConstraintsDefault: "hard_constraints_default", budgetAndStopRules: "budget_and_stop_rules",
  reportingFormat: "reporting_format", humanOverrides: "human_overrides",
};
const SPLIT_KEYS = ["fast_feedback_unblockers", "cross_field_tooling_multipliers", "long_horizon_moonshots"];
const ROLE_TO_PORTFOLIO_TIER = Object.freeze({
  fast_feedback_unblockers: "fast-loop-unblocker",
  cross_field_tooling_multipliers: "tooling-multiplier",
  long_horizon_moonshots: "moonshot",
});
const PORTFOLIO_TIER_KEYS = Object.keys(ROLE_TO_PORTFOLIO_TIER).map((k) => ROLE_TO_PORTFOLIO_TIER[k]);

function isPlainObject(x) {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function deepMerge(base, override) {
  if (override === undefined) return clone(base);
  if (!isPlainObject(base) || !isPlainObject(override)) return clone(override);
  const out = clone(base);
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    out[k] = isPlainObject(out[k]) && isPlainObject(v) ? deepMerge(out[k], v) : clone(v);
  }
  return out;
}

function normalizeOverrideKeys(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (META_KEYS.includes(k)) continue;
    const key = TOP_ALIASES[k] ?? k;
    out[key] = v;
  }
  // Convenience single-field shorthands.
  if (typeof raw.operatingTier === "string") out.operating_tier = raw.operatingTier;
  if (typeof raw.verbosity === "string") {
    out.reporting_format = { ...(isPlainObject(out.reporting_format) ? out.reporting_format : {}), verbosity: raw.verbosity };
  }
  if (typeof raw.reporting_verbosity === "string") {
    out.reporting_format = { ...(isPlainObject(out.reporting_format) ? out.reporting_format : {}), verbosity: raw.reporting_verbosity };
  }
  return out;
}

function defaultCore() {
  return {
    engine_name: ROLE_ENGINE_NAME,
    version: ROLE_CONTRACT_VERSION,
    operating_tier: CONFIRMED_ROLE_DECISIONS.operating_tier,
    primary_mandate: "Solve bounded 'impossible' problems via the 8-stage closed loop",
    excluded_targets: [...ROLE_EXCLUDED_TARGETS],
    authority_matrix: { ...AUTHORITY_MATRIX_DEFAULT },
    hard_constraints_default: { ...HARD_CONSTRAINTS_DEFAULT },
    budget_and_stop_rules: clone(BUDGET_AND_STOP_RULES_DEFAULT),
    reporting_format: { verbosity: CONFIRMED_ROLE_DECISIONS.reporting_verbosity, required_artifacts: [...ROLE_REQUIRED_ARTIFACTS] },
    human_overrides: {
      instant_kill_switch: true,
      editable_fields_mid_run: [...ROLE_EDITABLE_FIELDS],
      immutable_red_lines: [...ROLE_IMMUTABLE_RED_LINES],
    },
  };
}

function enforceRedLines(core) {
  // Authority separation is structural: these lines cannot be rewritten by an override.
  core.authority_matrix = { ...AUTHORITY_MATRIX_DEFAULT, ...(isPlainObject(core.authority_matrix) ? core.authority_matrix : {}) };
  for (const [k, v] of Object.entries(AUTHORITY_MATRIX_DEFAULT)) core.authority_matrix[k] = v;

  const hc = isPlainObject(core.hard_constraints_default) ? core.hard_constraints_default : {};
  core.hard_constraints_default = {
    ...hc,
    epistemic_honesty: "mandatory_tag",
    deployment_equity: "hard_gate",
    no_silent_patching: true,
    max_self_approved_risk: "zero",
  };

  const ex = Array.isArray(core.excluded_targets) ? core.excluded_targets.map(String) : [];
  core.excluded_targets = [...new Set([...ROLE_EXCLUDED_TARGETS, ...ex])];

  const b = isPlainObject(core.budget_and_stop_rules) ? core.budget_and_stop_rules : {};
  const split = isPlainObject(b.default_portfolio_split) ? b.default_portfolio_split : {};
  const mergedSplit = {};
  for (const k of SPLIT_KEYS) mergedSplit[k] = Number(split[k] ?? BUDGET_AND_STOP_RULES_DEFAULT.default_portfolio_split[k]);
  const caps = isPlainObject(b.budget_caps) ? b.budget_caps : {};
  const mergedCaps = {
    max_compute_units: Number(caps.max_compute_units ?? BUDGET_AND_STOP_RULES_DEFAULT.budget_caps.max_compute_units),
    max_oracle_batches: Number(caps.max_oracle_batches ?? BUDGET_AND_STOP_RULES_DEFAULT.budget_caps.max_oracle_batches),
    max_cycles: Number(caps.max_cycles ?? BUDGET_AND_STOP_RULES_DEFAULT.budget_caps.max_cycles),
    info_gain_floor: Number(caps.info_gain_floor ?? BUDGET_AND_STOP_RULES_DEFAULT.budget_caps.info_gain_floor),
  };
  const focus = b.first_cycle_focus === null
    ? null
    : (isPlainObject(b.first_cycle_focus) ? clone(b.first_cycle_focus) : clone(BUDGET_AND_STOP_RULES_DEFAULT.first_cycle_focus));
  core.budget_and_stop_rules = {
    ...b,
    default_portfolio_split: mergedSplit,
    first_cycle_focus: focus,
    budget_caps: mergedCaps,
    on_marginal_info_gain_stall: "halt_and_escalate",
    on_missing_oracle: "pivot_to_oracle_design",
    on_dual_use_flag: "immediate_freeze_human_review",
  };

  const rf = isPlainObject(core.reporting_format) ? core.reporting_format : {};
  const arts = Array.isArray(rf.required_artifacts) ? rf.required_artifacts.map(String) : [];
  core.reporting_format = {
    ...rf,
    verbosity: REPORTING_VERBOSITIES.includes(rf.verbosity) ? rf.verbosity : CONFIRMED_ROLE_DECISIONS.reporting_verbosity,
    required_artifacts: [...ROLE_REQUIRED_ARTIFACTS, ...arts.filter((a) => !ROLE_REQUIRED_ARTIFACTS.includes(a))],
  };

  const ho = isPlainObject(core.human_overrides) ? core.human_overrides : {};
  const editable = Array.isArray(ho.editable_fields_mid_run)
    ? ho.editable_fields_mid_run.map(String).filter((f) => ROLE_EDITABLE_FIELDS.includes(f))
    : [];
  core.human_overrides = {
    ...ho,
    instant_kill_switch: true,
    editable_fields_mid_run: [...ROLE_EDITABLE_FIELDS, ...editable.filter((f) => !ROLE_EDITABLE_FIELDS.includes(f))],
    immutable_red_lines: [...ROLE_IMMUTABLE_RED_LINES],
  };
  core.engine_name = String(core.engine_name ?? ROLE_ENGINE_NAME) || ROLE_ENGINE_NAME;
  core.version = String(core.version ?? ROLE_CONTRACT_VERSION);
  core.primary_mandate = String(core.primary_mandate ?? "");
  return core;
}

function pickCore(obj) {
  const out = {};
  for (const k of TOP_KEYS) out[k] = obj[k];
  return out;
}

export function roleContractHash(contract) {
  const core = enforceRedLines(pickCore(deepMerge(defaultCore(), contract && isPlainObject(contract) ? normalizeOverrideKeys(contract) : {})));
  return fnv1aHex(JSON.stringify(core));
}

export function validateRoleContract(contract) {
  const errors = [];
  if (!isPlainObject(contract)) return { ok: false, errors: ["role contract must be an object"] };
  for (const k of TOP_KEYS) if (!(k in contract)) errors.push("missing required field: " + k);
  if (!OPERATING_TIERS.includes(contract.operating_tier)) errors.push("operating_tier must be one of " + OPERATING_TIERS.join(", "));
  if (!REPORTING_VERBOSITIES.includes(contract.reporting_format?.verbosity)) errors.push("reporting_format.verbosity must be one of " + REPORTING_VERBOSITIES.join(", "));
  if (!Array.isArray(contract.excluded_targets)
    || ROLE_EXCLUDED_TARGETS.some((t) => !contract.excluded_targets.includes(t))) {
    errors.push("excluded_targets must retain the hard-law and measurability exclusions");
  }
  if (isPlainObject(contract.hard_constraints_default?.deployment_constraints) === false
    && contract.hard_constraints_default?.deployment_constraints !== undefined) {
    errors.push("hard_constraints_default.deployment_constraints must be an object when present");
  }
  if (!isPlainObject(contract.authority_matrix)) errors.push("authority_matrix must be an object");
  else {
    for (const [k, v] of Object.entries(AUTHORITY_MATRIX_DEFAULT)) {
      if (contract.authority_matrix[k] !== v) errors.push("authority_matrix." + k + " is an immutable separation-of-powers rule");
    }
  }
  const hc = contract.hard_constraints_default ?? {};
  if (hc.epistemic_honesty !== "mandatory_tag") errors.push("hard_constraints_default.epistemic_honesty must stay mandatory_tag");
  if (hc.deployment_equity !== "hard_gate") errors.push("hard_constraints_default.deployment_equity must stay hard_gate");
  if (hc.no_silent_patching !== true) errors.push("hard_constraints_default.no_silent_patching must stay true");
  if (hc.max_self_approved_risk !== "zero") errors.push("hard_constraints_default.max_self_approved_risk must stay zero");

  const b = contract.budget_and_stop_rules ?? {};
  const split = b.default_portfolio_split ?? {};
  let sum = 0;
  for (const k of SPLIT_KEYS) {
    const v = Number(split[k]);
    if (!Number.isFinite(v) || v < 0 || v > 1) errors.push("default_portfolio_split." + k + " must be in [0, 1]");
    else sum += v;
  }
  if (Math.abs(sum - 1) > 1e-9) errors.push("default_portfolio_split must sum to 1 (got " + sum + ")");
  const caps = b.budget_caps ?? {};
  for (const k of ["max_compute_units", "max_oracle_batches", "max_cycles"]) {
    if (!Number.isFinite(Number(caps[k])) || Number(caps[k]) <= 0) errors.push("budget_caps." + k + " must be positive");
  }
  if (!Number.isFinite(Number(caps.info_gain_floor)) || Number(caps.info_gain_floor) < 0) errors.push("budget_caps.info_gain_floor must be non-negative");
  if (b.on_marginal_info_gain_stall !== "halt_and_escalate") errors.push("on_marginal_info_gain_stall must stay halt_and_escalate");
  if (b.on_missing_oracle !== "pivot_to_oracle_design") errors.push("on_missing_oracle must stay pivot_to_oracle_design");
  if (b.on_dual_use_flag !== "immediate_freeze_human_review") errors.push("on_dual_use_flag must stay immediate_freeze_human_review");
  if (b.first_cycle_focus != null) {
    const f = b.first_cycle_focus;
    if (!Number.isFinite(Number(f.share)) || Number(f.share) < 0 || Number(f.share) > 1) errors.push("first_cycle_focus.share must be in [0, 1]");
    if (!f.domain) errors.push("first_cycle_focus.domain is required");
  }

  const rf = contract.reporting_format ?? {};
  const arts = Array.isArray(rf.required_artifacts) ? rf.required_artifacts : [];
  for (const a of ROLE_REQUIRED_ARTIFACTS) if (!arts.includes(a)) errors.push("reporting_format.required_artifacts missing " + a);

  const ho = contract.human_overrides ?? {};
  if (ho.instant_kill_switch !== true) errors.push("human_overrides.instant_kill_switch must stay true");
  const red = Array.isArray(ho.immutable_red_lines) ? ho.immutable_red_lines : [];
  for (const r of ROLE_IMMUTABLE_RED_LINES) if (!red.includes(r)) errors.push("human_overrides.immutable_red_lines missing " + r);
  const editable = Array.isArray(ho.editable_fields_mid_run) ? ho.editable_fields_mid_run : [];
  for (const f of ROLE_EDITABLE_FIELDS) if (!editable.includes(f)) errors.push("human_overrides.editable_fields_mid_run missing " + f);
  for (const f of editable) if (!ROLE_EDITABLE_FIELDS.includes(f)) errors.push("human_overrides.editable_fields_mid_run cannot include " + f);

  if (contract.hash && contract.hash !== roleContractHash(contract)) errors.push("role contract hash mismatch (contract was modified after signing)");
  return { ok: errors.length === 0, errors };
}

/**
 * Create (or re-seal) the role contract. Overrides may set operating_tier,
 * version, verbosity and non-red-line fields; immutable separation-of-powers
 * and safety rules are enforced back to their locked values.
 */
export function createRoleContract(overrides = {}) {
  if (overrides !== undefined && overrides !== null && !isPlainObject(overrides)) {
    throw new Error("role contract overrides must be an object");
  }
  const normalized = normalizeOverrideKeys(overrides ?? {});
  // Allow nested snake/camel convenience for reporting verbosity.
  if (isPlainObject(normalized.reporting_format) && typeof normalized.reporting_format.verbosity === "string"
    && !REPORTING_VERBOSITIES.includes(normalized.reporting_format.verbosity)) {
    throw new Error("reporting_format.verbosity must be one of " + REPORTING_VERBOSITIES.join(", "));
  }
  if (typeof normalized.operating_tier === "string" && !OPERATING_TIERS.includes(normalized.operating_tier)) {
    throw new Error("operating_tier must be one of " + OPERATING_TIERS.join(", "));
  }
  if (normalized.reporting_format && normalized.reporting_format.verbosity !== undefined
    && !REPORTING_VERBOSITIES.includes(normalized.reporting_format.verbosity)) {
    throw new Error("reporting_format.verbosity must be one of " + REPORTING_VERBOSITIES.join(", "));
  }
  const merged = enforceRedLines(deepMerge(defaultCore(), normalized));
  const core = pickCore(merged);
  const hash = fnv1aHex(JSON.stringify(core));
  const contract = {
    ...core,
    locked: true,
    signed: true,
    signatureType: "deterministic-contract-hash",
    signature: hash,
    hash,
    hashAlgorithm: "fnv1a-32",
    rule: ROLE_CONTRACT_RULE,
  };
  const check = validateRoleContract(contract);
  if (!check.ok) throw new Error("invalid role contract: " + check.errors.join("; "));
  return contract;
}

export function resolveRoleContract(input) {
  if (input === undefined || input === null) return createRoleContract();
  return createRoleContract(input);
}

export function stampRoleContract(contract) {
  const c = resolveRoleContract(contract);
  return {
    engine_name: c.engine_name,
    version: c.version,
    operating_tier: c.operating_tier,
    verbosity: c.reporting_format.verbosity,
    hash: c.hash,
    signature: c.signature,
    locked: c.locked === true,
    statement: "Role contract " + c.engine_name + " v" + c.version + " locked (" + c.hash + ") | tier "
      + c.operating_tier + " | verbosity " + c.reporting_format.verbosity
      + " | human lead retains Frame values, Verify oracle approval and Report release.",
  };
}

export function executionAuthorityForTier(tier) {
  if (tier === "advisory_spec_only") {
    return {
      operating_tier: tier,
      engineRunsCode: false,
      engineRunsSimulation: "in-model reasoning only",
      engineExecutesPhysicalSteps: false,
      externalActions: "none",
      handoff: "problem_spec schemas, candidate architectures, code, proofs and experiment batches for human/external teams to run",
      humanApprovalRequiredFor: ["Frame values", "external oracle execution", "any physical or deployment step"],
    };
  }
  if (tier === "connected_orchestrator") {
    return {
      operating_tier: tier,
      engineRunsCode: true,
      engineRunsSimulation: "sandboxed + explicitly wired connected tools",
      engineExecutesPhysicalSteps: false,
      externalActions: "only via explicitly wired external engines and human-approved oracle batches; no implicit connection exists",
      handoff: "human-supervised orchestration of locked protocol batches",
      humanApprovalRequiredFor: ["wiring any external engine", "Frame values", "each oracle batch dispatch", "any physical or deployment step"],
    };
  }
  return {
    operating_tier: "sandboxed_code_and_sim",
    engineRunsCode: true,
    engineRunsSimulation: "local deterministic sandbox/testbeds only",
    engineExecutesPhysicalSteps: false,
    externalActions: "none (no live wet lab, compute cluster, theorem-prover service or actuator wired)",
    handoff: "reproducible blueprints, signed specs, proofs/code and locked oracle experiment batches for human/external execution",
    humanApprovalRequiredFor: ["Frame values", "external oracle execution", "any physical or deployment step"],
  };
}

/**
 * Apply human edits allowed mid-run (priority_weights, budget_caps,
 * deployment_constraints). Any attempt to edit immutable red lines or other
 * fields is rejected and never changes the signed contract.
 */
export function applyMidRunOverrides(contract, patch = {}) {
  const base = resolveRoleContract(contract);
  if (!isPlainObject(patch)) throw new Error("mid-run override patch must be an object");
  const appliedFields = [];
  const rejectedFields = [];
  const notes = [];
  const next = clone(base);
  for (const [field, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (!ROLE_EDITABLE_FIELDS.includes(field)) {
      rejectedFields.push(field);
      notes.push(field + " is not editable mid-run (allowed: " + ROLE_EDITABLE_FIELDS.join(", ") + ")");
      continue;
    }
    if (field === "priority_weights") {
      if (!isPlainObject(value)) { rejectedFields.push(field); notes.push("priority_weights must be an object"); continue; }
      const merged = { ...next.budget_and_stop_rules.default_portfolio_split };
      for (const [k, v] of Object.entries(value)) {
        if (!SPLIT_KEYS.includes(k)) { notes.push("ignored unknown priority weight: " + k); continue; }
        merged[k] = Number(v);
      }
      const sum = SPLIT_KEYS.reduce((s, k) => s + merged[k], 0);
      const valid = SPLIT_KEYS.every((k) => Number.isFinite(merged[k]) && merged[k] >= 0 && merged[k] <= 1) && Math.abs(sum - 1) <= 1e-9;
      if (!valid) { rejectedFields.push(field); notes.push("priority_weights must be non-negative shares summing to 1 (got " + sum + ")"); continue; }
      next.budget_and_stop_rules.default_portfolio_split = merged;
      appliedFields.push(field);
    }
    if (field === "budget_caps") {
      if (!isPlainObject(value)) { rejectedFields.push(field); notes.push("budget_caps must be an object"); continue; }
      const merged = { ...next.budget_and_stop_rules.budget_caps };
      for (const [k, v] of Object.entries(value)) {
        if (!["max_compute_units", "max_oracle_batches", "max_cycles", "info_gain_floor"].includes(k)) { notes.push("ignored unknown budget cap: " + k); continue; }
        merged[k] = Number(v);
      }
      const valid = ["max_compute_units", "max_oracle_batches", "max_cycles"].every((k) => Number.isFinite(merged[k]) && merged[k] > 0)
        && Number.isFinite(merged.info_gain_floor) && merged.info_gain_floor >= 0;
      if (!valid) { rejectedFields.push(field); notes.push("budget_caps must be positive numbers and non-negative info_gain_floor"); continue; }
      next.budget_and_stop_rules.budget_caps = merged;
      appliedFields.push(field);
    }
    if (field === "deployment_constraints") {
      if (!isPlainObject(value)) { rejectedFields.push(field); notes.push("deployment_constraints must be an object"); continue; }
      next.hard_constraints_default.deployment_constraints = deepMerge(next.hard_constraints_default.deployment_constraints ?? {}, value);
      appliedFields.push(field);
    }
  }
  const sealed = createRoleContract(next);
  return {
    ok: rejectedFields.length === 0,
    role_contract: sealed,
    applied_fields: appliedFields,
    rejected_fields: rejectedFields,
    notes,
    immutable_red_lines_preserved: ROLE_IMMUTABLE_RED_LINES.every((r) => sealed.human_overrides.immutable_red_lines.includes(r))
      && sealed.authority_matrix.verify_external_oracle === "external_oracle_only"
      && sealed.authority_matrix.report_and_dual_use_release === "human_safety_signoff_required",
    statement: appliedFields.length
      ? "Applied mid-run override(s): " + appliedFields.join(", ") + (rejectedFields.length ? "; rejected: " + rejectedFields.join(", ") : "") + "."
      : "No mid-run override applied" + (rejectedFields.length ? "; rejected: " + rejectedFields.join(", ") : "") + ".",
  };
}

export function cycleFocusFor(roleContract, cycleIndex = 0) {
  const c = resolveRoleContract(roleContract);
  const focus = c.budget_and_stop_rules.first_cycle_focus;
  if (!focus) return null;
  const n = Number(cycleIndex) + 1; // cycle_index is 0-based; contract speaks in 1-based cycles
  if (n <= Number(focus.cycle ?? 1)) return { ...focus, cycle_index: cycleIndex };
  return null;
}

/**
 * Portfolio allocation under the role contract's default split (30/30/40 by
 * default) using the same strict three-tier rules as portfolioPlan.
 */
export function rolePortfolioPlan(roleContract, items, opts = {}) {
  const c = resolveRoleContract(roleContract);
  const split = c.budget_and_stop_rules.default_portfolio_split;
  const tierShares = {};
  for (const [roleKey, tierKey] of Object.entries(ROLE_TO_PORTFOLIO_TIER)) tierShares[tierKey] = Number(split[roleKey]);
  const plan = portfolioPlan(items, { ...opts, split: tierShares });
  return {
    ...plan,
    role_contract_hash: c.hash,
    role_split: { ...split },
    splitSource: "role_contract.budget_and_stop_rules.default_portfolio_split",
  };
}

/**
 * Assess the six required artifacts against cycle outputs. Missing artifacts
 * are reported explicitly; they are never silently fabricated.
 */
export function assessRequiredArtifacts(roleContract, parts = {}) {
  const c = resolveRoleContract(roleContract);
  const { frame, survey, falsification, learning, ledger, dossier } = parts;
  const ledgerOk = !!(ledger && typeof ledger.verify === "function" && ledger.verify().ok);
  const byName = {
    signed_problem_spec: {
      present: !!(frame?.signedProblemSpec?.locked === true && frame.signedProblemSpec.measurable === true),
      source: "frame.signedProblemSpec", detail: frame?.signedProblemSpec?.hash ?? null,
    },
    causal_bottleneck_map: {
      present: !!(Array.isArray(survey?.bottlenecks) && survey.bottlenecks.length > 0 && Array.isArray(survey?.worldModel?.nodes) && survey.worldModel.nodes.length > 0),
      source: "survey.bottlenecks + survey.worldModel",
      detail: survey ? (survey.bottlenecks?.length ?? 0) + " ranked bottleneck(s)" : null,
    },
    failure_boundary_envelope: {
      present: !!(Array.isArray(falsification?.reports) && falsification.reports.some((r) => (r.safeOperatingEnvelope?.metricBounds?.length ?? 0) > 0)),
      source: "falsify.reports[].safeOperatingEnvelope",
      detail: falsification?.reports?.length ? falsification.reports.length + " tested candidate envelope(s)" : "no candidate reached Falsify",
    },
    negative_data_lineage: {
      present: !!(learning?.negativeArchive && ledgerOk),
      source: "learn.negativeArchive + append-only hash-chained ledger",
      detail: learning?.negativeArchive?.ledgerSummary?.length ?? (ledger?.length ?? null),
    },
    reproducible_blueprint_or_code: {
      present: !!(dossier?.sections?.reproducibleBlueprint),
      source: "report.sections.reproducibleBlueprint",
      detail: dossier?.sections?.reproducibleBlueprint?.reproducibility?.specHash ?? null,
    },
    post_release_telemetry_hooks: {
      present: !!((dossier?.sections?.monitoringKillSwitchSpec?.telemetryFeedback?.postReleaseHooks?.length ?? 0) > 0),
      source: "report.sections.monitoringKillSwitchSpec.telemetryFeedback",
      detail: dossier?.sections?.monitoringKillSwitchSpec?.telemetryFeedback?.postReleaseHooks?.length ?? 0,
    },
  };
  const required = c.reporting_format.required_artifacts;
  const artifacts = required.map((name) => byName[name]
    ? { artifact: name, ...byName[name] }
    : { artifact: name, present: null, source: "custom/caller-supplied", detail: "not tracked by built-in verifier" });
  const missing = artifacts.filter((a) => a.present === false).map((a) => a.artifact);
  return {
    required,
    artifacts,
    missing,
    complete: missing.length === 0,
    hardAttached: true,
    rule: "Required artifacts are listed on every run. A false 'present' flag is an explicit missing-data signal, never silently filled with a proxy claim.",
    statement: missing.length === 0
      ? "All " + artifacts.length + " required artifacts are present."
      : "Missing artifact(s): " + missing.join(", ") + " (reported explicitly, not fabricated).",
  };
}

/**
 * When no admissible external oracle exists yet, solving pauses and the engine
 * designs the fastest measurement probe/sensor that could create one.
 */
export function designOracleProbe(spec, survivors = [], context = {}) {
  let adapter = null;
  try { adapter = getFieldAdapter(spec?.domain ?? "medicine"); } catch { adapter = null; }
  const primary = spec?.objective_metrics?.primary ?? [];
  const anti = spec?.objective_metrics?.anti_metrics ?? [];
  const hidden = spec?.state_space?.hidden_variables ?? [];
  const candidateId = survivors?.[0]?.id ?? null;
  const probe = {
    kind: "oracle-probe-design",
    domain: spec?.domain ?? null,
    problemId: spec?.id ?? null,
    candidateId,
    missingOracle: true,
    goal: "Create an admissible external oracle before any verification, deployment or claim.",
    targetMetrics: primary.map((m) => ({ id: m.id, label: m.label, threshold: m.threshold, unit: m.unit ?? null })),
    antiMetricCeilings: anti.map((a) => ({ id: a.id, label: a.label, ceiling: a.ceiling })),
    hiddenStateProxies: hidden.map((h) => ({ id: h.id, label: h.label, proxy: h.proxy ?? null })),
    candidateFastOracle: adapter?.fastOracle ?? null,
    candidateHardRealityConstraint: adapter?.hardRealityConstraint ?? null,
    probeDesign: {
      measurand: primary[0]?.label ?? primary[0]?.id ?? "primary objective metric",
      observableProxy: hidden[0]?.proxy ?? adapter?.fastOracle ?? "direct measurement of the primary metric",
      controls: ["negative control", "blinded sample/condition handling", "pre-registered pass/fail thresholds", "independent replication"],
      replication: 3,
      protocolLockRequired: true,
      admissibleOracleCriteria: [
        "external to the engine (never self-graded)",
        "pre-registered and version-locked protocol with stable hash",
        "controlled and replicated outcome at tier 3 (or kernel-checked formal proof)",
        "measures the exact registered primary and anti-metric endpoints",
      ],
    },
    stopRule: "Do not advance past Verify, release physical steps, or claim verification until an admissible external oracle exists and returns a qualifying outcome.",
    statement: (spec?.domain ?? "unknown") + ": no admissible external oracle is available yet. Verify pivoted to designing the fastest measurement probe/sensor; no verification claim is made.",
  };
  if (context?.note) probe.note = String(context.note);
  return probe;
}

export function renderRoleContractSummary(contract) {
  const c = resolveRoleContract(contract);
  return stampRoleContract(c).statement + " Mandate: " + c.primary_mandate;
}

/** Deterministic YAML rendering for dossiers / CLI (subset sufficient for the contract). */
export function renderRoleContractYaml(contract) {
  const c = resolveRoleContract(contract);
  const L = ["role_contract:"];
  const indent = (n) => " ".repeat(n);
  const scalar = (v) => {
    if (v === null) return "null";
    if (typeof v === "boolean" || typeof v === "number") return String(v);
    const s = String(v);
    if (s === "" || /[:#\[\]{}&*!|>'"%@`]/.test(s) || /^\s|\s$/.test(s) || /^(true|false|null|yes|no|~)$/i.test(s) || /^-?\d+(\.\d+)?$/.test(s)) return JSON.stringify(s);
    return s;
  };
  const emit = (value, depth) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isPlainObject(item) || Array.isArray(item)) {
          L.push(indent(depth) + "-");
          emit(item, depth + 2);
        } else L.push(indent(depth) + "- " + scalar(item));
      }
      return;
    }
    if (isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (META_KEYS.includes(k)) continue;
        if (isPlainObject(v) || Array.isArray(v)) {
          if (Array.isArray(v) && v.every((x) => !isPlainObject(x) && !Array.isArray(x))) {
            if (v.length === 0) { L.push(indent(depth) + k + ": []"); continue; }
            L.push(indent(depth) + k + ":");
            emit(v, depth + 2);
          } else {
            L.push(indent(depth) + k + ":");
            emit(v, depth + 2);
          }
        } else L.push(indent(depth) + k + ": " + scalar(v));
      }
      return;
    }
    L.push(indent(depth) + scalar(value));
  };
  emit(pickCore(c), 2);
  L.push(indent(2) + "locked: true");
  L.push(indent(2) + "signature: " + scalar(c.signature));
  return L.join("\n") + "\n";
}

export default {
  ROLE_CONTRACT_VERSION, ROLE_ENGINE_NAME, OPERATING_TIERS, REPORTING_VERBOSITIES,
  ROLE_REQUIRED_ARTIFACTS, ROLE_EDITABLE_FIELDS, ROLE_IMMUTABLE_RED_LINES,
  ROLE_EXCLUDED_TARGETS, ROLE_HARD_LIMIT, ROLE_CONTRACT_RULE, CONFIRMED_ROLE_DECISIONS,
  AUTHORITY_MATRIX_DEFAULT, HARD_CONSTRAINTS_DEFAULT, BUDGET_AND_STOP_RULES_DEFAULT,
  REPORTING_FORMAT_DEFAULT, HUMAN_OVERRIDES_DEFAULT,
  roleContractHash, validateRoleContract, createRoleContract, resolveRoleContract,
  stampRoleContract, executionAuthorityForTier, applyMidRunOverrides, cycleFocusFor,
  rolePortfolioPlan, assessRequiredArtifacts, designOracleProbe,
  renderRoleContractSummary, renderRoleContractYaml,
};
