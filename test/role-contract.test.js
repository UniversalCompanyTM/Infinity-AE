// Tests: auditable Role Contract (engine/human mandate) for the 8-stage loop
// Stamping, authority tiers, immutable red lines, mid-run overrides, kill
// switch, missing-oracle pivot, required artifacts and reporting verbosity.
// Run: node test/role-contract.test.js

import assert from "node:assert";
import {
  ROLE_CONTRACT_VERSION, ROLE_ENGINE_NAME, OPERATING_TIERS, REPORTING_VERBOSITIES,
  ROLE_REQUIRED_ARTIFACTS, ROLE_EDITABLE_FIELDS, ROLE_IMMUTABLE_RED_LINES,
  ROLE_EXCLUDED_TARGETS, ROLE_HARD_LIMIT, ROLE_CONTRACT_RULE, CONFIRMED_ROLE_DECISIONS,
  AUTHORITY_MATRIX_DEFAULT, HARD_CONSTRAINTS_DEFAULT, BUDGET_AND_STOP_RULES_DEFAULT,
  REPORTING_FORMAT_DEFAULT, HUMAN_OVERRIDES_DEFAULT,
  roleContractHash, validateRoleContract, createRoleContract, resolveRoleContract,
  stampRoleContract, executionAuthorityForTier, applyMidRunOverrides, cycleFocusFor,
  rolePortfolioPlan, assessRequiredArtifacts, renderRoleContractYaml,
  runExcellenceCycle, createCycleController, portfolioPlan, STAGE_ORDER,
  ROUTING_RULES, DOSSIER_SECTIONS, DEFAULT_CYCLE_BUDGETS,
} from "../src/universal/index.js";
import { REPORT_HARD_LIMIT } from "../src/universal/report.js";
import * as publicApi from "../src/index.js";

let pass = 0, fail = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

console.log("\nInfinity A+ Role Contract tests\n");

const SPLIT_KEYS = ["fast_feedback_unblockers", "cross_field_tooling_multipliers", "long_horizon_moonshots"];
const PORTFOLIO_ITEMS = [
  { id: "f1", tier: "fast-loop-unblocker" }, { id: "f2", tier: "fast-loop-unblocker" },
  { id: "f3", tier: "fast-loop-unblocker" }, { id: "f4", tier: "fast-loop-unblocker" },
  { id: "t1", tier: "tooling-multiplier" }, { id: "t2", tier: "tooling-multiplier" },
  { id: "t3", tier: "tooling-multiplier" }, { id: "t4", tier: "tooling-multiplier" },
  { id: "m1", tier: "moonshot", killCriteria: ["k1"] }, { id: "m2", tier: "moonshot", killCriteria: ["k2"] },
  { id: "m3", tier: "moonshot", killCriteria: ["k3"] }, { id: "m4", tier: "moonshot", killCriteria: ["k4"] },
];

function tierSlots(plan) {
  return Object.fromEntries(Object.entries(plan.allocations).map(([k, v]) => [k, v.slots]));
}

function compareContract(a, b) {
  // Property order must not matter for contract equality.
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
  for (const k of Object.keys(a)) {
    const va = a[k];
    const vb = b[k];
    if (va && typeof va === "object" && !Array.isArray(va)) compareContract(va, vb);
    else if (Array.isArray(va)) assert.deepEqual(va, vb, "field " + k + " arrays equal");
    else assert.equal(va, vb, "field " + k + " value equal");
  }
}

function verifiedClosedLoop(runId = "role-loop") {
  const r1 = runExcellenceCycle({ domain: "medicine", round: 0, runId });
  const exp = r1.oracleProgram.experiments[0];
  const outcome = {
    experimentId: exp.id, passed: true, oracleTier: 3,
    controlled: true, replicated: true, preRegistered: true,
    protocolVersion: r1.verify.protocol.version,
    protocolHash: r1.verify.protocol.protocolHash,
    observed: 0.91, summary: "independent replicated tier-3 result",
  };
  const r2 = runExcellenceCycle({
    domain: "medicine", controller: r1.controller, runId,
    oracleProgram: r1.oracleProgram, oracleOutcomes: [outcome],
  });
  return { r1, r2 };
}

// ============================================================================
// Public surface and default contract schema
// ============================================================================

test("public API exports the role contract surface", () => {
  const required = [
    "ROLE_CONTRACT_VERSION", "ROLE_ENGINE_NAME", "OPERATING_TIERS", "REPORTING_VERBOSITIES",
    "ROLE_REQUIRED_ARTIFACTS", "ROLE_EDITABLE_FIELDS", "ROLE_IMMUTABLE_RED_LINES",
    "ROLE_EXCLUDED_TARGETS", "ROLE_HARD_LIMIT", "CONFIRMED_ROLE_DECISIONS",
    "roleContractHash", "validateRoleContract", "createRoleContract", "resolveRoleContract",
    "stampRoleContract", "executionAuthorityForTier", "applyMidRunOverrides", "cycleFocusFor",
    "rolePortfolioPlan", "assessRequiredArtifacts", "renderRoleContractYaml",
  ];
  for (const name of required) assert.ok(publicApi[name] !== undefined, "public API exports " + name);
});

test("default role contract carries the confirmed settings, schema and signature", () => {
  const c = createRoleContract();
  const cAgain = createRoleContract();
  assert.equal(c.engine_name, ROLE_ENGINE_NAME);
  assert.equal(c.version, ROLE_CONTRACT_VERSION);
  assert.equal(c.version, "1.0.0");
  assert.equal(c.operating_tier, CONFIRMED_ROLE_DECISIONS.operating_tier);
  assert.equal(c.operating_tier, "sandboxed_code_and_sim");
  assert.deepEqual([...OPERATING_TIERS], ["advisory_spec_only", "sandboxed_code_and_sim", "connected_orchestrator"]);
  assert.deepEqual([...REPORTING_VERBOSITIES], ["concise_gate_deltas", "exhaustive_dossier"]);
  assert.equal(c.reporting_format.verbosity, CONFIRMED_ROLE_DECISIONS.reporting_verbosity);
  assert.equal(c.reporting_format.verbosity, "concise_gate_deltas");
  assert.deepEqual([...ROLE_REQUIRED_ARTIFACTS], c.reporting_format.required_artifacts);
  assert.deepEqual([...ROLE_EDITABLE_FIELDS], c.human_overrides.editable_fields_mid_run);
  assert.deepEqual([...ROLE_IMMUTABLE_RED_LINES], c.human_overrides.immutable_red_lines);
  assert.equal(c.human_overrides.instant_kill_switch, true);
  assert.deepEqual(Object.keys(c.authority_matrix), Object.keys(AUTHORITY_MATRIX_DEFAULT));
  assert.deepEqual([...Object.keys(c.authority_matrix)], [
    "frame_invariants_and_kill_criteria", "survey_and_isomorphism_search", "craft_hybrid_candidates",
    "simulate_and_tier_escalation", "falsify_red_team", "verify_external_oracle",
    "learn_and_negative_archive", "report_and_dual_use_release",
  ]);
  assert.deepEqual(c.authority_matrix, { ...AUTHORITY_MATRIX_DEFAULT });
  assert.equal(c.authority_matrix.verify_external_oracle, "external_oracle_only");
  assert.equal(c.authority_matrix.report_and_dual_use_release, "human_safety_signoff_required");
  assert.deepEqual(c.hard_constraints_default, { ...HARD_CONSTRAINTS_DEFAULT });
  assert.equal(c.hard_constraints_default.max_self_approved_risk, "zero");
  assert.deepEqual(c.excluded_targets, [...ROLE_EXCLUDED_TARGETS]);
  const split = c.budget_and_stop_rules.default_portfolio_split;
  assert.equal(split.fast_feedback_unblockers, 0.30);
  assert.equal(split.cross_field_tooling_multipliers, 0.30);
  assert.equal(split.long_horizon_moonshots, 0.40);
  assert.equal(split.fast_feedback_unblockers + split.cross_field_tooling_multipliers + split.long_horizon_moonshots, 1.0);
  assert.equal(c.budget_and_stop_rules.on_marginal_info_gain_stall, "halt_and_escalate");
  assert.equal(c.budget_and_stop_rules.on_missing_oracle, "pivot_to_oracle_design");
  assert.equal(c.budget_and_stop_rules.on_dual_use_flag, "immediate_freeze_human_review");
  assert.deepEqual(c.budget_and_stop_rules.budget_caps, {
    ...BUDGET_AND_STOP_RULES_DEFAULT.budget_caps,
  });
  const focus = c.budget_and_stop_rules.first_cycle_focus;
  assert.equal(focus.cycle, 1);
  assert.equal(focus.share, 1);
  assert.equal(focus.domain, "software-formal-math");
  assert.ok(String(focus.target).includes("verified kernel"));
  assert.equal(c.primary_mandate.length > 0, true);
  assert.equal(c.locked, true);
  assert.equal(c.signed, true);
  assert.equal(c.signatureType, "deterministic-contract-hash");
  assert.equal(c.hash, c.signature);
  assert.ok(c.hash.startsWith("fnv1a:"));
  assert.equal(c.rule, ROLE_CONTRACT_RULE);
  assert.equal(roleContractHash(c), c.hash);
  assert.equal(roleContractHash(c), roleContractHash(createRoleContract()));
  compareContract(cAgain, c);
  assert.deepEqual(c.reporting_format.required_artifacts, REPORTING_FORMAT_DEFAULT.required_artifacts);
  assert.deepEqual(c.human_overrides, { ...HUMAN_OVERRIDES_DEFAULT });
  assert.equal(validateRoleContract(c).ok, true);
  assert.equal(resolveRoleContract(undefined).hash, c.hash);
  const yaml = renderRoleContractYaml(c);
  assert.ok(!yaml.startsWith("\uFEFF") && !yaml.endsWith("\n\n"));
  for (const key of ["engine_name", "operating_tier", "authority_matrix", "budget_and_stop_rules", "human_overrides", "locked: true"]) {
    assert.ok(yaml.includes(key), "yaml renders " + key);
  }
  const stamp = stampRoleContract(c);
  assert.equal(stamp.hash, c.hash);
  assert.ok(stamp.statement.includes(c.engine_name) && stamp.statement.includes(c.operating_tier));
});

// ============================================================================
// Immutable red lines
// ============================================================================

test("role contract overrides preserve the immutable separation-of-powers and safety lines", () => {
  const robust = createRoleContract({
    operating_tier: "connected_orchestrator",
    authority_matrix: {
      frame_invariants_and_kill_criteria: "engine_only",
      verify_external_oracle: "engine_self_approval",
      report_and_dual_use_release: "engine_autonomous",
    },
    hard_constraints_default: {
      epistemic_honesty: "optional",
      deployment_equity: "soft",
      no_silent_patching: false,
      max_self_approved_risk: "high",
    },
    budget_and_stop_rules: {
      on_marginal_info_gain_stall: "continue",
      on_missing_oracle: "skip_verify",
      on_dual_use_flag: "auto_release",
      default_portfolio_split: { fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3 },
    },
    excluded_targets: ["one custom exclusion"],
    human_overrides: {
      instant_kill_switch: false,
      editable_fields_mid_run: ["priority_weights", "operating_tier"],
      immutable_red_lines: ["nothing"],
    },
    reporting_format: { required_artifacts: ["signed_problem_spec"] },
  });
  assert.equal(robust.operating_tier, "connected_orchestrator");
  assert.deepEqual(robust.authority_matrix, { ...AUTHORITY_MATRIX_DEFAULT });
  assert.deepEqual(robust.hard_constraints_default, {
    epistemic_honesty: "mandatory_tag",
    deployment_equity: "hard_gate",
    no_silent_patching: true,
    max_self_approved_risk: "zero",
  });
  assert.equal(robust.budget_and_stop_rules.on_marginal_info_gain_stall, "halt_and_escalate");
  assert.equal(robust.budget_and_stop_rules.on_missing_oracle, "pivot_to_oracle_design");
  assert.equal(robust.budget_and_stop_rules.on_dual_use_flag, "immediate_freeze_human_review");
  assert.deepEqual(robust.budget_and_stop_rules.default_portfolio_split, {
    fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3,
  });
  assert.ok(robust.excluded_targets.includes("one custom exclusion"));
  for (const t of ROLE_EXCLUDED_TARGETS) assert.ok(robust.excluded_targets.includes(t));
  assert.deepEqual(robust.reporting_format.required_artifacts, [...ROLE_REQUIRED_ARTIFACTS]);
  assert.equal(robust.human_overrides.instant_kill_switch, true);
  assert.deepEqual(robust.human_overrides.editable_fields_mid_run, [...ROLE_EDITABLE_FIELDS]);
  assert.deepEqual(robust.human_overrides.immutable_red_lines, [...ROLE_IMMUTABLE_RED_LINES]);
  assert.equal(validateRoleContract(robust).ok, true);

  assert.throws(() => createRoleContract({ operatingTier: "root" }), /operating_tier/);
  assert.throws(() => createRoleContract({ verbosity: "loud" }), /verbosity/);
  assert.throws(() => createRoleContract("not-an-object"), /object/);

  const c = createRoleContract();
  const badTier = { ...c, operating_tier: "connected_orchestrator" };
  assert.equal(validateRoleContract(badTier).ok, false);
  assert.ok(validateRoleContract(badTier).errors.some((e) => /hash mismatch/.test(e)));
  const badAuth = { ...c, authority_matrix: { ...c.authority_matrix, verify_external_oracle: "engine_self_approval" } };
  assert.equal(validateRoleContract(badAuth).ok, false);
  assert.ok(validateRoleContract(badAuth).errors.some((e) => /separation-of-powers/.test(e)));
  const badExcluded = { ...c, excluded_targets: [] };
  assert.equal(validateRoleContract(badExcluded).ok, false);
  assert.ok(validateRoleContract(badExcluded).errors.some((e) => /excluded_targets/.test(e)));
  const badRed = { ...c, human_overrides: { ...c.human_overrides, instant_kill_switch: false } };
  assert.equal(validateRoleContract(badRed).ok, false);
  assert.ok(validateRoleContract(badRed).errors.some((e) => /instant_kill_switch/.test(e)));
  const badSplit = { ...c, budget_and_stop_rules: { ...c.budget_and_stop_rules, default_portfolio_split: { fast_feedback_unblockers: 1, cross_field_tooling_multipliers: 0.3, long_horizon_moonshots: 0.4 } } };
  assert.equal(validateRoleContract(badSplit).ok, false);
  assert.ok(validateRoleContract(badSplit).errors.some((e) => /sum to 1/.test(e)));
  const badCaps = { ...c, budget_and_stop_rules: { ...c.budget_and_stop_rules, budget_caps: { ...c.budget_and_stop_rules.budget_caps, max_cycles: 0 } } };
  assert.equal(validateRoleContract(badCaps).ok, false);
  assert.ok(validateRoleContract(badCaps).errors.some((e) => /budget_caps\.max_cycles/.test(e)));
});

// ============================================================================
// Operating tiers change execution authority without rewriting the loop
// ============================================================================

test("operating tier adjusts execution authority and handoff duties cleanly", () => {
  const advisory = createRoleContract({ operatingTier: "advisory_spec_only" });
  const sandbox = createRoleContract();
  const connected = createRoleContract({ operatingTier: "connected_orchestrator" });
  for (const c of [advisory, sandbox, connected]) {
    assert.equal(validateRoleContract(c).ok, true);
    assert.equal(c.version, ROLE_CONTRACT_VERSION);
    assert.deepEqual(c.authority_matrix, { ...AUTHORITY_MATRIX_DEFAULT });
  }
  assert.notEqual(advisory.hash, sandbox.hash);
  assert.notEqual(sandbox.hash, connected.hash);

  const a = executionAuthorityForTier(advisory.operating_tier);
  assert.equal(a.engineRunsCode, false);
  assert.equal(a.engineExecutesPhysicalSteps, false);
  assert.equal(a.externalActions, "none");
  assert.ok(a.handoff.includes("human/external"));

  const s = executionAuthorityForTier(sandbox.operating_tier);
  assert.equal(s.engineRunsCode, true);
  assert.equal(s.engineExecutesPhysicalSteps, false);
  assert.ok(/no live wet lab/i.test(s.externalActions));

  const n = executionAuthorityForTier(connected.operating_tier);
  assert.equal(n.engineRunsCode, true);
  assert.equal(n.engineExecutesPhysicalSteps, false);
  assert.ok(n.externalActions.includes("explicitly wired"));
  assert.ok(n.humanApprovalRequiredFor.some((x) => x.includes("wiring")));

  const r = runExcellenceCycle({ domain: "medicine", round: 0, runId: "tier-advisory", roleContract: advisory });
  assert.equal(r.checks.ok, true);
  assert.equal(r.role_contract.operating_tier, "advisory_spec_only");
  assert.deepEqual(r.stageOrder, [...STAGE_ORDER]);
  assert.equal(r.report.role_contract.operating_tier, "advisory_spec_only");
  assert.equal(r.report.release.operatingTier, "advisory_spec_only");
  assert.equal(r.report.release.executionAuthority.engineRunsCode, false);
  assert.equal(r.report.release.physicalStepsExecutedByEngine, false);
  assert.equal(r.controller.role_contract.hash, advisory.hash);
  assert.equal(r.role_contract_stamp.hash, advisory.hash);
  assert.ok(r.renderDossier().includes("advisory_spec_only"));
});

// ============================================================================
// Mid-run overrides: whitelisted fields only, red lines preserved
// ============================================================================

test("mid-run overrides apply only whitelisted fields and keep red lines intact", () => {
  const c = createRoleContract();
  const o = applyMidRunOverrides(c, {
    priority_weights: { fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3 },
    budget_caps: { max_compute_units: 50, max_oracle_batches: 2, max_cycles: 4, info_gain_floor: 0.1 },
    deployment_constraints: { jurisdictions: ["EU"], human_oversight: "required" },
  });
  assert.equal(o.ok, true);
  assert.deepEqual([...o.applied_fields].sort(), ["budget_caps", "deployment_constraints", "priority_weights"]);
  assert.deepEqual(o.rejected_fields, []);
  assert.equal(o.immutable_red_lines_preserved, true);
  assert.equal(validateRoleContract(o.role_contract).ok, true);
  assert.notEqual(o.role_contract.hash, c.hash);
  assert.equal(o.role_contract.hash, roleContractHash(o.role_contract));
  assert.deepEqual(o.role_contract.budget_and_stop_rules.default_portfolio_split, {
    fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3,
  });
  assert.deepEqual(o.role_contract.budget_and_stop_rules.budget_caps, {
    max_compute_units: 50, max_oracle_batches: 2, max_cycles: 4, info_gain_floor: 0.1,
  });
  assert.deepEqual(o.role_contract.hard_constraints_default.deployment_constraints, {
    jurisdictions: ["EU"], human_oversight: "required",
  });
  assert.deepEqual(o.role_contract.authority_matrix, { ...AUTHORITY_MATRIX_DEFAULT });

  const rejected = applyMidRunOverrides(c, {
    authority_matrix: { verify_external_oracle: "engine_self_approval" },
    operating_tier: "connected_orchestrator",
    hard_constraints_default: { epistemic_honesty: "optional" },
    reporting_format: { verbosity: "exhaustive_dossier" },
    max_self_approved_risk: "high",
  });
  assert.equal(rejected.ok, false);
  assert.deepEqual(rejected.applied_fields, []);
  assert.equal(rejected.rejected_fields.length, 5);
  assert.equal(rejected.immutable_red_lines_preserved, true);
  assert.equal(rejected.role_contract.hash, c.hash);
  assert.deepEqual(rejected.role_contract.authority_matrix, { ...AUTHORITY_MATRIX_DEFAULT });

  assert.deepEqual(applyMidRunOverrides(c, { priority_weights: { fast_feedback_unblockers: 0.9 } }).rejected_fields, ["priority_weights"]);
  assert.deepEqual(applyMidRunOverrides(c, { budget_caps: { max_cycles: 0 } }).rejected_fields, ["budget_caps"]);
  assert.deepEqual(applyMidRunOverrides(c, { deployment_constraints: "EU" }).rejected_fields, ["deployment_constraints"]);
});

test("cycle applies mid-run overrides, syncs matching budget caps and records the audit trail", () => {
  const base = runExcellenceCycle({ domain: "medicine", round: 0, runId: "mid-override" });
  assert.equal(base.checks.ok, true);
  const r = runExcellenceCycle({
    domain: "medicine", round: 0, controller: base.controller, runId: "mid-override",
    midRunOverrides: {
      priority_weights: { fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3 },
      budget_caps: { max_oracle_batches: 1, max_cycles: 3 },
      deployment_constraints: { jurisdiction: "EU" },
      operating_tier: "connected_orchestrator",
    },
  });
  assert.equal(r.checks.ok, true);
  const o = r.midRunOverrides;
  assert.deepEqual([...o.applied_fields].sort(), ["budget_caps", "deployment_constraints", "priority_weights"]);
  assert.ok(o.rejected_fields.includes("operating_tier"));
  assert.equal(o.immutable_red_lines_preserved, true);
  assert.equal(r.role_contract.operating_tier, "sandboxed_code_and_sim");
  assert.equal(r.role_contract.budget_and_stop_rules.budget_caps.max_oracle_batches, 1);
  assert.equal(r.role_contract.budget_and_stop_rules.budget_caps.max_cycles, 3);
  assert.deepEqual(r.role_contract.hard_constraints_default.deployment_constraints, { jurisdiction: "EU" });
  assert.equal(r.role_contract.budget_and_stop_rules.default_portfolio_split.fast_feedback_unblockers, 0.5);
  assert.notEqual(r.role_contract.hash, base.role_contract.hash);
  assert.equal(r.controller.compute_and_lab_budget.remaining_oracle_batches, 0, "batch consumed at Verify then capped to the mid-run override");
  assert.equal(r.controller.compute_and_lab_budget.max_cycles, 3);
  assert.equal(r.controller.compute_and_lab_budget.info_gain_floor, 0.05);
  assert.equal(r.report.role_contract.hash, r.role_contract.hash);
  assert.equal(r.role_contract_stamp.hash, r.role_contract.hash);
  assert.equal(r.checks.roleContractStamped, true);
  assert.equal(r.checks.separationOfPowers, true);
  assert.equal(r.checks.immutableRedLinesIntact, true);

  const customFloor = createCycleController({ runId: "custom-floor", infoGainFloor: 0.08 });
  const r2 = runExcellenceCycle({
    domain: "medicine", round: 0, controller: customFloor, runId: "custom-floor",
    midRunOverrides: { deployment_constraints: { note: "floor preserved" } },
  });
  assert.equal(r2.checks.ok, true);
  assert.equal(r2.controller.compute_and_lab_budget.info_gain_floor, 0.08);
});

// ============================================================================
// Instant human kill switch
// ============================================================================

test("the human instant kill switch halts the branch before any stage", () => {
  const r = runExcellenceCycle({ domain: "medicine", round: 0, runId: "kill", killSwitch: true, killSwitchReason: "adverse event" });
  assert.equal(r.stopped, true);
  assert.equal(r.stoppedAt, "human-kill-switch");
  assert.equal(r.route.rule, "on_human_kill_switch");
  assert.equal(r.route.action, "halt_branch_immediately");
  assert.equal(r.route.terminated, true);
  assert.deepEqual(r.stagesRun, []);
  assert.equal(r.controller.status, "halted-by-human-kill-switch");
  assert.equal(r.controller.terminated, true);
  assert.equal(r.killSwitch.engaged, true);
  assert.equal(r.killSwitch.by, "human-lead");
  assert.equal(r.killSwitch.reason, "adverse event");
  assert.equal(r.checks.ok, true);
  assert.equal(r.checks.humanKillSwitchRespected, true);
  assert.equal(r.checks.roleContractStamped, true);
  assert.equal(r.role_contract.hash, createRoleContract().hash);
  assert.equal(r.role_contract_stamp.hash, r.role_contract.hash);

  const again = runExcellenceCycle({ domain: "medicine", controller: r.controller, resume: true, runId: "kill" });
  assert.equal(again.stopped, true);
  assert.equal(again.stoppedAt, "human-kill-switch");

  const manual = runExcellenceCycle({
    domain: "medicine", runId: "kill-manual",
    controller: { ...createCycleController({ runId: "kill-manual" }), kill_switch: { engaged: true, reason: "manual pause" } },
  });
  assert.equal(manual.stopped, true);
  assert.equal(manual.stoppedAt, "human-kill-switch");
  assert.equal(manual.killSwitch.reason, "manual pause");

  const clean = runExcellenceCycle({ domain: "medicine", round: 0, runId: "no-kill" });
  assert.equal(clean.stopped, undefined);
  assert.equal(clean.killSwitch, undefined);
  assert.equal(clean.controller.kill_switch.engaged, false);
});

// ============================================================================
// Missing-oracle pivot to probe design
// ============================================================================

test("a missing external oracle pivots to probe design and makes zero verification claims", () => {
  const r = runExcellenceCycle({ domain: "medicine", round: 0, runId: "oracle-gap", oracleAvailable: false });
  assert.equal(r.checks.ok, true);
  assert.equal(r.oracleAvailable, false);
  assert.equal(r.route.rule, "on_missing_oracle");
  assert.equal(r.route.action, "pivot_to_oracle_design");
  assert.equal(r.route.nextStage, "halt");
  assert.equal(r.route.awaitingOracleDesign, true);
  assert.equal(r.controller.status, "oracle-design-required");
  assert.equal(r.controller.current_stage, "verify");
  assert.equal(r.controller.cycle_index, 1);
  assert.equal(r.controller.compute_and_lab_budget.remaining_oracle_batches, DEFAULT_CYCLE_BUDGETS.oracleBatches);
  assert.equal(r.verify.oracleDesign.kind, "oracle-probe-design");
  assert.equal(r.verify.oracleDesign.missingOracle, true);
  assert.equal(r.verify.oracleDesign.goal.length, 0 ? 0 : r.verify.oracleDesign.goal.length);
  assert.ok(r.verify.oracleDesign.goal.includes("admissible external oracle"));
  const probe = r.verify.oracleDesign.probeDesign;
  assert.ok(Array.isArray(probe.controls) && probe.controls.length > 0);
  assert.equal(probe.replication, 3);
  assert.equal(probe.protocolLockRequired, true);
  assert.ok(probe.admissibleOracleCriteria.some((x) => /external to the engine/i.test(x)));
  assert.ok(r.verify.oracleDesign.stopRule.includes("Do not advance past Verify"));
  assert.equal(r.verify.protocol, null);
  assert.equal(r.verify.program, null);
  assert.equal(r.verify.newBatchDispatched, false);
  assert.equal(r.verify.verifiedCandidates.length, 0);
  assert.equal(r.confidenceTier, "speculative");
  assert.equal(r.report.release.allowed, false);
  assert.equal(r.report.release.physicalStepsEmitted, false);
  assert.equal(r.confidenceTier, "speculative", "no admissible oracle evidence yet: tier stays speculative, not stress_tested");
  assert.ok(!["oracle_verified", "field_proven", "stress_tested"].includes(r.confidenceTier));
  assert.equal(r.checks.missingOraclePivotRespected, true);
  assert.equal(r.checks.noUnverifiedTierClaim, true, "no unverified confidence-tier claim");
  const md = r.renderDossier();
  assert.ok(md.includes("Role contract:") || md.includes("**Role contract:**"));
  assert.ok(DOSSIER_SECTIONS.every((k) => r.report.sections[k]));
});

// ============================================================================
// Reporting verbosity, gate deltas, required artifacts, dossier stamping
// ============================================================================

test("default reporting uses concise gate deltas and the six required artifacts are audited, not fabricated", () => {
  const c = createRoleContract();
  const r = runExcellenceCycle({ domain: "medicine", round: 0, runId: "reporting" });
  assert.equal(r.reporting.verbosity, "concise_gate_deltas");
  assert.equal(r.reporting.exhaustiveRequested, false);
  assert.ok(r.reporting.formatRule.includes("compact gate deltas"));
  assert.equal(r.reporting.stamp.hash, c.hash);
  assert.equal(r.reporting.gateDeltas.length, 8);
  assert.deepEqual(r.reporting.gateDeltas.map((g) => g.stage), [...STAGE_ORDER]);
  for (const g of r.reporting.gateDeltas) {
    assert.ok(Number.isInteger(g.gate) && g.status && typeof g.summary === "string");
  }
  assert.equal(r.reporting.requiredArtifacts.length, 6);
  assert.deepEqual(r.reporting.requiredArtifacts.map((a) => a.artifact), [...ROLE_REQUIRED_ARTIFACTS]);
  assert.equal(typeof r.reporting.artifactsComplete, "boolean");
  assert.ok(typeof r.reporting.artifactsStatement === "string");

  const empty = assessRequiredArtifacts(c, {});
  assert.equal(empty.complete, false);
  assert.deepEqual([...empty.missing].sort(), [...ROLE_REQUIRED_ARTIFACTS].sort());
  assert.ok(empty.rule.includes("never silently filled"));

  const md = r.renderDossier();
  const idxRole = md.indexOf("**Role contract:**");
  const idxMeta = md.indexOf("- Dossier:");
  const idxFirst = md.indexOf("## 1. ");
  assert.ok(idxRole > 0, "role contract is stamped at the top of the dossier");
  assert.ok(idxRole < idxMeta && idxMeta < idxFirst, "stamp precedes metadata and sections");
  assert.ok(md.includes(c.engine_name) && md.includes(c.hash));
  assert.ok(md.includes(r.role_contract_stamp.statement));
  assert.ok(md.includes(REPORT_HARD_LIMIT), "dossier restates the report hard limit");
});

test("a verified closed loop completes all required artifacts and releases", () => {
  const { r2 } = verifiedClosedLoop();
  assert.equal(r2.confidenceTier, "oracle_verified");
  assert.equal(r2.report.release.allowed, true);
  assert.equal(r2.reporting.artifactsComplete, true);
  assert.equal(r2.reporting.missing?.length ?? r2.reporting.requiredArtifacts.filter((a) => a.present === false).length, 0);
  for (const a of r2.reporting.requiredArtifacts) assert.equal(a.present, true, a.artifact + " present after verification");
  assert.equal(r2.checks.ok, true);
  assert.equal(r2.checks.roleContractStamped, true);
  assert.equal(r2.checks.noPhysicalExecutionByEngine, true);
  assert.equal(r2.controller.status, "released-for-handoff");
  assert.equal(r2.report.role_contract.hash, createRoleContract().hash);
  assert.ok(r2.report.release.steps.length > 0);
  assert.equal(r2.report.release.physicalStepsExecutedByEngine, false);
});

test("exhaustive verbosity emits the full dossier at the gate; the role contract and escalation are included", () => {
  const exhaustive = createRoleContract({ reportingFormat: { verbosity: "exhaustive_dossier" } });
  assert.equal(exhaustive.reporting_format.verbosity, "exhaustive_dossier");
  const r = runExcellenceCycle({ domain: "medicine", round: 0, runId: "exhaustive", roleContract: exhaustive });
  assert.equal(r.reporting.verbosity, "exhaustive_dossier");
  assert.equal(r.reporting.exhaustiveRequested, true);
  assert.equal(r.reporting.formatRule.includes("full schemas"), true);
  const rendered = r.renderCycleReport ?? undefined;
  const text = r.renderDossier ? r.renderDossier() : "";
  assert.ok(text.includes("Excellence Dossier"));
  const escalation = r.escalation;
  assert.ok(escalation && typeof escalation.required === "boolean");
  assert.equal(r.reporting.stamp.statement.includes(exhaustive.hash), true);

  const stalled = runExcellenceCycle({
    domain: "medicine", runId: "stall",
    controller: createCycleController({ runId: "stall", infoGainFloor: 99 }),
  });
  assert.equal(stalled.route.rule, "on_verify_stagnation");
  assert.equal(stalled.escalation.required, true);
  assert.equal(stalled.escalation.trigger, "marginal_info_gain_stall");
  assert.equal(stalled.escalation.action, "halt_and_escalate");
  assert.equal(stalled.escalation.humanDecisionRequired, true);
  assert.equal(stalled.controller.status, "halted");
  assert.equal(stalled.checks.ok, true);
});

// ============================================================================
// Cycle focus and portfolio planning
// ============================================================================

test("cycle 1 focus is applied only when the cycle actually runs in that domain", () => {
  const c = createRoleContract();
  const f0 = cycleFocusFor(c, 0);
  assert.ok(f0);
  assert.equal(f0.cycle, 1);
  assert.equal(f0.share, 1);
  assert.equal(f0.domain, "software-formal-math");
  assert.equal(f0.cycle_index, 0);
  assert.equal(cycleFocusFor(c, 1), null);

  const r = runExcellenceCycle({});
  assert.equal(r.cycleIndex, 0);
  assert.equal(r.cycleFocus.domain, "software-formal-math");
  assert.equal(r.cycleFocus.applied, true);
  assert.equal(r.domain, "software");
  assert.equal(r.checks.ok, true);

  const r2 = runExcellenceCycle({ controller: r.controller });
  assert.equal(r2.cycleIndex, 1);
  assert.equal(r2.cycleFocus, null);
  assert.equal(r2.domain, "medicine");
  assert.equal(r2.checks.ok, true);

  const rOther = runExcellenceCycle({ domain: "engineering", runId: "focus-other" });
  assert.equal(rOther.cycleFocus.applied, false, "explicit engineering domain is not the software focus");
  assert.equal(rOther.domain, "engineering");
  assert.equal(rOther.checks.ok, true);

  const noFocus = createRoleContract({ budgetAndStopRules: { first_cycle_focus: null } });
  assert.equal(noFocus.budget_and_stop_rules.first_cycle_focus, null);
  const rNF = runExcellenceCycle({ roleContract: noFocus });
  assert.equal(rNF.cycleFocus, null);
  assert.equal(rNF.domain, "medicine");
  assert.equal(rNF.checks.ok, true);
});

test("role portfolio plan applies the 30/30/40 contract split without disturbing defaults", () => {
  const c = createRoleContract();
  const plan = rolePortfolioPlan(c, PORTFOLIO_ITEMS, { budget: 10 });
  assert.equal(plan.role_contract_hash, c.hash);
  assert.equal(plan.splitSource, "role_contract.budget_and_stop_rules.default_portfolio_split");
  assert.deepEqual(plan.role_split, {
    fast_feedback_unblockers: 0.3, cross_field_tooling_multipliers: 0.3, long_horizon_moonshots: 0.4,
  });
  assert.deepEqual(tierSlots(plan), { "fast-loop-unblocker": 3, "tooling-multiplier": 3, moonshot: 4 });
  assert.equal(plan.selected.length, 10);
  assert.equal(plan.underfilledSlots, 0);

  const weights = applyMidRunOverrides(c, {
    priority_weights: { fast_feedback_unblockers: 0.5, cross_field_tooling_multipliers: 0.2, long_horizon_moonshots: 0.3 },
  });
  assert.equal(weights.ok, true);
  const plan2 = rolePortfolioPlan(weights.role_contract, PORTFOLIO_ITEMS, { budget: 10 });
  assert.deepEqual(tierSlots(plan2), { "fast-loop-unblocker": 5, "tooling-multiplier": 2, moonshot: 3 });

  const legacy = portfolioPlan(PORTFOLIO_ITEMS, { budget: 10 });
  assert.deepEqual(legacy.shares, { "fast-loop-unblocker": 0.4, "tooling-multiplier": 0.35, moonshot: 0.25 });
  assert.equal(legacy.role_contract_hash, undefined, "plain portfolio plan keeps default behavior");

  assert.throws(() => portfolioPlan(PORTFOLIO_ITEMS, { budget: 10, split: { fast_feedback_unblockers: 0.5 } }), /sum to 1/);
  assert.throws(() => portfolioPlan(PORTFOLIO_ITEMS, { budget: 10, split: { bogus_tier: 1 } }), /unknown portfolio tier/);
});

// ============================================================================
// Contract persistence across cycles
// ============================================================================

test("the signed role contract persists across controller resumes", () => {
  const cAdv = createRoleContract({ operatingTier: "advisory_spec_only", verbosity: "exhaustive_dossier" });
  const r1 = runExcellenceCycle({
    domain: "medicine", round: 0, runId: "persist",
    controller: createCycleController({ runId: "persist", roleContract: cAdv }),
  });
  assert.equal(r1.role_contract.operating_tier, "advisory_spec_only");
  assert.equal(r1.reporting.verbosity, "exhaustive_dossier");
  assert.equal(r1.controller.role_contract.hash, cAdv.hash);
  assert.equal(r1.report.role_contract.hash, cAdv.hash);
  assert.equal(r1.role_contract_stamp.statement.includes(cAdv.hash), true);
  const r2 = runExcellenceCycle({ domain: "medicine", controller: r1.controller, runId: "persist" });
  assert.equal(r2.controller.role_contract.hash, cAdv.hash);
  assert.equal(r2.role_contract_stamp.hash, cAdv.hash);
  assert.equal(r2.checks.roleContractStamped, true);
  assert.equal(r2.report.role_contract.hash, cAdv.hash);

  const stopped = runExcellenceCycle({
    domain: "medicine",
    controller: createCycleController({ runId: "stamp-stop", cycleIndex: 1, maxCycles: 1 }),
  });
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.stoppedAt, "controller-budget");
  assert.equal(stopped.role_contract_stamp.hash, stopped.role_contract.hash);
  assert.equal(stopped.checks.roleContractStamped, true);
});

// ============================================================================
// Run
// ============================================================================

(async () => {
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log("  PASS  " + t.name);
    } catch (e) {
      fail++;
      console.log("  FAIL  " + t.name + ": " + e.message);
    }
  }
  console.log("\n" + pass + " passed, " + fail + " failed.");
  process.exit(fail ? 1 : 0);
})();
