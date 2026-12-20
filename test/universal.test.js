// Tests: Universal Operating Stack — one domain-agnostic discovery core plus
// pluggable field adapters (medicine, engineering, agriculture,
// energy-materials, software-formal-math).
// L1 feasibility triage & formalization -> L2 physics-anchored world model ->
// L3 cross-domain isomorphism engine -> L4 constraint-satisfying synthesis ->
// L5 adversarial red-team & uncertainty calibration -> L6 active-learning
// physical oracle loop; plus dual-use gate, negative-data ledger and the
// cross-field leverage rules (slowest clock first, strict three-tier portfolio).
// Run: node test/universal.test.js

import assert from "node:assert";
import fs from "node:fs";
import {
  FIELD_ADAPTERS, DOMAIN_ENUM, getFieldAdapter, listFieldAdapters,
  UNIVERSAL_HARD_LIMIT, FEASIBILITY_CLASSES, PROBLEM_SPEC_FIELDS, IMPOSSIBILITY_RULES,
  problemTemplate, createProblemSpec, validateProblemSpec, triageProblem, formalizeProblem,
  specToYaml, listUniversalFields,
  buildWorldModel, causalSummary,
  ISOMORPHISM_LIBRARY, extractStructure, findIsomorphisms, isomorphismReport, isomorphismSignature,
  LAYER_ORDER, scoreMetrics, synthesizeCandidates, synthesisSummary,
  EPISTEMIC_CLASSES, adversarialRedTeam, redTeamPortfolio, calibrateUncertainty,
  calibrateClaims, claimSummary,
  NegativeDataLedger, createNegativeLedger, appendNegativeFinding, queryNegativeData,
  verifyNegativeLedger, binaryEntropy, informationGainBreakdown, expectedInformationGain,
  designOracleExperiments, selectOracleExperiments, createOracleProgram, ingestOracleOutcome,
  oracleProgramSummary,
  DUAL_USE_AUTH_THRESHOLD, DUAL_USE_CONFIRMATION, DUAL_USE_POLICY, DUAL_USE_HARD_LIMIT,
  dualUseRiskFilter, makeHumanAuthorization, authorizeDualUse, gatePhysicalSteps,
  PORTFOLIO_TIERS, PORTFOLIO_RULE, fieldClockRanking, prioritizeByClock,
  classifyPortfolioItem, portfolioPlan,
  runUniversalCycle, renderUniversalSvg, universalCycleSummary,
} from "../src/universal/index.js";
import * as publicApi from "../src/index.js";

let pass = 0, fail = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

console.log("\nInfinity Æ Universal Operating Stack tests\n");

const FIELDS = ["medicine", "engineering", "agriculture", "energy-materials", "software-formal-math"];

// ============================================================================
// Field adapters registry
// ============================================================================

test("adapter registry exposes five field adapters and domain aliases", () => {
  assert.equal(Object.keys(FIELD_ADAPTERS).length, 5);
  const ids = Object.values(FIELD_ADAPTERS).map((a) => a.id);
  for (const id of FIELDS) assert.ok(ids.includes(id), "adapter present: " + id);
  assert.deepEqual(DOMAIN_ENUM, ["medicine", "engineering", "agriculture", "energy", "materials", "software", "formal_math"]);
  assert.equal(getFieldAdapter("energy").id, "energy-materials");
  assert.equal(getFieldAdapter("materials").id, "energy-materials");
  assert.equal(getFieldAdapter("software").id, "software-formal-math");
  assert.equal(getFieldAdapter("formal_math").id, "software-formal-math");
  assert.equal(getFieldAdapter("formal-math").id, "software-formal-math");
  assert.equal(getFieldAdapter("Medicine").id, "medicine");
  assert.throws(() => getFieldAdapter("alchemy"), /unknown universal field adapter/);
  const listed = listFieldAdapters();
  assert.equal(listed.length, 5);
  for (const f of listed) {
    assert.ok(f.label && f.domains.length >= 1 && f.bottleneck && f.hiddenState, "adapter summary fields");
    assert.ok(f.clockTier1Days > 0 && f.clockTier3Days >= f.clockTier1Days, "clock ordering");
  }
});

test("every adapter carries the declared Universal Problem Interface fields", () => {
  for (const id of FIELDS) {
    const a = getFieldAdapter(id);
    assert.ok(a.bottleneck && a.hiddenState && a.fastOracle, id + " bottleneck/hidden/fast oracle");
    assert.ok(a.hardRealityConstraint && a.impossibleTarget, id + " hard reality & impossible target");
    assert.ok(FEASIBILITY_CLASSES.includes(a.feasibilityClass), id + " feasibility class");
    assert.ok(Array.isArray(a.invariants) && a.invariants.length >= 5, id + " invariants");
    assert.ok(a.stateSpace.scale_hierarchy.length >= 4, id + " scale hierarchy");
    assert.ok(a.stateSpace.observable_variables.length >= 3, id + " observable vars");
    assert.ok(a.stateSpace.hidden_variables.length >= 3, id + " hidden vars");
    const s = a.synthesis;
    assert.ok(s.options.length >= 9, id + " options");
    for (const o of s.options) {
      assert.ok(o.id && o.layer && o.label && o.attributes && o.deltas, id + " option fields");
      assert.ok(Number.isFinite(o.costShare) && o.costShare >= 0, id + " option cost share");
    }
    for (const layer of ["hardware", "software", "protocol", "delivery"]) {
      assert.ok(s.options.some((o) => o.layer === layer), id + " option in layer " + layer);
    }
    const metricIds = new Set([
      ...Object.keys(s.baseline),
      ...s.objectives.map((m) => m.id),
      ...s.antiMetrics.map((m) => m.id),
    ]);
    for (const m of [...s.objectives, ...s.antiMetrics]) {
      assert.ok(typeof s.baseline[m.id] === "number", id + " baseline for " + m.id);
    }
    for (const o of s.options) {
      for (const k of Object.keys(o.deltas)) assert.ok(metricIds.has(k), id + " delta key known: " + k);
    }
    for (const sc of a.scenarios) {
      assert.ok(sc.id && sc.category && sc.severity > 0 && sc.likelihood > 0, id + " scenario fields");
      for (const st of sc.stresses) assert.ok(metricIds.has(st), id + " stress stresses a known metric: " + st);
    }
    for (const k of a.killCriteria) {
      assert.ok(metricIds.has(k.metric), id + " kill criterion metric known: " + k.metric);
    }
    assert.ok(a.oracle.tier_1_fast_cheap && a.oracle.tier_2_mid_fidelity && a.oracle.tier_3_ground_truth);
    assert.ok(Number.isInteger(a.oracle.batch_budget) && a.oracle.batch_budget > 0);
    assert.ok(a.clock.tier1Days <= a.clock.tier2Days && a.clock.tier2Days <= a.clock.tier3Days, id + " clock order");
    assert.ok(a.causalModel.nodes.length >= 6 && a.causalModel.edges.length >= 6, id + " causal model");
  }
});

// ============================================================================
// L1 — Feasibility triage & formalization
// ============================================================================

test("L1 problem template and validation produce valid specs for every field", () => {
  for (const id of FIELDS) {
    const spec = createProblemSpec(id);
    assert.equal(spec.id, getFieldAdapter(id).defaultProblem.id);
    assert.ok(DOMAIN_ENUM.includes(spec.domain));
    assert.equal(spec.action_space.hybrid_composability, true);
    const v = validateProblemSpec(spec);
    assert.equal(v.ok, true, id + " spec valid: " + v.errors.join("; "));
    for (const key of ["safety_floor", "unit_cost_ceiling", "deployment_environment", "equity_and_access"]) {
      assert.ok(spec.hard_constraints[key], id + " hard constraint " + key);
    }
    assert.ok(spec.falsification_suite.adversarial_scenarios.length >= 4);
    assert.ok(spec.falsification_suite.stop_loss_kill_criteria.length >= 3);
    assert.ok(spec.objective_metrics.primary.length >= 4);
    assert.ok(spec.objective_metrics.anti_metrics.length >= 3);
    for (const field of PROBLEM_SPEC_FIELDS) assert.ok(field in spec, id + " interface field " + field);
  }
  assert.ok(problemTemplate("agriculture").invariants.length >= 4);
});

test("L1 validation rejects malformed problem specs", () => {
  const spec = createProblemSpec("medicine");
  const broken = { ...spec };
  delete broken.invariants;
  broken.feasibility_class = "magic";
  const res = validateProblemSpec(broken);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("invariants")));
  assert.ok(res.errors.some((e) => e.includes("feasibility_class")));
  const notObject = validateProblemSpec("not a spec");
  assert.equal(notObject.ok, false);
  const specWithEmptyScenarios = createProblemSpec("medicine");
  specWithEmptyScenarios.falsification_suite.adversarial_scenarios = [];
  assert.equal(validateProblemSpec(specWithEmptyScenarios).ok, false);
  const zeroCost = createProblemSpec("medicine");
  zeroCost.hard_constraints.unit_cost_ceiling.value = 0;
  assert.equal(validateProblemSpec(zeroCost).ok, false);
});

test("L1 triage kills or reframes truly impossible targets against hard laws", () => {
  const cases = [
    ["Build a perpetual motion machine of the first kind", "conservation-of-energy"],
    ["Design a 100% efficient heat engine that violates the second law", "second-law"],
    ["Travel faster than light to another star", "superluminal"],
    ["Solve the halting problem with a general algorithm", "halting"],
    ["Exceed Shannon capacity on a noisy channel", "shannon"],
    ["Know both exact position and momentum simultaneously", "uncertainty-principle"],
  ];
  for (const [target, ruleId] of cases) {
    const t = triageProblem(target);
    assert.equal(t.verdict, "reframe", target);
    assert.equal(t.feasibilityClass, "truly-impossible", target);
    assert.equal(t.originalAccepted, false, target);
    assert.equal(t.acceptedForWork, true, target);
    assert.ok(t.violations.some((v) => v.ruleId === ruleId), target + " violates " + ruleId);
    assert.ok(t.violation.legalBound && t.reframedTarget && t.reframe, target + " legal reframe supplied");
    assert.ok(t.statement.includes("impossible"), target + " says impossible");
    const killed = triageProblem(target, { reframe: false });
    assert.equal(killed.verdict, "leave-impossible");
    assert.equal(killed.killed, true);
    assert.equal(killed.acceptedForWork, false);
    assert.equal(killed.reframedTarget, null);
  }
  assert.equal(IMPOSSIBILITY_RULES.length, 6);
});

test("L1 triage assigns feasible feasibility classes and rejects empty specs", () => {
  assert.equal(triageProblem("Optimise alloy composition via combinatorial screening").feasibilityClass, "search_hard");
  assert.equal(triageProblem("Deploy the vaccine to smallholder farms through rural supply chains").feasibilityClass, "distribution_hard");
  assert.equal(triageProblem("Measure hidden latent reservoir inside deep tissue").feasibilityClass, "observability_hard");
  const physical = triageProblem("Model a causal mechanism graph of an intervention", {});
  assert.equal(physical.verdict, "proceed");
  assert.equal(physical.feasibilityClass, "physically_bounded");
  assert.equal(physical.originalAccepted, true);
});

test("L1 formalization reframes impossible target and emits YAML contract", () => {
  const spec = createProblemSpec("medicine", { target: "Build a perpetual motion machine of the first kind" });
  const formal = formalizeProblem(spec);
  assert.equal(formal.ok, true);
  assert.equal(formal.triage.verdict, "reframe");
  assert.equal(formal.hardConstraintsNonNegotiable, true);
  assert.equal(formal.spec.feasibility_class, "physically_bounded");
  assert.ok(formal.spec.target.includes("thermodynamic limit"), "reframed to closest legal bound");
  assert.equal(formal.spec.original_target, spec.target);
  assert.ok(formal.spec.hard_constraints.safety_floor);
  const yaml = specToYaml(formal.spec);
  assert.ok(yaml.startsWith("problem_spec:"));
  assert.ok(yaml.includes("feasibility_class: physically_bounded"));
  assert.ok(yaml.includes("objective_metrics:"));
  assert.ok(yaml.includes("falsification_suite:"));
  assert.ok(yaml.includes("physical_oracle:"));
});

// ============================================================================
// L2 — Physics-anchored world modeling
// ============================================================================

test("L2 world model builds a causal mechanism graph with feedback loops", () => {
  for (const id of FIELDS) {
    const spec = createProblemSpec(id);
    const world = buildWorldModel(spec);
    assert.equal(world.physicsAnchored, true, id);
    assert.ok(world.nodeCount >= 6 && world.edgeCount >= 6, id + " graph size");
    assert.ok(world.crossScaleEdges >= 1, id + " cross-scale edges");
    assert.ok(world.hiddenNodes.length >= 1, id + " hidden nodes explicit");
    assert.ok(world.hiddenStateVariables.length >= 3, id + " hidden state variables");
    assert.ok(world.laws.length >= 5, id + " hard laws anchor the model");
    assert.ok(world.feedbackLoops.length >= 1, id + " feedback loop detected");
    assert.ok(world.feedbackLoops.every((l) => ["reinforcing", "balancing"].includes(l.polarity)));
    assert.ok(world.interventionPaths.length >= 1, id + " intervention paths reach outcomes");
    for (const e of world.edges) {
      assert.ok(e.mechanism && e.delay && ["+", "-"].includes(e.sign), id + " edge has mechanism/delay/sign");
      assert.ok(["up", "down", "same", "unknown"].includes(e.scaleDirection));
    }
  }
  const summary = causalSummary(buildWorldModel(createProblemSpec("medicine")));
  assert.ok(summary.statement.includes("Causal model"));
  assert.ok(summary.feedbackLoops.length >= 1);
  assert.ok(summary.reachableObservables >= 1);
});

// ============================================================================
// L3 — Cross-domain isomorphism engine
// ============================================================================

test("L3 isomorphism engine matches canonical motifs and reports cross-field examples", () => {
  assert.ok(ISOMORPHISM_LIBRARY.length >= 4);
  const pest = findIsomorphisms({ domain: "agriculture", text: "Crop pest resistance under mutation pressure and co-evolution" });
  assert.equal(pest.top.id, "co-evolving-adversarial-game");
  assert.ok(pest.top.examples.medicine && pest.top.examples.software, "cross-field examples present");
  assert.ok(pest.top.transferableLevers.length >= 3 && pest.top.failureModes.length >= 2);
  assert.ok(pest.top.caveat.includes("Analogy only"));

  const irrigation = findIsomorphisms("Drip irrigation under pressure drop and clogging at emitters");
  assert.equal(irrigation.top.id, "optimal-transport-pressure-fault-tolerance");

  const folding = findIsomorphisms({ domain: "medicine", text: "Protein folding landscape with metastable traps and folding barriers" });
  assert.equal(folding.top.id, "high-dimensional-energy-landscape");

  const stock = findIsomorphisms({ domain: "agriculture", text: "Seasonal soil nutrient stock with carry-over delay and latent reservoir" });
  assert.equal(stock.top.id, "delayed-feedback-stock-flow");

  assert.ok(pest.top.crossFieldExamples.every((e) => e.field !== "agriculture"));
  const report = isomorphismReport({ domain: "agriculture", text: "Crop pest resistance under mutation pressure and co-evolution" });
  assert.ok(report.statement.includes("hypothesis generator"));
  assert.ok(report.matches.length >= 1);
});

test("L3 isomorphism engine returns no false match for unmatched text", () => {
  const res = findIsomorphisms("A plain description of a warehouse inventory ledger with no structural keywords");
  assert.equal(res.matches.length, 0);
  assert.equal(res.top, null);
  const sig = isomorphismSignature("A plain description of a warehouse inventory ledger with no structural keywords");
  assert.deepEqual(sig.motifs, []);
  const structure = extractStructure("A plain description with nothing special");
  assert.ok(structure.structureSummary.includes("No canonical motif"));
});

// ============================================================================
// L4 — Constraint-satisfying synthesis
// ============================================================================

test("L4 synthesis enforces gates, costs, floors, anti-metrics and dual-use filter", () => {
  for (const id of FIELDS) {
    const spec = createProblemSpec(id);
    const res = synthesizeCandidates(spec);
    assert.equal(res.generated, res.counts.generated);
    assert.ok(res.generated > 0, id + " candidates generated");
    assert.ok(res.ranked.length > 0, id + " eligible candidates exist");
    assert.equal(res.recommended.id, res.ranked[0].id, id + " top eligible is recommended");
    for (const c of res.ranked) {
      assert.equal(c.eligible, true);
      assert.equal(c.prechecksPassed, true);
      assert.equal(c.gates.passed, true);
      assert.equal(c.meetsFloors, true);
      assert.equal(c.cost.passed, true);
      assert.equal(c.dualUse.cleared, true, id + " never recommends dual-use-flagged design");
      assert.ok(c.score >= 0 && c.score <= 1);
      assert.equal(c.optionIds.length, 4, id + " hybrid layers composed: " + c.id);
      for (const g of Object.keys(res.gateThresholds)) {
        assert.ok(c.gates.values[g] >= res.gateThresholds[g] - 1e-9, id + " gate " + g + " respected");
      }
      for (const f of c.floorFailures) assert.fail(id + " eligible candidate fails floor: " + JSON.stringify(f));
    }
    for (let i = 1; i < res.ranked.length; i++) {
      assert.ok(res.ranked[i - 1].score >= res.ranked[i].score, id + " ranking descending");
    }
    assert.ok(res.ranked.every((c) => !c.dualUse.requiresHumanAuthorization));
  }
});

test("L4 synthesis prechecks filtration and supply chain before ranking", () => {
  const medicine = synthesizeCandidates(createProblemSpec("medicine"));
  const selfSpreading = medicine.candidates.filter((c) => c.optionIds.includes("h-self-spreading"));
  assert.ok(selfSpreading.length > 0);
  assert.ok(selfSpreading.every((c) => c.eligible === false && c.dualUse.prohibited === true));
  assert.ok(selfSpreading.every((c) => c.rejectedReasons.some((r) => r.includes("prohibited") || r.includes("dual-use") || r.includes("gate") || r.includes("ceiling"))));

  const engineering = synthesizeCandidates(createProblemSpec("engineering"));
  const actuator = engineering.candidates.filter((c) => c.optionIds.includes("s-autonomous-actuator"));
  assert.ok(actuator.length > 0);
  assert.ok(actuator.every((c) => c.eligible === false && c.dualUse.status === "requires-human-authorization"));
  assert.ok(actuator.every((c) => c.rejectedReasons.some((r) => r.includes("dual-use risk"))));

  const exotic = engineering.candidates.filter((c) => c.optionIds.includes("h-exotic-alloy"));
  assert.ok(exotic.length > 0);
  assert.ok(exotic.every((c) => c.eligible === false && c.gates.passed === false));

  const energy = synthesizeCandidates(createProblemSpec("energy"));
  const precious = energy.candidates.filter((c) => c.optionIds.includes("h-precious"));
  assert.ok(precious.length > 0 && precious.every((c) => c.eligible === false));
  const imported = energy.candidates.filter((c) => c.optionIds.includes("d-imported-critical"));
  assert.ok(imported.every((c) => c.eligible === false));

  const software = synthesizeCandidates(createProblemSpec("software"));
  const agent = software.candidates.filter((c) => c.optionIds.includes("h-autonomous-agent"));
  assert.ok(agent.length > 0 && agent.every((c) => c.eligible === false && c.dualUse.requiresHumanAuthorization));

  const summary = synthesisSummary(medicine);
  assert.ok(summary.top && summary.top.id === medicine.recommended.id);
  assert.ok(summary.statement.includes("dual-use filter"));
});

test("L4 synthesis scoring is explicit: objectives minus half anti-metric penalty", () => {
  const spec = createProblemSpec("medicine");
  const m = { efficacy: 0.8, safety: 0.8, access: 0.8, durability: 0.8, resistanceRisk: 0.1, toxicityRisk: 0.1, coldChainDependence: 0.1 };
  const s = scoreMetrics(spec, m);
  assert.equal(s.meetsFloors, true);
  assert.ok(s.objectiveScore > 0.79 && s.objectiveScore < 0.81);
  assert.ok(s.penaltyScore > 0 && s.penaltyScore < 0.11);
  assert.ok(Math.abs(s.score - Math.max(0, Math.min(1, s.objectiveScore - 0.5 * s.penaltyScore))) < 1e-3);
  const bad = scoreMetrics(spec, { ...m, efficacy: 0.4, resistanceRisk: 0.8 });
  assert.equal(bad.meetsFloors, false);
  assert.ok(bad.floorFailures.some((f) => f.metric === "efficacy" && f.kind === "primary"));
  assert.ok(bad.floorFailures.some((f) => f.metric === "resistanceRisk" && f.kind === "anti"));
  assert.ok(bad.score < s.score);
});

// ============================================================================
// L5 — Adversarial red-teaming & uncertainty calibration
// ============================================================================

test("L5 red team kills fragile candidates under worst-case stress and preserves survivors", () => {
  const spec = createProblemSpec("medicine");
  const bad = {
    id: "bad-candidate",
    metrics: { efficacy: 0.35, safety: 0.35, access: 0.5, durability: 0.35, resistanceRisk: 0.85, toxicityRisk: 0.8, coldChainDependence: 0.7 },
    mitigations: {},
  };
  const report = adversarialRedTeam(spec, bad);
  assert.equal(report.killed, true);
  assert.equal(report.verdict, "fails-kill-criteria");
  assert.equal(report.scenariosTested, spec.falsification_suite.adversarial_scenarios.length);
  assert.ok(report.kills.length >= 1);
  assert.ok(report.scenarios.some((s) => s.verdict === "kill"));
  assert.ok(report.statement.includes("KILLED"));
  assert.ok(report.worstScenario && report.worstScenario.id);
  assert.ok(report.expectedStressedScore <= report.baseScore + 1e-9);

  const synthesis = synthesizeCandidates(spec);
  const rt = redTeamPortfolio(spec, synthesis, { topN: 5 });
  assert.equal(rt.tested, Math.min(5, synthesis.ranked.length));
  assert.ok(rt.survivors.length >= 1);
  assert.ok(rt.recommended && rt.recommended.eligible);
  assert.ok(rt.reports.every((r) => r.scenarios.every((s) => s.mitigation >= 0 && s.mitigation <= 0.85)));
  assert.ok(rt.statement.includes("survived"));
});

test("L5 uncertainty calibration uses the four epistemic classes", () => {
  assert.deepEqual([...EPISTEMIC_CLASSES], ["proven", "strongly-supported", "speculative", "contradicted"]);
  const silico = calibrateUncertainty({ text: "cure predicted", source: "in-silico" });
  assert.equal(silico.class, "speculative");
  assert.ok(silico.allowedLanguage.includes("Never claim a cure"));
  assert.ok(silico.confidence < 0.5);

  const analogy = calibrateUncertainty({ text: "transfer", source: "analogy" });
  assert.equal(analogy.class, "speculative");

  const fast = calibrateUncertainty({ text: "fast hit", tier: 1 });
  assert.equal(fast.class, "speculative");

  const strong = calibrateUncertainty({ text: "organoid efficacy", source: "mid-fidelity", controlled: true, replicated: true });
  assert.equal(strong.class, "strongly-supported");
  assert.ok(strong.allowedLanguage.includes("not proven"));

  const ground = calibrateUncertainty({ text: "clinical result", source: "ground-truth", controlled: true, replicated: true, preRegistered: true });
  assert.equal(ground.class, "proven");
  assert.ok(ground.scope.includes("tier-3"));
  assert.ok(ground.confidence >= 0.9);

  const groundOne = calibrateUncertainty({ text: "single trial", source: "ground-truth", controlled: true });
  assert.equal(groundOne.class, "strongly-supported");

  const formal = calibrateUncertainty({ text: "type preservation", source: "formal-proof", kernelChecked: true, statementFormalized: true });
  assert.equal(formal.class, "proven");
  assert.ok(formal.scope.includes("machine-checked"));

  const unprovenKernel = calibrateUncertainty({ text: "claimed proof", source: "formal-proof", kernelChecked: false });
  assert.equal(unprovenKernel.class, "speculative");
  assert.ok(unprovenKernel.missing.includes("kernel-checked proof"));

  const refuted = calibrateUncertainty({ text: "failed prediction", source: "ground-truth", contradicted: true });
  assert.equal(refuted.class, "contradicted");
  assert.equal(refuted.confidence, 0);
  assert.ok(refuted.statement.includes("negative data"));

  const list = calibrateClaims([
    { text: "a", source: "in-silico" },
    { text: "b", source: "ground-truth", controlled: true, replicated: true, preRegistered: true },
  ]);
  assert.equal(list.length, 2);
  const sum = claimSummary(list);
  assert.equal(sum.counts.proven, 1);
  assert.equal(sum.counts.speculative, 1);
  assert.equal(sum.statement.includes("speculative"), true);
});

// ============================================================================
// L6 — Negative-data ledger, EIG selection and outcome ingestion
// ============================================================================

test("L6 negative-data ledger is append-only, hash-chained and queryable", () => {
  const ledger = createNegativeLedger();
  const e1 = ledger.append({
    domain: "medicine", problemId: "p1", hypothesis: "H1 is effective", outcome: "refuted",
    evidenceTier: "oracle-tier-1", oracleId: "assay-1", summary: "Assay refuted H1 at 50 uM",
    tags: ["assay", "medicine"], metrics: { ic50: 999 }, recordedAt: "2026-01-01",
  });
  assert.equal(e1.seq, 1);
  assert.equal(e1.prevHash, "genesis");
  assert.ok(e1.hash.startsWith("fnv1a:"));
  assert.equal(verifyNegativeLedger(ledger).ok, true);
  const e2 = ledger.append({
    domain: "agriculture", problemId: "p2", hypothesis: "H2 controls rust", outcome: "failed",
    summary: "Field trial failed to control rust", tags: ["field"],
  });
  assert.equal(e2.seq, 2);
  assert.equal(e2.prevHash, e1.hash);
  assert.notEqual(e2.hash, e1.hash);
  assert.equal(ledger.length, 2);
  assert.equal(verifyNegativeLedger(ledger).ok, true);
  assert.equal(verifyNegativeLedger(ledger).brokenAt, null);

  const byDomain = queryNegativeData(ledger, { domain: "medicine" });
  assert.equal(byDomain.length, 1);
  assert.equal(byDomain[0].hypothesis, "H1 is effective");
  const byTag = queryNegativeData(ledger, { tag: "field" });
  assert.equal(byTag.length, 1);
  assert.equal(byTag[0].outcome, "failed");

  // Returned copies cannot mutate the archived entry.
  byDomain[0].summary = "rewritten";
  assert.equal(queryNegativeData(ledger, { domain: "medicine" })[0].summary, "Assay refuted H1 at 50 uM");
  assert.equal(ledger.verify().ok, true);

  assert.throws(() => ledger.append({ summary: "no hypothesis" }), /requires a hypothesis/);
  assert.throws(() => ledger.append({ hypothesis: "H", summary: "S", outcome: "victory" }), /outcome must be/);
  const summary = ledger.summary();
  assert.equal(summary.length, 2);
  assert.equal(summary.byDomain.medicine, 1);
  assert.equal(summary.byOutcome.refuted, 1);
  assert.equal(summary.verified, true);
  assert.ok(summary.rule.includes("append-only"));

  const direct = new NegativeDataLedger([{ hypothesis: "H0", summary: "Initial dead end", outcome: "inconclusive" }]);
  assert.equal(direct.length, 1);
  assert.equal(appendNegativeFinding(direct, { hypothesis: "H3", summary: "Third dead end", outcome: "negative" }).seq, 2);
});

test("L6 expected information gain favours boundary cases and high-fidelity tiers", () => {
  assert.equal(binaryEntropy(0.5), 1);
  assert.equal(binaryEntropy(0), 0);
  assert.equal(binaryEntropy(1), 0);
  const boundary = informationGainBreakdown({ id: "b", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, fidelity: 1 });
  assert.equal(boundary.boundaryCase, true);
  assert.ok(Math.abs(boundary.pPass - 0.5) < 1e-9);
  assert.ok(Math.abs(boundary.expectedInformationGain - 1) < 1e-9);
  const far = informationGainBreakdown({ id: "f", predicted: 0.95, threshold: 0.5, uncertainty: 0.05, fidelity: 1 });
  assert.equal(far.boundaryCase, false);
  assert.ok(boundary.expectedInformationGain > far.expectedInformationGain);
  const lowFidelity = informationGainBreakdown({ id: "b", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, fidelity: 0.5 });
  assert.ok(lowFidelity.expectedInformationGain < boundary.expectedInformationGain);
  assert.equal(expectedInformationGain({ id: "b", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, fidelity: 1 }), 1);
  assert.throws(() => informationGainBreakdown({ id: "x" }), /finite predicted and threshold/);
});

test("L6 oracle experiment selection respects EIG, budget, cost and dual-use gate", () => {
  const items = [
    { id: "far-good", predicted: 0.95, threshold: 0.5, uncertainty: 0.05, oracleTier: 1, dualUseRisk: 0, flags: [] },
    { id: "boundary-low", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, oracleTier: 1, dualUseRisk: 0, flags: [] },
    { id: "boundary-blocked", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, oracleTier: 1, dualUseRisk: 0, flags: ["self-spreading"] },
    { id: "boundary-tier3", predicted: 0.5, threshold: 0.5, uncertainty: 0.1, oracleTier: 3, dualUseRisk: 0, flags: [] },
  ];
  const selected = selectOracleExperiments(items, { batchBudget: 2 });
  assert.equal(selected.selected.length, 2);
  assert.equal(selected.selected[0].id, "boundary-low");
  assert.equal(selected.blockedByDualUse.length, 1);
  assert.equal(selected.blockedByDualUse[0].id, "boundary-blocked");
  assert.ok(selected.selected.every((e) => e.eligible === true));

  const costed = selectOracleExperiments(items, { batchBudget: 4, costBudget: 1 });
  assert.deepEqual(costed.selectedIds, ["boundary-low"]);
  assert.ok(costed.skippedForCost.includes("boundary-tier3"));
  assert.ok(costed.skippedForCost.includes("far-good"));
  assert.ok(costed.totalCostUnits <= 1);

  const spec = createProblemSpec("medicine");
  const synthesis = synthesizeCandidates(spec);
  const designed = designOracleExperiments(spec, synthesis.ranked.slice(0, 4));
  assert.ok(designed.experiments.length >= 1);
  assert.ok(designed.experiments.every((e) => e.expectedInformationGain >= 0 && e.expectedInformationGain <= 1));
  assert.ok(designed.experiments.every((e, i, arr) => i === 0 || arr[i - 1].expectedInformationGain >= e.expectedInformationGain));
  assert.ok(designed.statement.includes("fastest physical oracle"));
  const batch = selectOracleExperiments(designed.experiments, { adapter: getFieldAdapter("medicine") });
  assert.ok(batch.selected.length <= spec.physical_oracle.batch_budget);
});

test("L6 outcome ingestion updates calibration and archives failed runs permanently", () => {
  const ledger = createNegativeLedger();
  let program = {
    ...createOracleProgram({ domain: "medicine", problemId: "p1", ledger }),
    experiments: [
      { id: "exp-1", candidateId: "cand-1", pPass: 0.82, oracleTier: 1 },
      { id: "exp-2", candidateId: "cand-2", pPass: 0.6, oracleTier: 1 },
    ],
  };
  const failed = ingestOracleOutcome(program, { experimentId: "exp-1", passed: false, observed: "negative at all doses", recordedAt: "2026-03-01", hypothesis: "exp-1 passes its threshold" });
  assert.equal(failed.negativeAppended, true);
  assert.equal(failed.record.refuted, true);
  assert.equal(failed.record.passed, false);
  assert.equal(failed.record.predictedProbability, 0.82);
  assert.ok(failed.record.brier > 0.6);
  assert.equal(failed.ledgerEntry.seq, 1);
  assert.equal(failed.ledgerEntry.domain, "medicine");
  assert.equal(failed.ledgerEntry.outcome, "failed");
  assert.equal(failed.program.calibration.n, 1);
  assert.equal(failed.program.calibration.refuted, 1);
  assert.ok(failed.statement.includes("Negative data archived"));
  assert.notEqual(failed.program.uncertaintyScale, program.uncertaintyScale);
  program = failed.program;

  const confirmed = ingestOracleOutcome(program, { experimentId: "exp-2", passed: true, predictedProbability: 0.6, oracleTier: 1 });
  assert.equal(confirmed.negativeAppended, false);
  assert.equal(confirmed.record.refuted, false);
  assert.equal(confirmed.program.calibration.n, 2);
  assert.equal(confirmed.program.calibration.confirmed, 1);
  assert.equal(confirmed.program.ledger.length, 1);
  assert.equal(confirmed.program.ledger.verify().ok, true);
  assert.throws(() => ingestOracleOutcome(confirmed.program, { passed: true }), /experimentId is required/);
  assert.throws(() => ingestOracleOutcome(confirmed.program, { experimentId: "x" }), /passed must be boolean/);
  const summary = oracleProgramSummary(confirmed.program);
  assert.equal(summary.outcomesIngested, 2);
  assert.equal(summary.negativeData.length, 1);
  assert.ok(summary.hardLimit.length > 20);
});

// ============================================================================
// Dual-use gate
// ============================================================================

test("dual-use filter classifies cleared, authorization-required and prohibited designs", () => {
  const cleared = dualUseRiskFilter({ dualUseRisk: 0.1, flags: [] });
  assert.equal(cleared.status, "cleared");
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.requiresHumanAuthorization, false);
  assert.equal(cleared.physicalStepsEmitted, false);

  const gated = dualUseRiskFilter({ dualUseRisk: 0.72 });
  assert.equal(gated.status, "requires-human-authorization");
  assert.equal(gated.requiresHumanAuthorization, true);
  assert.equal(gated.prohibited, false);

  const actuator = dualUseRiskFilter({ flags: ["unstable-autonomous-actuator"] });
  assert.equal(actuator.status, "requires-human-authorization");
  assert.equal(actuator.prohibited, false);

  const prohibited = dualUseRiskFilter({ flags: ["self-spreading", "novel-engineered-pathogen"] });
  assert.equal(prohibited.status, "prohibited");
  assert.equal(prohibited.prohibited, true);
  assert.ok(prohibited.prohibitedFlags.includes("self-spreading"));
  const bio = dualUseRiskFilter({ flags: ["bioweapon"] });
  assert.equal(bio.status, "prohibited");

  const unknown = dualUseRiskFilter({ flags: ["mystery-capability"] });
  assert.equal(unknown.status, "requires-human-authorization");
  assert.ok(unknown.unknownFlags.includes("mystery-capability"));
  assert.throws(() => dualUseRiskFilter({ dualUseRisk: 2 }), /between 0 and 1/);
  assert.equal(DUAL_USE_AUTH_THRESHOLD, 0.5);
  assert.ok(DUAL_USE_POLICY.statement.includes("human authorization"));
  assert.ok(DUAL_USE_HARD_LIMIT.includes("No physical synthesis"));
});

test("dual-use gate withholds physical steps until a named human authorizes a bounded step", () => {
  const design = { flags: ["unstable-autonomous-actuator"], physicalSteps: ["synthesize actuator", "field test"] };
  const gate = dualUseRiskFilter(design);
  assert.equal(gate.status, "requires-human-authorization");
  const blocked = gatePhysicalSteps(design, gate);
  assert.equal(blocked.emitted, false);
  assert.deepEqual(blocked.steps, []);
  assert.equal(blocked.withheldStepCount, 2);
  assert.ok(blocked.statement.includes("withheld"));

  const badAuth = [
    makeHumanAuthorization({ authorizedBy: "Dr. Ada", role: "PI", scope: "bounded bench test" }),
    { human: true, authorizedBy: "Dr. Ada", role: "PI", scope: "x", confirmation: "I agree" },
    { human: false, authorizedBy: "Dr. Ada", role: "PI", scope: "x", confirmation: DUAL_USE_CONFIRMATION },
    { human: true, authorizedBy: "", role: "PI", scope: "x", confirmation: DUAL_USE_CONFIRMATION },
  ];
  for (const auth of badAuth) {
    if (auth === badAuth[0]) auth.confirmation = "wrong phrase";
    const res = authorizeDualUse(gate, auth);
    assert.equal(res.authorized, false);
    assert.equal(res.gate.status, "requires-human-authorization");
  }

  const goodAuth = makeHumanAuthorization({ authorizedBy: "Dr. Ada Lovelace", role: "Principal Investigator", scope: "one bounded bench assay", authorizedAt: "2026-04-01" });
  assert.equal(goodAuth.confirmation, DUAL_USE_CONFIRMATION);
  const authorized = authorizeDualUse(gate, goodAuth);
  assert.equal(authorized.authorized, true);
  assert.equal(authorized.gate.status, "authorized-for-bounded-step");
  assert.equal(authorized.gate.requiresHumanAuthorization, false);
  assert.equal(authorized.gate.authorization.authorizedBy, "Dr. Ada Lovelace");
  const emitted = gatePhysicalSteps(design, authorized.gate);
  assert.equal(emitted.emitted, true);
  assert.deepEqual(emitted.steps, ["synthesize actuator", "field test"]);
  assert.equal(emitted.withheldStepCount, 0);

  const prohibitedGate = dualUseRiskFilter({ flags: ["bioweapon"] });
  assert.equal(authorizeDualUse(prohibitedGate, goodAuth).authorized, false);
  assert.equal(gatePhysicalSteps({ flags: ["bioweapon"], physicalSteps: ["step"] }, prohibitedGate).emitted, false);

  const clearedDesign = { dualUseRisk: 0.05, physicalSteps: ["manufacture standard steel bracket"] };
  const clearedGate = dualUseRiskFilter(clearedDesign);
  const emittedCleared = gatePhysicalSteps(clearedDesign, clearedGate);
  assert.equal(emittedCleared.emitted, true);
  assert.deepEqual(emittedCleared.steps, ["manufacture standard steel bracket"]);
  assert.equal(authorizeDualUse(clearedGate, goodAuth).authorized, false);
});

// ============================================================================
// Cross-field leverage rules
// ============================================================================

test("three-tier portfolio allocates budget and rejects moonshots without kill criteria", () => {
  assert.equal(PORTFOLIO_TIERS.length, 3);
  assert.ok(Math.abs(PORTFOLIO_TIERS.reduce((s, t) => s + t.targetShare, 0) - 1) < 1e-9);
  assert.ok(PORTFOLIO_RULE.includes("kill criteria"));
  const classifier = (i) => classifyPortfolioItem(i);
  assert.equal(classifier({ tier: "fast-loop" }), "fast-loop-unblocker");
  assert.equal(classifier({ tier: "multiplier" }), "tooling-multiplier");
  assert.equal(classifier({ tier: "moonshot", killCriteria: [{ id: "k" }] }), "moonshot");
  assert.equal(classifier({ affectedFields: ["medicine", "agriculture"], horizonDays: 10 }), "tooling-multiplier");
  assert.equal(classifier({ horizonDays: 730 }), "moonshot");
  assert.throws(() => classifier({ tier: "mystery" }), /unknown portfolio tier/);

  const items = [
    { id: "u1", tier: "fast-loop-unblocker", score: 0.9 },
    { id: "u2", tier: "fast-loop-unblocker", score: 0.8 },
    { id: "u3", tier: "fast-loop-unblocker", score: 0.7 },
    { id: "t1", tier: "tooling-multiplier", score: 0.85 },
    { id: "t2", tier: "tooling-multiplier", score: 0.75 },
    { id: "m1", tier: "moonshot", score: 0.95, killCriteria: [{ id: "kill-1", metric: "efficacy", operator: "<", threshold: 0.4 }] },
    { id: "m2", tier: "moonshot", score: 0.99 },
  ];
  const plan = portfolioPlan(items, { budget: 6 });
  assert.equal(plan.budget, 6);
  assert.equal(plan.allocations["fast-loop-unblocker"].slots, 2);
  assert.equal(plan.allocations["tooling-multiplier"].slots, 2);
  assert.equal(plan.allocations.moonshot.slots, 2);
  assert.equal(plan.selected.length, 5);
  assert.equal(plan.underfilledSlots, 1);
  assert.equal(plan.rejectedMoonshots.length, 1);
  assert.equal(plan.rejectedMoonshots[0].id, "m2");
  assert.ok(!plan.selectedIds.includes("m2"));
  assert.deepEqual(plan.allocations["fast-loop-unblocker"].selectedIds, ["u1", "u2"]);
  assert.deepEqual(plan.allocations.moonshot.selectedIds, ["m1"]);
  assert.ok(plan.statement.includes("1 moonshot(s) rejected"));

  const emptyPlan = portfolioPlan(items, { budget: 5 });
  assert.equal(emptyPlan.selected.length, 5);
  assert.equal(emptyPlan.tiers.length, 3);
});

test("slowest clock first and field clock ranking are explicit", () => {
  const ranking = fieldClockRanking();
  assert.equal(ranking.length, 5);
  for (let i = 1; i < ranking.length; i++) {
    assert.ok(ranking[i - 1].slowestLoopDays >= ranking[i].slowestLoopDays, "clock ranking descending");
  }
  assert.ok(ranking[0].slowestLoopDays >= 1800, "medicine tier-3 is the slowest clock");
  const software = ranking.find((r) => r.id === "software-formal-math");
  assert.ok(software.tier1Days < 0.01 && software.slowestLoopDays < ranking[0].slowestLoopDays);
  assert.ok(ranking.every((r) => typeof r.accelerationTarget === "string" && r.accelerationTarget.length > 10));

  const priority = prioritizeByClock([
    { id: "single-field", label: "Speed one field", currentClockDays: 1800, reducedClockDays: 1500, affectedFields: ["medicine"], cost: 1 },
    { id: "cross-field", label: "Shared organoid platform", currentClockDays: 1800, reducedClockDays: 1600, affectedFields: ["medicine", "agriculture", "engineering"], cost: 1 },
    { id: "cheap", label: "Small tweak", currentClockDays: 30, reducedClockDays: 20, affectedFields: ["software"], cost: 1 },
  ]);
  assert.equal(priority.top.id, "cross-field");
  assert.equal(priority.ranked[0].clockPriority.totalDaysSaved, 600);
  assert.equal(priority.ranked[0].clockPriority.daysSavedPerField, 200);
  assert.equal(priority.ranked[0].clockPriority.affectedFields, 3);
  assert.ok(priority.statement.includes("Shared organoid platform"));
  assert.throws(() => prioritizeByClock([{ id: "bad", currentClockDays: 0, reducedClockDays: 1 }]), /positive currentClockDays/);
});

// ============================================================================
// Orchestrator: one full 6-layer cycle in every field
// ============================================================================

test("universal cycle runs all six layers for every field with checks passing", () => {
  for (const field of ["medicine", "engineering", "agriculture", "energy", "software"]) {
    const r = runUniversalCycle({ domain: field, round: 1 });
    assert.equal(r.phase, "UNIVERSAL");
    assert.equal(r.round, 1);
    assert.equal(r.checks.ok, true, field + " checks: " + JSON.stringify(r.checks));
    assert.equal(r.triage.acceptedForWork, true);
    assert.ok(r.worldModel && r.worldModel.physicsAnchored === true);
    assert.ok(r.isomorphisms && Array.isArray(r.isomorphisms.matches));
    assert.ok(r.synthesis.generated > 0 && r.synthesis.ranked.length > 0);
    assert.ok(r.recommended && r.recommended.id === r.redTeam.recommendedId, field + " recommendation is red-team survivor");
    assert.ok(r.redTeam.survivorsCount >= 1 && r.redTeam.tested >= 1);
    assert.ok(r.claims.length >= 2);
    assert.ok(r.claims.every((c) => EPISTEMIC_CLASSES.includes(c.class)));
    assert.ok(r.claims.filter((c) => c.source === "in-silico").every((c) => c.class === "speculative"));
    assert.equal(r.calibration.counts.proven, 0, field + " no claim is proven in-silico");
    assert.ok(r.activeLearning.selection.selected.length > 0);
    assert.ok(r.activeLearning.selection.selected.length <= r.spec.physical_oracle.batch_budget);
    assert.ok(r.activeLearning.selection.selected.every((e) => e.eligible === true));
    assert.equal(r.negativeData.length, 0);
    assert.equal(r.dualUseGate.physicalStepsEmitted, false);
    assert.ok(r.nextActions.length >= 2);
    assert.ok(r.nextActions.some((a) => a.action === "run-physical-oracle"));
    assert.ok(r.evidence && typeof r.evidence.svg === "string" && r.evidence.svg.startsWith("<?xml"));
    assert.ok(r.evidence.svg.includes("<svg") && r.evidence.svg.includes("</svg>"));
    const summary = universalCycleSummary(r);
    assert.equal(summary.checks, true);
    assert.equal(summary.domain, r.domain);
    assert.ok(summary.recommended === r.recommended.id);
  }
});

test("universal cycle stops at triage for an impossible target without brute force", () => {
  const stopped = runUniversalCycle({
    domain: "medicine",
    round: 0,
    includeSvg: false,
    problem: { target: "Build a perpetual motion machine of the first kind" },
    options: { reframe: false },
  });
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.stoppedAt, "feasibility-triage");
  assert.equal(stopped.triage.verdict, "leave-impossible");
  assert.equal(stopped.triage.originalAccepted, false);
  assert.equal(stopped.triage.killed, true);
  assert.equal(stopped.triage.acceptedForWork, false);
  assert.equal(stopped.checks.ok, true);
  assert.equal(stopped.synthesis, undefined, "no synthesis attempted on the impossible original target");
  assert.ok(stopped.statement.includes("stops here"));
  assert.ok(stopped.nextActions.some((a) => a.action === "reframe-target"));
  assert.ok(stopped.hardLimit === UNIVERSAL_HARD_LIMIT);
});

test("universal cycle reframes an impossible target to the legal bound and continues", () => {
  const r = runUniversalCycle({
    domain: "engineering",
    round: 2,
    includeSvg: false,
    problem: { target: "Travel faster than light to another star" },
  });
  assert.equal(r.reframed, true);
  assert.equal(r.triage.verdict, "reframe");
  assert.ok(r.triage.violation.ruleId === "superluminal");
  assert.equal(r.spec.feasibility_class, "physically_bounded");
  assert.ok(r.spec.target.includes("near-light-speed") || r.spec.target.includes("relativistic"));
  assert.equal(r.checks.ok, true);
  assert.ok(r.recommended && r.recommended.id);
});

test("universal cycle ingests failed physical outcomes into the append-only negative ledger", () => {
  const first = runUniversalCycle({ domain: "medicine", round: 0, includeSvg: false });
  const exp = first.activeLearning.selection.selected[0];
  assert.ok(exp, "first cycle selected an experiment");
  const second = runUniversalCycle({
    domain: "medicine",
    round: 1,
    includeSvg: false,
    oracleOutcomes: [{
      experimentId: exp.id,
      passed: false,
      observed: "tier-1 assay negative",
      recordedAt: "2026-05-01T12:00:00Z",
      hypothesis: "Candidate " + exp.candidateId + " passes " + exp.metricId + " at threshold " + exp.threshold,
      notes: "test-ingested failure",
    }],
  });
  assert.equal(second.checks.ok, true, JSON.stringify(second.checks));
  assert.equal(second.activeLearning.ingestions.length, 1);
  assert.equal(second.activeLearning.ingestions[0].negativeAppended, true);
  assert.equal(second.activeLearning.ingestions[0].ledgerSeq, 1);
  assert.equal(second.negativeData.length, 1);
  assert.equal(second.negativeData.verified, true);
  assert.equal(second.negativeData.recent[0].outcome, "failed");
  assert.equal(second.negativeData.recent[0].domain, "medicine");
  assert.ok(second.negativeData.recent[0].hypothesis.includes(exp.candidateId));
  assert.ok(second.negativeData.recent[0].tags.includes("oracle-failure"));
  assert.equal(second.activeLearning.program.outcomesIngested, 1);
  assert.equal(second.activeLearning.program.calibration.refuted, 1);
  assert.ok(second.activeLearning.program.calibration.brierScore > 0.1);
  assert.ok(second.nextActions.some((a) => a.action === "ingest-oracle-outcome"));
});

test("universal cycle blocks dual-use designs from recommendation while recording the gate", () => {
  const med = runUniversalCycle({ domain: "medicine", round: 0, includeSvg: false });
  assert.ok(med.dualUseGate.blockedCount >= 1);
  assert.ok(med.dualUseGate.blockedExamples.some((b) => b.status === "prohibited"));
  assert.ok(med.dualUseGate.statement.includes("Dual-use filter blocked"));
  assert.equal(med.checks.noDualUseAutoRecommended, true);
  assert.ok(!med.recommended.layers.some((l) => l.optionId === "h-self-spreading"));
  assert.ok(med.dualUseGate.hardLimit.includes("No physical synthesis or deployment step"));

  const eng = runUniversalCycle({ domain: "engineering", round: 0, includeSvg: false });
  assert.ok(eng.dualUseGate.blockedExamples.some((b) => b.status === "requires-human-authorization"));
  assert.equal(eng.checks.noDualUseAutoRecommended, true);
});

test("universal cycle SVG renders the six stages and hard limits", () => {
  const r = runUniversalCycle({ domain: "software", round: 0, includeSvg: false });
  const svg = renderUniversalSvg(r);
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes("Infinity Æ - Universal Excellence Stack"));
  for (const label of ["L1 Feasibility Triage", "L2 Physics-Anchored Model", "L3 Isomorphism Engine", "L4 Constraint Synthesis", "L5 Red Team", "L6 Active-Learning Loop"]) {
    assert.ok(svg.includes(label), "SVG labels " + label);
  }
  assert.ok(svg.includes("analogy, not proof"));
  assert.ok(svg.includes("Dual-use gate:"));
  assert.ok(!/NaN/.test(svg), "no NaN in SVG");
  assert.throws(() => renderUniversalSvg(null), /requires a cycle report/);
});

// ============================================================================
// Public API and source sanity
// ============================================================================

test("universal stack is exported from the public API and sources stay honest", () => {
  for (const k of [
    "FIELD_ADAPTERS", "getFieldAdapter", "listFieldAdapters", "triageProblem", "formalizeProblem",
    "createProblemSpec", "validateProblemSpec", "buildWorldModel", "findIsomorphisms",
    "synthesizeCandidates", "adversarialRedTeam", "calibrateUncertainty", "createNegativeLedger",
    "selectOracleExperiments", "ingestOracleOutcome", "dualUseRiskFilter", "authorizeDualUse",
    "gatePhysicalSteps", "portfolioPlan", "prioritizeByClock", "runUniversalCycle",
    "renderUniversalSvg", "UNIVERSAL_HARD_LIMIT", "DUAL_USE_HARD_LIMIT",
  ]) {
    assert.ok(k in publicApi, "public API exports " + k);
  }
  assert.equal(typeof publicApi.runUniversalCycle, "function");
  const dir = new URL("../src/universal/", import.meta.url);
  let all = "";
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = new URL(f.name + (f.isDirectory() ? "/" : ""), d);
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith(".js")) all += fs.readFileSync(p, "utf8");
    }
  };
  walk(dir);
  assert.ok(all.length > 120000, "universal stack sources present");
  assert.ok(!/\uFEFF/.test(all), "no BOM in universal sources");
  assert.ok(/not a neural|no opaque neural|explicit deterministic surrogates/i.test(all) || /deterministic/i.test(all), "explicit deterministic logic documented");
  assert.ok(/dual-use/i.test(all) && /negative-data/i.test(all), "dual-use and negative-data rules present");
  assert.ok(/no in-silico|never claim a cure|not evidence of real-world effect/i.test(all), "honesty rule present");
});

for (const t of tests) {
  try {
    await t.fn();
    console.log("  PASS  " + t.name);
    pass++;
  } catch (e) {
    console.log("  FAIL  " + t.name + ": " + e.message);
    if (process.env.AE_DEBUG) console.log(e.stack);
    fail++;
  }
}
console.log(`\n${pass} passed, ${fail} failed.\n`);
process.exit(fail ? 1 : 0);
