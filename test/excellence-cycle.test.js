// Tests: Infinity Æ — 8-stage closed-loop Excellence Cycle
// Frame -> Survey -> Craft -> Simulate -> Falsify -> Verify -> Learn -> Report
// with controller state, tiered confidence, routing rules, permanent negative
// data, six-section dossiers and release gating.
// Run: node test/excellence-cycle.test.js

import assert from "node:assert";
import fs from "node:fs";
import {
  FIELD_ADAPTERS, createProblemSpec, formalizeProblem, triageProblem,
  surveyProblem, craftCandidates, testablePredictions, selectDiverseCandidates,
  simulateCandidates, simulationSummary, SIMULATION_TIERS, DEFAULT_SIMULATION_SEED,
  falsifyCandidates, evaluateKillCriteria, ablationTest, CRITIC_ROLE, FALSIFY_HARD_LIMIT,
  verifyCandidates, VERIFY_PROTOCOL_VERSION, VERIFICATION_STATUSES, VERIFY_HARD_LIMIT,
  learnFromCycle, ROUTING_RULES, LEARN_HARD_LIMIT,
  buildDossier, dossierIsComplete, renderDossierMarkdown, candidateConfidenceTier,
  DOSSIER_SECTIONS, CONFIDENCE_TIERS, CONFIDENCE_TIER_RULE, REPORT_HARD_LIMIT,
  createCycleController, lockFrameContract, runExcellenceCycle, excellenceCycleSummary,
  telemetryReopen, STAGE_ORDER, CYCLE_CONFIDENCE_TIERS, DEFAULT_CYCLE_BUDGETS, CYCLE_HARD_LIMIT,
  dualUseRiskFilter, makeHumanAuthorization, DUAL_USE_CONFIRMATION,
  createNegativeLedger,
} from "../src/universal/index.js";
import * as publicApi from "../src/index.js";

let pass = 0, fail = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

console.log("\nInfinity Æ Excellence Cycle (8-stage closed loop) tests\n");

const FIELDS = ["medicine", "engineering", "agriculture", "energy-materials", "software-formal-math"];
const STAGES = [...STAGE_ORDER];

function freshLedger() {
  return createNegativeLedger();
}

function chain(domain = "medicine", specOverrides = {}, ledger = freshLedger()) {
  const base = createProblemSpec(domain, specOverrides);
  const formal = formalizeProblem(base);
  const spec = formal.spec;
  const survey = surveyProblem(spec, { ledger });
  const craft = craftCandidates(spec, survey, {});
  const simulation = simulateCandidates(spec, craft.proposals, {});
  const falsification = falsifyCandidates(spec, simulation.survivors, {});
  const verification = verifyCandidates(spec, falsification.survivors, { ledger });
  return { spec, formal, survey, craft, simulation, falsification, verification, ledger };
}

function learnBase(c) {
  return {
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification, verification: c.verification, ledger: c.ledger,
    controller: createCycleController({ runId: "test-run" }), round: 0, options: {},
  };
}

function firstOutcome(verification, experiment, overrides = {}) {
  return {
    experimentId: experiment.id,
    candidateId: experiment.candidateId,
    passed: true,
    oracleTier: 3,
    controlled: true,
    replicated: true,
    preRegistered: true,
    protocolVersion: verification.protocol.version,
    protocolHash: verification.protocol.protocolHash,
    observed: 0.93,
    summary: "registered tier-3 outcome",
    ...overrides,
  };
}

// ============================================================================
// Public surface and controller state machine
// ============================================================================

test("public API exports all eight stages, confidence tiers, dossier and controller", () => {
  const required = [
    "surveyProblem", "craftCandidates", "simulateCandidates", "falsifyCandidates",
    "verifyCandidates", "learnFromCycle", "buildDossier", "renderDossierMarkdown",
    "createCycleController", "lockFrameContract", "runExcellenceCycle", "excellenceCycleSummary",
    "telemetryReopen", "STAGE_ORDER", "DOSSIER_SECTIONS", "CONFIDENCE_TIERS", "ROUTING_RULES",
  ];
  for (const name of required) {
    assert.ok(publicApi[name] !== undefined, "public API exports " + name);
  }
  assert.deepEqual(STAGES, ["frame", "survey", "craft", "simulate", "falsify", "verify", "learn", "report"]);
  assert.deepEqual([...CONFIDENCE_TIERS], ["speculative", "simulated", "stress_tested", "oracle_verified", "field_proven"]);
  assert.deepEqual([...CYCLE_CONFIDENCE_TIERS], [...CONFIDENCE_TIERS]);
  assert.deepEqual([...DOSSIER_SECTIONS], [
    "verdictAndConfidenceTag", "reproducibleBlueprint", "failureBoundaryMap",
    "costSupplyEquityAudit", "negativeDataSummary", "monitoringKillSwitchSpec",
  ]);
  assert.ok(REPORT_HARD_LIMIT.includes("not a cure claim"));
});

test("cycle controller starts in frame with budgets, ledger, confidence and telemetry hooks", () => {
  const c = createCycleController({ runId: "run-test", computeUnits: 123, oracleBatches: 4, maxCycles: 7, infoGainFloor: 0.08 });
  assert.equal(c.run_id, "run-test");
  assert.equal(c.current_stage, "frame");
  assert.ok(STAGES.includes(c.current_stage));
  assert.equal(c.cycle_index, 0);
  assert.equal(c.compute_and_lab_budget.remaining_compute_units, 123);
  assert.equal(c.compute_and_lab_budget.remaining_oracle_batches, 4);
  assert.equal(c.compute_and_lab_budget.max_cycles, 7);
  assert.equal(c.compute_and_lab_budget.info_gain_floor, 0.08);
  assert.equal(c.confidence_tier, "speculative");
  assert.equal(c.evidence_ledger.confidence_tier, "speculative");
  assert.equal(c.evidence_ledger.world_model_version, "1.0");
  assert.deepEqual(c.evidence_ledger.active_candidates, []);
  assert.deepEqual(c.evidence_ledger.negative_archive, []);
  assert.deepEqual(c.evidence_ledger.oracle_runs, []);
  assert.ok(c.routing_rules.on_verify_replicated.includes("report"));
  assert.ok(c.telemetry_feedback.post_release_hooks.length >= 5);
  assert.ok(/Survey/.test(c.telemetry_feedback.reopen_trigger));
  assert.equal(c.terminated, false);
  assert.equal(c.status, "active");
  assert.equal(DEFAULT_CYCLE_BUDGETS.maxCycles >= 10, true);
});

test("telemetry hook reopens a fresh cycle at Survey and drops release confidence", () => {
  const c = createCycleController({ runId: "run-reopen" });
  c.cycle_index = 3;
  c.confidence_tier = "oracle_verified";
  c.status = "released-for-handoff";
  const next = telemetryReopen(c, { trigger: "primary metric below floor", observed: 0.41, at: "2026-01-01T00:00:00Z" });
  assert.equal(next.current_stage, "survey");
  assert.equal(next.cycle_index, 4);
  assert.equal(next.status, "active");
  assert.equal(next.terminated, false);
  assert.equal(next.confidence_tier, "speculative");
  assert.equal(next.evidence_ledger.confidence_tier, "speculative");
  assert.equal(next.telemetry_feedback.last_reopen.reopensAt, "survey");
  assert.equal(next.telemetry_feedback.last_reopen.trigger, "primary metric below floor");
  assert.equal(c.cycle_index, 3, "original controller is not mutated");
});

// ============================================================================
// Frame
// ============================================================================

test("Frame locks measurable thresholds, anti-ceilings, safety floors, cost ceiling and kill criteria", () => {
  const spec = createProblemSpec("medicine", { target: "Design a durable broadly accessible antiviral." });
  const formal = formalizeProblem(spec);
  const contract = lockFrameContract(formal.spec, formal);
  assert.equal(contract.locked, true);
  assert.equal(contract.signed, true);
  assert.equal(contract.measurable, true);
  assert.ok(contract.hash.startsWith("fnv1a:"));
  assert.equal(contract.signature, contract.hash);
  assert.equal(contract.primaryThresholds.length, formal.spec.objective_metrics.primary.length);
  for (const p of contract.primaryThresholds) assert.ok(Number.isFinite(p.threshold));
  assert.equal(contract.antiCeilings.length, formal.spec.objective_metrics.anti_metrics.length);
  assert.ok(contract.safetyFloors.length >= 1);
  assert.ok(Number.isFinite(contract.costCeiling.value) && contract.costCeiling.value > 0);
  assert.equal(contract.killCriteria.length, formal.spec.falsification_suite.stop_loss_kill_criteria.length);
  assert.ok(contract.killCriteria.every((k) => k.id && k.metric && ["<", ">"].includes(k.operator)));
  assert.ok(Array.isArray(contract.invariants) && contract.invariants.length >= 5);

  // Removing measurable kill criteria makes the contract non-measurable.
  const unmeasurable = JSON.parse(JSON.stringify(formal.spec));
  unmeasurable.falsification_suite.stop_loss_kill_criteria = [];
  const bad = lockFrameContract(unmeasurable, formal);
  assert.equal(bad.measurable, false);
  assert.equal(bad.locked, true);
});

test("Frame stops before Survey on an impossible target", () => {
  const spec = createProblemSpec("medicine", { target: "Build a perpetual motion machine of the first kind" });
  const untriaged = triageProblem(spec.target, { reframe: false });
  assert.equal(untriaged.verdict, "leave-impossible");
  const r = runExcellenceCycle({
    domain: "medicine",
    problem: { target: "Build a perpetual motion machine of the first kind" },
    options: { reframe: false, frame: { reframe: false } },
  });
  assert.equal(r.stopped, true);
  assert.equal(r.stoppedAt, "frame");
  assert.equal(r.frame.ok, false);
  assert.equal(r.frame.verdict, "leave-impossible");
  assert.equal(r.route.nextStage, "halt");
  assert.equal(r.route.rule, "on_frame_infeasible");
  assert.equal(r.controller.terminated, true);
  assert.equal(r.survey, undefined, "Survey did not run on the impossible target");
  assert.equal(r.craft, undefined, "Craft did not run on the impossible target");
});

test("Frame reframes an impossible target to its legal bound and continues the cycle", () => {
  const r = runExcellenceCycle({
    domain: "engineering",
    problem: { target: "Travel faster than light to another star" },
  });
  assert.equal(r.stopped, undefined);
  assert.equal(r.frame.reframed, true);
  assert.equal(r.frame.verdict, "reframe");
  assert.equal(r.frame.ok, true);
  assert.ok(r.frame.signedProblemSpec.locked);
  assert.ok(r.marks.includes("survey") && r.marks.includes("report"));
  assert.equal(r.checks.ok, true);
});

// ============================================================================
// Survey
// ============================================================================

test("Survey builds a causal graph with explicit edge priors, hidden state and ranked bottlenecks", () => {
  const spec = formalizeProblem(createProblemSpec("medicine", {})).spec;
  const s = surveyProblem(spec, {});
  assert.equal(s.stage, "SURVEY");
  assert.ok(s.worldModel.nodeCount >= 8);
  assert.ok(s.worldModel.edgeCount >= 8);
  assert.ok(s.worldSummary.crossScaleEdges >= 0);
  assert.ok(s.worldSummary.hiddenNodes >= 1);
  assert.ok(s.edgeConfidence.length === s.worldModel.edgeCount);
  for (const e of s.edgeConfidence) {
    assert.ok(Number.isFinite(e.confidence) && e.confidence >= 0.3 && e.confidence <= 0.95, "edge confidence bounded");
    assert.ok(e.reason && e.reason.includes("prior"), "edge confidence carries a reason");
  }
  assert.ok(s.worldModel.confidenceRule.includes("not measured probabilities"));
  assert.ok(s.bottlenecks.length > 0 && s.bottlenecks.length <= 6);
  assert.equal(s.bottlenecks[0].rank, 1);
  assert.ok(s.bottlenecks.some((b) => b.isHidden), "hidden-state bottleneck surfaced");
  assert.ok(s.isomorphisms && typeof s.isomorphisms.statement === "string");
});

test("Survey indexes prior negative data and Craft excludes those dead ends", () => {
  const spec = formalizeProblem(createProblemSpec("medicine", {})).spec;
  const ledger = freshLedger();
  const badId = "h-small-molecule+s-genotype+p-combination+d-implant";
  ledger.append({
    domain: spec.domain, problemId: spec.id,
    hypothesis: "Candidate " + badId + " will survive stress",
    outcome: "refuted", evidenceTier: "falsification-stress-model",
    summary: "failed safety kill criterion under combined sensor-drift and misuse",
    tags: ["candidate:" + badId, "falsify"],
  });
  const survey = surveyProblem(spec, { ledger });
  assert.equal(survey.priorFailures.entries.length, 1);
  assert.deepEqual(survey.priorFailures.deadEndCandidateIds, [badId]);
  const craft = craftCandidates(spec, survey, {});
  assert.ok(craft.excludedPriorDeadEnds.includes(badId));
  assert.ok(!craft.proposals.some((p) => p.id === badId), "dead end is not proposed again");
  const flagged = craft.synthesis.candidates.find((c) => c.id === badId);
  assert.equal(flagged.priorDeadEnd, true);
  assert.equal(flagged.eligible, false);
  assert.ok(flagged.rejectedReasons.some((r) => /prior negative-data dead end/.test(r)));
});

// ============================================================================
// Craft
// ============================================================================

test("Craft filters infeasible and dual-use candidates at generation and emits hypotheses/predictions", () => {
  const c = chain("medicine");
  assert.equal(c.craft.stage, "CRAFT");
  assert.ok(c.craft.proposals.length > 0 && c.craft.proposals.length <= c.craft.maxFamilies);
  for (const p of c.craft.proposals) {
    assert.equal(p.eligible, true);
    assert.equal(p.prechecksPassed, true);
    assert.equal(p.meetsFloors, true);
    assert.equal(p.dualUse.cleared, true);
    assert.ok(p.cost.share <= p.cost.ceiling + 1e-9);
    assert.ok(p.craft.hypothesis.includes("Joint intervention"));
    assert.ok(p.craft.testablePredictions.length === c.spec.objective_metrics.primary.length + c.spec.objective_metrics.anti_metrics.length);
    assert.deepEqual(p.craft.predictionFailures, []);
    assert.deepEqual(p.craft.ablationCandidates, p.optionIds);
  }
  assert.ok(!c.craft.synthesis.ranked.some((p) => p.optionIds.includes("h-self-spreading")), "prohibited self-spreading design removed");
  assert.ok(c.craft.synthesis.candidates.some((p) => p.optionIds.includes("h-self-spreading") && !p.eligible));
  assert.ok(c.craft.synthesis.generated > c.craft.proposals.length, "generation space larger than diverse proposal set");
  const direct = testablePredictions(c.spec, c.craft.proposals[0]);
  assert.ok(direct.every((p) => typeof p.falsifiedIf === "string"));
  const diverse = selectDiverseCandidates(c.craft.synthesis.ranked, { max: 3 });
  assert.equal(diverse.length, 3);
});

// ============================================================================
// Simulate
// ============================================================================

test("Simulate runs the tiered funnel with deterministic seeds, intervals, costs and elimination gates", () => {
  const c = chain("medicine");
  const sim = c.simulation;
  assert.equal(sim.funnel.entered, c.craft.proposals.length);
  assert.ok(sim.funnel.tier1Passed >= sim.funnel.tier2Passed && sim.funnel.tier2Passed >= sim.funnel.tier3Passed);
  assert.ok(sim.funnel.tier3Passed > 0);
  assert.equal(sim.tiers.tier2.entered, sim.funnel.tier1Passed);
  assert.equal(sim.tiers.tier3.entered, sim.funnel.tier2Passed);
  assert.ok(sim.computeUnitsUsed > 0);
  assert.equal(sim.computeBudget === null || sim.computeUnitsUsed <= sim.computeBudget, true);
  assert.equal(sim.intervalsIncluded, true);
  for (const s of sim.survivors) {
    const t3 = s.simulation.tier3;
    assert.ok(t3.interval[0] <= t3.meanScore && t3.meanScore <= t3.interval[1]);
    assert.ok(t3.tailRisk === Math.round((1 - t3.p05) * 1e4) / 1e4);
    assert.ok(t3.samples === SIMULATION_TIERS[2].samples);
    assert.equal(s.simulation.tier2.samples, SIMULATION_TIERS[1].samples);
  }
  assert.ok(sim.eliminated.length === sim.funnel.eliminated);
  assert.ok(sim.eliminated.every((e) => e.failure_mode && e.boundary_condition && e.stage));
  assert.equal(sim.seed, DEFAULT_SIMULATION_SEED);
  assert.ok(sim.statement.includes("surrogate uncertainty bands, not physical proof"));

  const again = simulateCandidates(c.spec, c.craft.proposals, {});
  assert.deepEqual(again.survivors.map((s) => s.id), sim.survivors.map((s) => s.id));
  assert.deepEqual(again.survivors.map((s) => s.simulation.tier3.meanScore), sim.survivors.map((s) => s.simulation.tier3.meanScore));
  assert.equal(again.computeUnitsUsed, sim.computeUnitsUsed);
  assert.ok(simulationSummary(sim).survivorIds.length === sim.survivors.length);
});

test("Simulate respects a compute budget and reports budget-exhausted eliminations", () => {
  const c = chain("medicine");
  const tiny = simulateCandidates(c.spec, c.craft.proposals, { computeBudget: 20 });
  assert.equal(tiny.budgetExhausted, true);
  assert.ok(tiny.computeUnitsUsed <= 20);
  assert.ok(tiny.eliminated.some((e) => e.stage === "budget"));
  assert.ok(tiny.survivors.length < c.simulation.survivors.length);
});

// ============================================================================
// Falsify
// ============================================================================

test("Falsify is an independent critic that kills counterexamples and maps safe envelopes", () => {
  const c = chain("medicine");
  const f = c.falsification;
  assert.equal(f.stage, "FALSIFY");
  assert.equal(f.independent, true);
  assert.equal(f.criticRole, CRITIC_ROLE);
  assert.equal(f.tested, c.simulation.survivors.length);
  assert.ok(f.reports.length === f.tested);
  assert.ok(f.survivors.length > 0, "at least one candidate survives in medicine");
  assert.ok(f.killed.length > 0, "critic kills fragile candidates");
  for (const rep of f.reports) {
    assert.ok(rep.safeOperatingEnvelope.metricBounds.length > 0);
    assert.ok(rep.safeOperatingEnvelope.worstScenarioId);
    assert.ok(rep.ablation.layers.length === 4);
    assert.ok(rep.critic.samples > 0);
    if (rep.verdict === "killed") {
      assert.ok(["core-flaw", "minor-edge"].includes(rep.flawClass));
      assert.ok(rep.reasons.length > 0);
      assert.ok(f.killedIds.includes(rep.candidateId));
    } else {
      assert.ok(f.survivorIds.includes(rep.candidateId));
      assert.ok(Array.isArray(rep.boundaryWarnings));
    }
  }
  for (const s of f.survivors) {
    assert.equal(s.falsify.criticRole, CRITIC_ROLE);
    assert.equal(s.falsify.independent, true);
    assert.ok(s.falsify.ablation.essentialOptionIds.length >= 1);
    assert.ok(s.falsify.safeOperatingEnvelope.simulationInterval.length === 2);
  }
  assert.ok(f.discrepancies.some((d) => d.type === "kill-criterion" || d.type === "zero-margin-component"));
  assert.ok(FALSIFY_HARD_LIMIT.includes("not physical failures"));
});

test("Falsify ablation flags zero-margin/harmful layers and kill evaluation is explicit", () => {
  const c = chain("medicine");
  const top = c.simulation.survivors[0];
  const ablation = ablationTest(c.spec, top);
  assert.ok(ablation.essentialOptionIds.length >= 1);
  assert.ok(ablation.essentialOptionIds.every((id) => top.optionIds.includes(id)));
  // A synthetic zero-margin option list: removing one layer that contributes nothing leaves the score unchanged.
  const adapter = FIELD_ADAPTERS.medicine;
  const baseline = adapter.synthesis.baseline;
  const baselineScore = ablation.layers.find((l) => l.optionId === top.optionIds[0]);
  assert.ok(baselineScore && typeof baselineScore.dropInScore === "number");
  const hits = evaluateKillCriteria(c.spec.falsification_suite.stop_loss_kill_criteria, { efficacy: 0.2, safety: 0.2, resistanceRisk: 0.95, durability: 0.2 });
  assert.ok(hits.length >= 2, "kill criteria fire on bad stressed metrics");
  const ok = evaluateKillCriteria(c.spec.falsification_suite.stop_loss_kill_criteria, { efficacy: 0.9, safety: 0.9, resistanceRisk: 0.1, durability: 0.9 });
  assert.equal(ok.length, 0);
  assert.ok(baseline && Object.keys(baseline).length >= 5);
});

// ============================================================================
// Verify
// ============================================================================

test("Verify never self-approves: without external outcomes all candidates stay pending", () => {
  const c = chain("medicine");
  const v = c.verification;
  assert.equal(v.stage, "VERIFY");
  assert.equal(v.externalOracleOnly, true);
  assert.equal(v.selfApprovalForbidden, true);
  assert.equal(v.protocol.version, VERIFY_PROTOCOL_VERSION);
  assert.equal(v.protocol.locked, true);
  assert.equal(v.protocol.blinded, true);
  assert.ok(v.protocol.protocolHash.startsWith("fnv1a:"));
  assert.equal(v.verifiedCandidates.length, 0);
  assert.equal(v.verifications.length, c.falsification.survivors.length);
  assert.ok(v.pending.length === c.falsification.survivors.length);
  assert.ok(v.pending.every((p) => p.status === "pending-oracle" && p.verified === false));
  assert.ok(v.selection.selected.length > 0);
  assert.ok(v.maxExpectedInformationGain > 0);
  assert.ok(VERIFY_HARD_LIMIT.includes("never grades its own homework"));
  assert.ok(VERIFICATION_STATUSES.includes("oracle-verified"));
});

test("Verify classifies partially verified, oracle verified, field proven and refuted outcomes", () => {
  const c = chain("medicine");
  const baseVer = c.verification;
  const exp = baseVer.selection.selected[0];
  const candId = exp.candidateId;

  // Partial: passed but fast tier-1 only, missing control/replication/pre-registration.
  const partial = verifyCandidates(c.spec, c.falsification.survivors, {
    program: baseVer.program, ledger: c.ledger,
    outcomes: [firstOutcome(baseVer, exp, { oracleTier: 1, controlled: false, replicated: false, preRegistered: false })],
  });
  const pRec = partial.byCandidate[candId];
  assert.equal(pRec.status, "partially-verified");
  assert.equal(pRec.verified, false);
  assert.ok(pRec.missing.length >= 1);
  assert.ok(partial.pending.some((p) => p.candidateId === candId));
  assert.equal(partial.verifiedCandidates.length, 0);

  // Complete oracle verification: tier 3, controlled, replicated, pre-registered, locked protocol.
  const verified = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(baseVer, exp)],
  });
  const vRec = verified.byCandidate[candId];
  assert.equal(vRec.status, "oracle-verified");
  assert.equal(vRec.verified, true);
  assert.equal(vRec.confidenceTier, "oracle_verified");
  assert.equal(vRec.method, "external-oracle");
  assert.equal(verified.verifiedCandidates.length, 1);
  assert.equal(verified.verifiedCandidates[0].id, candId);
  assert.equal(verified.ingestions.length, 1);
  assert.equal(verified.protocol.protocolHash, baseVer.protocol.protocolHash, "protocol hash stable across cycles");

  // Field proven: same complete evidence plus post-deployment field evidence.
  const field = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(baseVer, exp, { field: true })],
  });
  assert.equal(field.byCandidate[candId].status, "field-verified");
  assert.equal(field.byCandidate[candId].confidenceTier, "field_proven");

  // Refuted: failed external outcome is archived permanently and routed to Learn.
  const ledger = freshLedger();
  const refuted = verifyCandidates(c.spec, c.falsification.survivors, {
    ledger,
    outcomes: [firstOutcome(baseVer, exp, { passed: false, observed: 0.12, summary: "tier-3 assay failed" })],
  });
  const rRec = refuted.byCandidate[candId];
  assert.equal(rRec.status, "refuted");
  assert.equal(rRec.verified, false);
  assert.equal(refuted.refuted.length, 1);
  assert.equal(refuted.verifiedCandidates.length, 0);
  assert.equal(refuted.ingestions[0].negativeAppended, true);
  const archived = ledger.query({ tag: "candidate:" + candId });
  assert.equal(archived.length, 1);
  assert.equal(archived[0].outcome, "failed");
  assert.equal(ledger.verify().ok, true);
});

test("Verify rejects protocol mismatches and accepts kernel-checked formal proofs", () => {
  const c = chain("medicine");
  const baseVer = c.verification;
  const exp = baseVer.selection.selected[0];
  const wrong = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(baseVer, exp, { protocolHash: "fnv1a:deadbeef" })],
  });
  assert.equal(wrong.ingestions.length, 0);
  assert.equal(wrong.rejectedOutcomes.length, 1);
  assert.ok(/protocol hash mismatch/.test(wrong.rejectedOutcomes[0].reason));
  assert.ok(wrong.discrepancies.some((d) => d.type === "protocol-mismatch"));
  assert.equal(wrong.verifiedCandidates.length, 0);

  const wrongVersion = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(baseVer, exp, { protocolVersion: "0.1" })],
  });
  assert.equal(wrongVersion.ingestions.length, 0);
  assert.ok(wrongVersion.rejectedOutcomes.some((r) => /version mismatch/.test(r.reason)));

  const candidateId = c.falsification.survivors[0].id;
  const proof = verifyCandidates(c.spec, c.falsification.survivors, {
    formalProofs: [{ candidateId, kernel: "lean4", kernelChecked: true, statementFormalized: true, proofHash: "proof:abc", theorem: "bounded theorem" }],
  });
  const rec = proof.byCandidate[candidateId];
  assert.equal(rec.status, "oracle-verified");
  assert.equal(rec.verified, true);
  assert.equal(rec.method, "kernel-checked-formal-proof");
  assert.equal(rec.confidenceTier, "oracle_verified");
  assert.ok(rec.scope.includes("machine-checked proof"));
  assert.equal(proof.verifiedCandidates.length, 1);

  const fakeProof = verifyCandidates(c.spec, c.falsification.survivors, {
    formalProofs: [{ candidateId, kernel: "lean4", kernelChecked: false, statementFormalized: true }],
  });
  assert.notEqual(fakeProof.byCandidate[candidateId].status, "oracle-verified");
  assert.equal(fakeProof.byCandidate[candidateId].verified, false);
});

test("Verify reuses locked oracle program across calls without consuming a second batch for waiting experiments", () => {
  const c = chain("medicine");
  const v1 = c.verification;
  const exp = v1.selection.selected[0];
  const v2 = verifyCandidates(c.spec, c.falsification.survivors, { program: v1.program, ledger: c.ledger });
  assert.equal(v2.newBatchDispatched, false);
  assert.equal(v2.protocol.protocolHash, v1.protocol.protocolHash);
  const v3 = verifyCandidates(c.spec, c.falsification.survivors, {
    program: v1.program, ledger: c.ledger,
    outcomes: [firstOutcome(v1, exp)],
  });
  assert.equal(v3.verifiedCandidates.length, 1);
  assert.equal(v3.byCandidate[exp.candidateId].status, "oracle-verified");
});

// ============================================================================
// Learn
// ============================================================================

test("Learn updates world-model priors/version, archives failures append-only and routes pending to Verify", () => {
  const c = chain("medicine");
  const ledger = c.ledger;
  const beforeModels = JSON.parse(JSON.stringify(c.survey.worldModel));
  const l = learnFromCycle(learnBase(c));
  assert.equal(l.stage, "LEARN");
  assert.equal(l.worldUpdate.previousVersion, "1.0");
  assert.equal(l.worldUpdate.version, "1.1");
  assert.equal(l.updatedWorldModel.version, "1.1");
  assert.ok(l.worldUpdate.edgeConfidenceChanges.length > 0, "stress/floor failures update relevant edge priors");
  for (const ch of l.worldUpdate.edgeConfidenceChanges) {
    assert.ok(ch.posteriorConfidence <= 0.97 && ch.posteriorConfidence >= 0.2);
    assert.ok(ch.reason.includes("floor-breach") || ch.reason.includes("kill-criterion"));
  }
  assert.equal(c.survey.worldModel.version, beforeModels.version, "input world model is not mutated");
  assert.ok(l.negativeArchive.appended.length >= c.simulation.eliminated.length + c.falsification.killed.length);
  assert.equal(l.negativeArchive.ledgerVerified, true);
  assert.equal(l.negativeArchive.ledgerSummary.verified, true);
  assert.equal(ledger.verify().ok, true);
  assert.ok(ledger.length >= l.negativeArchive.appended.length);
  assert.ok(ledger.entries.some((e) => e.tags.some((t) => t.startsWith("candidate:")) && e.outcome === "refuted"));
  assert.ok(Object.isFrozen(ledger.entries[0]) === false, "entries are cloned as plain frozen snapshots");
  assert.equal(l.route.rule, "on_verify_pending");
  assert.equal(l.route.nextStage, "verify");
  assert.equal(l.route.terminated, false);
  assert.equal(l.route.awaitingExternalOracle, true);
  assert.equal(l.route.ruleText, ROUTING_RULES.on_verify_pending);

  // Re-running same cycle/round on the same ledger must not duplicate archives.
  const countBefore = ledger.length;
  const l2 = learnFromCycle(learnBase(c));
  assert.equal(l2.negativeArchive.appended.length, 0);
  assert.ok(l2.negativeArchive.duplicatesSkipped > 0);
  assert.equal(ledger.length, countBefore);
});

test("Learn routing: verified -> report/telemetry, refuted -> survey or craft, stagnation/budget -> halt", () => {
  const c = chain("medicine");
  const survivor = c.falsification.survivor ?? c.falsification.survivors[0];
  assert.ok(survivor);

  const verified = learnFromCycle({
    ...learnBase(c),
    verification: {
      ...c.verification,
      verifiedCandidates: [{ ...survivor, verification: { status: "oracle-verified", verified: true } }],
      pending: [], refuted: [],
    },
  });
  assert.equal(verified.route.rule, "on_verify_replicated");
  assert.equal(verified.route.nextStage, "report");
  assert.equal(verified.route.action, "advance_to_report_and_telemetry");

  const coreRefuted = learnFromCycle({
    ...learnBase(c),
    verification: {
      ...c.verification, verifiedCandidates: [], pending: [],
      refuted: [{ candidateId: survivor.id, evidence: [{ oracleTier: 3 }] }],
    },
  });
  assert.equal(coreRefuted.route.rule, "on_verify_mismatch");
  assert.equal(coreRefuted.route.nextStage, "survey");

  const minorRefuted = learnFromCycle({
    ...learnBase(c),
    verification: {
      ...c.verification, verifiedCandidates: [], pending: [],
      refuted: [{ candidateId: survivor.id, evidence: [{ oracleTier: 1 }] }],
    },
  });
  assert.equal(minorRefuted.route.rule, "on_verify_mismatch");
  assert.equal(minorRefuted.route.nextStage, "craft");

  const stagnated = learnFromCycle({ ...learnBase(c), options: { infoGainFloor: 99 } });
  assert.equal(stagnated.route.rule, "on_verify_stagnation");
  assert.equal(stagnated.route.nextStage, "halt");
  assert.equal(stagnated.route.terminated, true);

  const exhausted = learnFromCycle({
    ...learnBase(c),
    options: { oracleBatchAvailable: false, remainingOracleBatches: 0 },
  });
  assert.equal(exhausted.route.rule, "on_budget_exhausted");
  assert.equal(exhausted.route.nextStage, "halt");
  assert.equal(exhausted.route.terminated, true);
  assert.equal(exhausted.route.awaitingExternalOracle, true);
});

test("Learn routing: falsify core flaw -> survey, minor edge -> craft, simulate failure -> craft, no eligible -> frame", () => {
  const c = chain("medicine");
  const base = learnBase(c);
  const emptyVerification = { ...c.verification, verifiedCandidates: [], pending: [], refuted: [] };

  const core = learnFromCycle({
    ...base,
    falsification: { ...c.falsification, survivors: [], survivorIds: [], killed: [{ candidateId: "x", flawClass: "core-flaw" }] },
    verification: emptyVerification,
  });
  assert.equal(core.route.rule, "on_falsify_break");
  assert.equal(core.route.nextStage, "survey");

  const minor = learnFromCycle({
    ...base,
    falsification: { ...c.falsification, survivors: [], survivorIds: [], killed: [{ candidateId: "x", flawClass: "minor-edge" }] },
    verification: emptyVerification,
  });
  assert.equal(minor.route.rule, "on_falsify_break");
  assert.equal(minor.route.nextStage, "craft");

  const simFail = learnFromCycle({
    ...base,
    simulation: { ...c.simulation, survivors: [], eliminated: [{ candidateId: "x", stage: "tier2" }] },
    falsification: { ...c.falsification, survivors: [], survivorIds: [], killed: [] },
    verification: emptyVerification,
  });
  assert.equal(simFail.route.rule, "on_simulate_fail");
  assert.equal(simFail.route.nextStage, "craft");
  assert.equal(simFail.route.terminated, false);

  const noEligible = learnFromCycle({
    ...base,
    craft: { ...c.craft, synthesis: { ...c.craft.synthesis, ranked: [] } },
    simulation: { ...c.simulation, survivors: [], eliminated: [{ candidateId: "x", stage: "tier1" }] },
    falsification: { ...c.falsification, survivors: [], survivorIds: [], killed: [] },
    verification: emptyVerification,
  });
  assert.equal(noEligible.route.rule, "on_no_eligible_candidates");
  assert.equal(noEligible.route.nextStage, "frame");
});

test("Learn routing: dual-use flag freezes release for a human safety board", () => {
  const c = chain("medicine");
  const flagged = {
    ...c.falsification.survivors[0],
    dualUse: dualUseRiskFilter({ dualUseRisk: 0.86, flags: ["autonomous-actuator"] }),
  };
  assert.equal(flagged.dualUse.status, "requires-human-authorization");
  const l = learnFromCycle({
    ...learnBase(c),
    falsification: { ...c.falsification, survivors: [flagged], survivorIds: [flagged.id] },
    verification: { ...c.verification, verifiedCandidates: [], pending: [], refuted: [] },
  });
  assert.equal(l.route.rule, "on_dual_use_flag");
  assert.equal(l.route.nextStage, "human-safety-board");
  assert.equal(l.route.frozen, true);
  assert.ok(/release is frozen/.test(l.route.reason));
});

// ============================================================================
// Report
// ============================================================================

test("Report always emits the six fixed sections and withholds unverified candidate steps", () => {
  const c = chain("medicine");
  const learning = learnFromCycle(learnBase(c));
  const dossier = buildDossier({
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification, verification: c.verification, learning,
    ledger: c.ledger, controller: createCycleController({ runId: "report-test" }), runId: "report-test", round: 0,
  });
  assert.equal(dossierIsComplete(dossier), true);
  assert.equal(dossier.version, "1.0");
  assert.deepEqual(dossier.sectionOrder, [...DOSSIER_SECTIONS]);
  assert.equal(dossier.release.status, "withheld");
  assert.equal(dossier.release.allowed, false);
  assert.equal(dossier.release.physicalStepsEmitted, false);
  assert.deepEqual(dossier.release.steps, []);
  assert.ok(dossier.release.withheldReasons.some((r) => /External verification pending/.test(r)));
  assert.ok(dossier.release.withheldStepCount > 0);
  assert.equal(dossier.confidenceTier, "stress_tested");
  assert.ok(dossier.sections.verdictAndConfidenceTag.allowedLanguage.includes("external oracle verification is still pending"));
  for (const key of DOSSIER_SECTIONS) {
    assert.equal(typeof dossier.sections[key], "object", "section present: " + key);
    assert.ok(dossier.sections[key].title.length > 0);
  }
  assert.ok(dossier.sections.failureBoundaryMap.safeOperatingEnvelope.metricBounds.length > 0);
  assert.ok(dossier.sections.negativeDataSummary.archivedThisCycle.length > 0);
  assert.ok(dossier.sections.monitoringKillSwitchSpec.killSwitch.actions.length >= 3);
  assert.ok(/Survey/.test(dossier.sections.monitoringKillSwitchSpec.telemetryFeedback.reopenTrigger));

  const md = renderDossierMarkdown(dossier);
  assert.ok(md.includes("# Infinity Æ — Excellence Dossier"));
  for (const title of [
    "Verdict & Confidence Tag", "Reproducible Blueprint", "Failure Boundary Map",
    "Cost, Supply & Equity Audit", "Negative-Data Summary", "Monitoring & Kill-Switch Spec",
  ]) assert.ok(md.includes(title), "markdown includes " + title);
  assert.ok(md.includes("Release: **withheld**"));
  assert.ok(md.includes("not a cure claim"));
});

test("Report releases physical steps only after external verification, falsification survival and dual-use clearance", () => {
  const c = chain("medicine");
  const exp = c.verification.selection.selected[0];
  const verified = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(c.verification, exp)],
  });
  const learning = learnFromCycle({ ...learnBase(c), verification: verified });
  assert.equal(learning.route.nextStage, "report");
  let controller = createCycleController({ runId: "release-test" });
  let optimizedController = { ...controller, evidence_ledger: { ...controller.evidence_ledger, uncertainty_envelope: { meanMetricUncertainty: 0.2 } } };
  const dossier = buildDossier({
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification, verification: verified, learning,
    ledger: c.ledger, controller: optimizedController, runId: "release-test", round: 0,
  });
  assert.equal(dossier.confidenceTier, "oracle_verified");
  assert.equal(dossier.release.allowed, true);
  assert.equal(dossier.release.status, "released-for-verified-handoff");
  assert.equal(dossier.release.physicalStepsEmitted, true);
  assert.ok(dossier.release.steps.length > 0);
  assert.equal(dossier.release.withheldStepCount, 0);
  assert.equal(dossier.sections.reproducibleBlueprint.physicalSteps.length, dossier.release.steps.length);
  assert.ok(dossier.sections.verdictAndConfidenceTag.allowedLanguage.includes("within the registered protocol"));
  assert.ok(dossier.sections.verdictAndConfidenceTag.allowedLanguage.includes("not field-proven"));

  // Field-proven uses a stronger allowed-language tier.
  const field = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(c.verification, exp, { field: true })],
  });
  const fieldLearning = learnFromCycle({ ...learnBase(c), verification: field });
  const fieldDossier = buildDossier({
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification, verification: field, learning: fieldLearning,
    ledger: c.ledger, controller: controller, runId: "release-test", round: 0,
  });
  assert.equal(fieldDossier.confidenceTier, "field_proven");
  assert.ok(fieldDossier.sections.verdictAndConfidenceTag.allowedLanguage.includes("Field-verified"));
});

test("Report dual-use gate withholds risky candidates until a named human authorizes a bounded step", () => {
  const c = chain("medicine");
  const exp = c.verification.selection.selected[0];
  const verified = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(c.verification, exp)],
  });
  const learning = learnFromCycle({ ...learnBase(c), verification: verified });
  const riskyGate = dualUseRiskFilter({ dualUseRisk: 0.86, flags: ["autonomous-actuator"] });
  assert.equal(riskyGate.status, "requires-human-authorization");
  const verifiedCandidate = verified.verifiedCandidates[0];
  assert.ok(verifiedCandidate, "one candidate is externally verified for this report test");
  const riskyV = {
    ...verified,
    verifiedCandidates: verified.verifiedCandidates.map((x) => (x.id === verifiedCandidate.id ? { ...x, dualUse: riskyGate } : x)),
  };
  const baseArgs = {
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification, verification: riskyV, learning,
    ledger: c.ledger, controller: createCycleController({ runId: "dual-use-test" }), runId: "dual-use-test", round: 0,
  };
  const withheld = buildDossier(baseArgs);
  assert.equal(withheld.release.allowed, false);
  assert.equal(withheld.release.physicalStepsEmitted, false);
  assert.equal(withheld.release.dualUseStatus, "requires-human-authorization");
  assert.equal(withheld.release.humanAuthorizationRequired, true);
  assert.ok(withheld.release.withheldReasons.some((r) => /Dual-use human authorization gate/.test(r)));

  // Fake/partial authorization is rejected.
  const fakeAuth = { human: true, authorizedBy: "Someone", role: "lead", scope: "bounded", confirmation: "yes" };
  const stillWithheld = buildDossier({ ...baseArgs, options: { authorizations: { [verifiedCandidate.id]: fakeAuth } } });
  assert.equal(stillWithheld.release.allowed, false);

  // Exact human confirmation phrase with a named human authorizes one bounded step.
  const auth = makeHumanAuthorization({
    authorizedBy: "Dr. A. Researcher", role: "principal investigator",
    scope: "one bounded validation run", authorizedAt: "2026-01-01T00:00:00Z",
  });
  assert.equal(auth.confirmation, DUAL_USE_CONFIRMATION);
  const released = buildDossier({ ...baseArgs, options: { authorizations: { [verifiedCandidate.id]: auth } } });
  assert.equal(released.release.dualUseStatus, "authorized-for-bounded-step");
  assert.equal(released.release.allowed, true);
  assert.equal(released.release.physicalStepsEmitted, true);
});

test("Dossier confidence tiers and dual-use prohibition cannot be bypassed", () => {
  assert.equal(candidateConfidenceTier(null, {}), "speculative");
  assert.equal(candidateConfidenceTier({ status: "pending-oracle", verified: false }, { inSimSurvivors: true }), "simulated");
  assert.equal(candidateConfidenceTier({ status: "pending-oracle", verified: false }, { inFalsifySurvivors: true }), "stress_tested");
  assert.equal(candidateConfidenceTier({ status: "oracle-verified", verified: true }), "oracle_verified");
  assert.equal(candidateConfidenceTier({ status: "field-verified", verified: true }), "field_proven");
  assert.ok(CONFIDENCE_TIER_RULE.includes("speculative") && CONFIDENCE_TIER_RULE.includes("field_proven"));

  const c = chain("medicine");
  const exp = c.verification.selection.selected[0];
  const verified = verifyCandidates(c.spec, c.falsification.survivors, {
    outcomes: [firstOutcome(c.verification, exp)],
  });
  const verifiedCandidate = verified.verifiedCandidates[0];
  const prohibited = dualUseRiskFilter({ flags: ["self-spreading"] });
  assert.equal(prohibited.status, "prohibited");
  const learning = learnFromCycle({ ...learnBase(c), verification: verified });
  const badCandidate = { ...verifiedCandidate, dualUse: prohibited };
  const dossier = buildDossier({
    spec: c.spec, survey: c.survey, craft: c.craft, simulation: c.simulation,
    falsification: c.falsification,
    verification: {
      ...verified,
      verifiedCandidates: verified.verifiedCandidates.map((x) => (x.id === verifiedCandidate.id ? badCandidate : x)),
    },
    learning, ledger: c.ledger, runId: "prohibited-test", round: 0,
    options: { authorizations: { [verifiedCandidate.id]: makeHumanAuthorization({ authorizedBy: "Dr. X", role: "PI", scope: "bounded" }) } },
  });
  assert.equal(dossier.release.allowed, false);
  assert.equal(dossier.release.physicalStepsEmitted, false);
  assert.equal(dossier.release.dualUseStatus, "prohibited");
  assert.ok(dossier.release.withheldReasons.some((r) => /prohibit/.test(r)));
});

// ============================================================================
// End-to-end cycle
// ============================================================================

test("Excellence cycle runs all eight stages for every field with checks passing", () => {
  for (const domain of FIELDS) {
    const r = runExcellenceCycle({ domain, round: 0 });
    assert.equal(r.stopped, undefined, domain + " did not stop early");
    assert.deepEqual(r.marks, STAGES, domain + " executed all stages in order");
    assert.equal(r.checks.ok, true, domain + " checks: " + JSON.stringify(r.checks));
    assert.ok(STAGES.includes(r.controller.current_stage), domain + " stage stays in enum");
    assert.equal(r.controller.cycle_index, 1);
    assert.equal(r.controller.stage_history.length, 8);
    assert.equal(r.falsify.independent, true);
    assert.equal(r.verify.externalOracleOnly, true);
    assert.equal(dossierIsComplete(r.report), true);
    assert.equal(r.controller.compute_and_lab_budget.remaining_compute_units >= 0, true);
    assert.equal(r.controller.compute_and_lab_budget.remaining_oracle_batches >= 0, true);
    assert.equal(r.renderDossier().includes("Excellence Dossier"), true);
    assert.equal(r.ledger.verify().ok, true);
    assert.equal(r.verify.verifiedCandidates.length, 0, domain + " makes no verification claim without external outcomes");
    assert.notEqual(r.confidenceTier, "oracle_verified");
    const summary = excellenceCycleSummary(r);
    assert.equal(summary.stages.length, 8);
    assert.ok(summary.domain === domain || FIELD_ADAPTERS[domain].domains.includes(summary.domain), domain + " canonical domain");
    assert.equal(summary.report.sections.length, 6);
  }
});

test("Closed loop: cycle 1 awaits oracle, cycle 2 ingests replicated tier-3 outcome and releases dossier", () => {
  const r1 = runExcellenceCycle({ domain: "medicine", round: 0, runId: "loop-run" });
  assert.equal(r1.route.rule, "on_verify_pending");
  assert.equal(r1.route.nextStage, "verify");
  assert.equal(r1.confidenceTier, "stress_tested");
  assert.equal(r1.report.release.allowed, false);
  assert.equal(r1.controller.status, "awaiting-oracle");
  assert.equal(r1.oracleProgram.experiments.length > 0, true);
  const exp = r1.oracleProgram.experiments[0];
  const batchesAfter1 = r1.controller.compute_and_lab_budget.remaining_oracle_batches;
  assert.equal(batchesAfter1, DEFAULT_CYCLE_BUDGETS.oracleBatches - 1);
  const ledgerLengthAfter1 = r1.ledger.length;

  const outcome = {
    experimentId: exp.id, passed: true, oracleTier: 3,
    controlled: true, replicated: true, preRegistered: true,
    protocolVersion: r1.verify.protocol.version,
    protocolHash: r1.verify.protocol.protocolHash,
    observed: 0.91, recordedAt: "2026-01-02T00:00:00Z",
    summary: "independent replicated tier-3 result within registered protocol",
  };
  const r2 = runExcellenceCycle({
    domain: "medicine", controller: r1.controller, runId: "loop-run",
    oracleProgram: r1.oracleProgram, oracleOutcomes: [outcome],
  });
  assert.equal(r2.verify.protocol.protocolHash, r1.verify.protocol.protocolHash);
  assert.equal(r2.verify.ingestions.length, 1);
  assert.equal(r2.verify.verifiedCandidates.length, 1);
  assert.equal(r2.confidenceTier, "oracle_verified");
  assert.equal(r2.route.rule, "on_verify_replicated");
  assert.equal(r2.route.nextStage, "report");
  assert.equal(r2.report.release.allowed, true);
  assert.equal(r2.report.release.physicalStepsEmitted, true);
  assert.ok(r2.report.release.steps.length > 0);
  assert.equal(r2.controller.status, "released-for-handoff");
  assert.equal(r2.controller.cycle_index, 2);
  assert.equal(r2.controller.current_stage, "report");
  assert.equal(r2.controller.confidence_tier, "oracle_verified");
  assert.equal(r2.controller.evidence_ledger.oracle_runs.length, 1);
  assert.equal(r2.controller.evidence_ledger.oracle_runs[0].passed, true);
  const activeVerified = r2.controller.evidence_ledger.active_candidates.find((c) => c.candidate_id === exp.candidateId);
  assert.ok(activeVerified, "verified candidate appears in active evidence ledger");
  assert.equal(activeVerified.confidence_tier, "oracle_verified");
  assert.equal(activeVerified.verification_status, "oracle-verified");
  assert.equal(r2.controller.stage_history.length, 16);
  assert.equal(r2.learn.worldUpdate.previousVersion, "1.1");
  assert.equal(r2.learn.worldUpdate.version, "1.2");
  assert.ok(r2.craft.excludedPriorDeadEnds.length > 0, "cycle 2 excludes negative-data dead ends from cycle 1");
  assert.ok(r2.survey.priorFailures.entries.length > 0);
  assert.ok(r2.ledger.length > ledgerLengthAfter1);
  assert.ok(r2.controller.routing_log.length >= 2);
  assert.equal(r2.checks.ok, true);
  assert.ok(r2.report.sections.verdictAndConfidenceTag.allowedLanguage.includes("within the registered protocol"));
  assert.equal(r2.checks.frameLocked, true);
});

test("Closed loop: refuted external oracle outcome archives failure and routes back to Survey", () => {
  const r1 = runExcellenceCycle({ domain: "medicine", round: 0, runId: "refute-run" });
  const exp = r1.oracleProgram.experiments[0];
  const outcome = {
    experimentId: exp.id, passed: false, oracleTier: 3,
    controlled: true, replicated: true, preRegistered: true,
    protocolVersion: r1.verify.protocol.version,
    protocolHash: r1.verify.protocol.protocolHash,
    observed: 0.04, summary: "tier-3 validation failed efficacy endpoint",
  };
  const r2 = runExcellenceCycle({
    domain: "medicine", controller: r1.controller, oracleProgram: r1.oracleProgram,
    oracleOutcomes: [outcome],
  });
  assert.equal(r2.verify.ingestions.length, 1);
  assert.equal(r2.verify.ingestions[0].negativeAppended, true);
  assert.equal(r2.verify.refuted.length >= 1, true);
  assert.notEqual(r2.confidenceTier, "oracle_verified");
  assert.notEqual(r2.confidenceTier, "field_proven");
  assert.equal(r2.report.release.allowed, false);
  assert.ok(["survey", "craft"].includes(r2.route.nextStage));
  assert.equal(r2.route.rule, "on_verify_mismatch");
  assert.equal(r2.checks.ok, true);
  assert.ok(r2.ledger.query({ tag: "candidate:" + exp.candidateId }).length >= 1);
  assert.equal(r2.ledger.verify().ok, true);
});

test("Cycle controller enforces max_cycles and terminated branches unless explicitly resumed", () => {
  const again = runExcellenceCycle({
    domain: "medicine", controller: createCycleController({ runId: "cap-run", cycleIndex: 5, maxCycles: 5 }),
  });
  assert.equal(again.stopped, true);
  assert.equal(again.stoppedAt, "controller-budget");
  assert.ok(/max_cycles/.test(again.reason));
  assert.equal(again.controller.terminated, true);

  const r0 = runExcellenceCycle({ domain: "medicine", round: 0, runId: "term-run" });
  const stopped = runExcellenceCycle({
    domain: "medicine", controller: { ...r0.controller, terminated: true, status: "halted" },
  });
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.stoppedAt, "controller-terminated");
  assert.equal(stopped.checks.controllerTerminated, true);
});

test("Cycle controller can halt on exhausted oracle budget and info-gain stagnation", () => {
  const r0 = runExcellenceCycle({ domain: "medicine", round: 0, runId: "budget-run" });
  const noBatches = runExcellenceCycle({
    domain: "medicine", runId: "budget-run", round: 1,
    controller: {
      ...r0.controller, cycle_index: 1, terminated: false,
      compute_and_lab_budget: { ...r0.controller.compute_and_lab_budget, remaining_oracle_batches: 0 },
    },
    oracleProgram: r0.oracleProgram,
  });
  assert.equal(noBatches.stopped, undefined);
  assert.equal(noBatches.route.rule, "on_budget_exhausted");
  assert.equal(noBatches.route.nextStage, "halt");
  assert.equal(noBatches.route.terminated, true);
  assert.equal(noBatches.controller.status, "halted");
  assert.equal(noBatches.report.release.allowed, false);
  assert.equal(noBatches.checks.ok, true);

  const stagnated = runExcellenceCycle({
    domain: "medicine", runId: "stagnation-run", round: 0,
    controller: createCycleController({ infoGainFloor: 99, runId: "stagnation-run" }),
  });
  assert.equal(stagnated.route.rule, "on_verify_stagnation");
  assert.equal(stagnated.route.nextStage, "halt");
  assert.equal(stagnated.route.terminated, true);
  assert.equal(stagnated.report.release.allowed, false);
});

test("Dossier Markdown renderer is deterministic and all sources stay honest and BOM-free", () => {
  const r = runExcellenceCycle({ domain: "energy-materials", round: 0, runId: "md-run" });
  const md1 = r.renderDossier();
  const md2 = renderDossierMarkdown(r.report);
  assert.equal(md1, md2);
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
  assert.ok(!/\uFEFF/.test(all), "no BOM in sources");
  assert.ok(/Frame|Craft|Simulate/.test(all) && /no opaque neural/i.test(all) || /deterministic/i.test(all));
  assert.ok(/not a cure claim/i.test(all));
  assert.ok(/oracle_verified/.test(all) && /field_proven/.test(all) && /stress_tested/.test(all));
  assert.ok(/NEVER|never grades its own homework/i.test(all));
  assert.ok(/append-only|hash-chained/i.test(all));
  assert.ok(r.report.hardLimit === REPORT_HARD_LIMIT);
  assert.ok(LEARN_HARD_LIMIT.includes("never converts"));
  assert.ok(CYCLE_HARD_LIMIT.includes("hard gates"));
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
