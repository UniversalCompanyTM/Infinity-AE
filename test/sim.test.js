// Tests: Simulation phase — target contract, multi-modal ingestion, chemical
// library & de novo design, reaction checks, docking, MD, ADMET, PK/PD,
// virtual clinical trials, prospective validation ledger, active learning,
// wet-lab feedback calibration and domain extension (human, veterinary,
// plant, battery electrolyte).
// Run: node test/sim.test.js

import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DOMAIN_PACKS, getDomainPack, targetProfileFor, resolveLead, buildTargetContract,
} from "../src/sim/domains.js";
import { ingestMultiModal, summarizeIngest, MODALITIES } from "../src/sim/ingest.js";
import {
  DESIGN_STRATEGIES, selectLibrary, referenceLibrary, generateMolecules,
  reactionChecks, retrosynthesisPlan, dockMolecule, runMolecularDynamics,
  multiParameterScore, paretoFrontier, MPO_WEIGHTS,
} from "../src/sim/chemistry.js";
import {
  predictADMET, buildRegimen, buildFreeCurve, runParasiteDynamics, simulatePKPD,
  modelCombination,
} from "../src/sim/admet-pkpd.js";
import {
  createPolicy, selectStrategy, updatePolicy, summarizePolicy, runVirtualTrial,
  createProgramState, makePredictionEntry, ingestWetLabResults, calibrationSummary,
  proposeWetLabExperiments,
} from "../src/sim/clinical.js";
import { simulateRound, renderSimulationSvg } from "../src/sim/engine.js";
import {
  CORE_ADAPTER_IDS, createDefaultAdapterRegistry, probeAdapterRegistry,
  rdkitDescriptors, scipyOralPK, sympyVerifyPkAnalytic, z3ScheduleDosing,
  pyscfHartreeFock, runVinaDocking, openbabelConvert,
} from "../src/sim/adapters/index.js";
import { AdapterError } from "../src/sim/adapters/runner.js";
import {
  LOD_LEVELS, EVIDENCE_TIERS, COMPONENT_LIBRARY, DIGITAL_TWIN_PACKS,
  listTwinPacks, buildDigitalTwin, checkDigitalTwin, twinReport, reusePlan,
  compareTwins, renderTwinSvg, FAIRNESS_RULES, TWIN_HARD_LIMIT,
} from "../src/sim/twin.js";
import {
  ACCURACY_LADDER, ACCURACY_CLAIM_RULE, ENGINE_CATALOG, BENCHMARK_PROTOCOL,
  getEngineDescriptor, engineReport, defineEngineAdapter, createEngineRegistry,
  invokeEngine, selectEnginesForStage, benchmarkProtocol,
} from "../src/sim/engines.js";
import * as publicApi from "../src/index.js";
import { craftRound } from "../src/craft-engine.js";
import { MALARIA } from "../src/craft.js";

let pass = 0, fail = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

console.log("\nInfinity Æ simulation phase tests\n");

// ============================================================================
// Domain packs & target contract
// ============================================================================

test("domain packs cover human, veterinary, plant and non-medical materials", () => {
  const packs = Object.values(DOMAIN_PACKS);
  assert.ok(packs.length >= 4, "at least four domain packs");
  const kinds = new Set(packs.map((p) => p.kind));
  for (const k of ["biomedical", "veterinary", "agritech", "materials"]) assert.ok(kinds.has(k), "kind present: " + k);
  for (const p of packs) {
    assert.ok(p.host && p.host.species && p.pathogen && p.parasite, p.id + " declares host/pathogen/kinetics");
    assert.ok(p.targets && Object.keys(p.targets).length >= 1, p.id + " has targets");
    for (const t of Object.values(p.targets)) {
      assert.ok(t.pocket && t.pocket.volumeA3 > 100, "target has pocket geometry");
      assert.ok(Array.isArray(t.mutations), "target has mutant/stress panel");
    }
    assert.ok(p.assays.length >= 3, p.id + " has wet-lab assay panels");
    assert.ok(p.endpoints.length >= 3, p.id + " has endpoints");
    assert.ok(p.defaultLead.components.target, p.id + " has default lead");
  }
  assert.throws(() => getDomainPack("unknown-domain"), /unknown simulation domain/);
  assert.strictEqual(getDomainPack(packs[0]), packs[0]);
});

test("targetProfileFor falls back deterministically for unlisted targets", () => {
  const a = targetProfileFor("human-malaria", "UnlistedTargetX");
  const b = targetProfileFor("human-malaria", "UnlistedTargetX");
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.fallback, true);
  assert.ok(a.pocket.druggability > 0 && a.pocket.volumeA3 > 100);
  assert.strictEqual(targetProfileFor("human-malaria", "PfATP4").fallback, false);
});

test("buildTargetContract derives targets, dosing, endpoints and kill criteria from craft lead", async () => {
  const craft = await craftRound(MALARIA, { sampleSize: 24, round: 0, populationN: 60 });
  assert.ok(craft.best && craft.best.components, "craft best carries components");
  const contract = buildTargetContract({ problem: MALARIA, craft, domain: "human-malaria", round: 2 });
  assert.strictEqual(contract.lead.source, "craft");
  assert.strictEqual(contract.target.id, craft.best.components.target.id);
  assert.ok(contract.target.source === "domain-pack" || contract.target.source === "deterministic-fallback");
  assert.ok(contract.endpoint.label.length > 0);
  assert.ok(contract.delivery.label.length > 0);
  assert.ok(contract.successCriteria.length >= 4);
  assert.ok(contract.killCriteria.length >= 4);
  assert.ok(contract.constraints.minEfficacy > 0 && contract.constraints.minEfficacy < 1);
  assert.ok(/not biology|approximation/i.test(contract.hardLimit.statement), "hard limit stated");
  assert.ok(contract.hardLimit.notBroken.includes("wet-lab"));

  // Custom target lead override is obeyed.
  const custom = JSON.parse(JSON.stringify(craft));
  custom.best.components.target = { id: "DHODH", label: "DHODH", q: 0.9 };
  custom.best.components.timing = { id: "three-day", label: "3-day course", q: 0.9 };
  const c2 = buildTargetContract({ problem: MALARIA, craft: custom, domain: "human-malaria" });
  assert.strictEqual(c2.target.id, "DHODH");
  assert.strictEqual(c2.dosing.timingId, "three-day");
  assert.ok(c2.target.mutations.length >= 1, "DHODH mutation panel carried into contract");

  // Default lead when no craft output.
  const d = buildTargetContract({ domain: "plant-rust" });
  assert.strictEqual(d.lead.source, "domain-default");
  assert.strictEqual(d.domainId, "plant-rust");
  assert.ok(/approximation/i.test(d.hardLimit.statement));
});

// ============================================================================
// Multi-modal ingestion
// ============================================================================

test("multi-modal ingestion keeps provenance, tiers unverified records and surfaces gaps", () => {
  const domain = getDomainPack("human-malaria");
  const base = ingestMultiModal({ problem: MALARIA, domain });
  assert.ok(base.counts.total > 40, "surveyed thoughts + history + timeline + domain priors ingested");
  assert.ok(base.byModality["surveyed-thought"].count >= 30);
  assert.ok(base.byModality["clinical-history"].count >= 10);
  assert.ok(base.modalityCount >= 6);
  assert.ok(base.quality.coverage > 0 && base.quality.coverage <= 1);
  assert.ok(base.gaps.some((g) => /wet-lab/i.test(g)), "flags missing wet-lab evidence");
  assert.ok(base.provenanceSources.some((s) => /Surveyed/i.test(s)), "sources retained");
  assert.ok(Array.isArray(base.missingModalities) && base.missingModalities.length > 0);
  assert.strictEqual(base.records.every((r) => MODALITIES.includes(r.modality)), true);

  const documented = ingestMultiModal({
    problem: MALARIA, domain,
    data: [
      { id: "lit-1", modality: "literature", source: { institution: "Example Journal", type: "peer-reviewed" }, key: "mc-kc50", value: 12.5, unit: "nM", reliability: 0.9, claim: "measured potency" },
      { id: "usr-1", modality: "assay", source: null, key: "mc-kc50", value: 48.0, unit: "nM", claim: "unattributed assay note" },
      { id: "safety-1", modality: "safety", source: "Example Toxicology Institute", key: "herg", value: 0.2, claim: "hERG liability note" },
    ],
  });
  const doc = documented.records.find((r) => r.id === "lit-1");
  const un = documented.records.find((r) => r.id === "usr-1");
  assert.ok(doc.verified && doc.hasProvenance, "sourced record verified");
  assert.ok(!un.verified && !un.hasProvenance, "unattributed record marked unverified");
  assert.ok(un.weight < doc.weight, "unverified record down-weighted");
  assert.ok(documented.quality.unverifiedCount >= 1);
  assert.ok(documented.conflicts.length >= 1, "contradicting values for the same key are surfaced, not averaged");
  assert.ok(documented.conflicts[0].key === "mc-kc50");
  assert.ok(documented.byModality.literature && documented.byModality.assay && documented.byModality.safety);
  assert.ok(!documented.gaps.some((g) => /no measured safety/.test(g)), "safety gap closed by supplied record");
  assert.ok(documented.quality.coverage > base.quality.coverage);
  const sum = summarizeIngest(documented);
  assert.strictEqual(sum.records, undefined, "summary omits the full record list");
  assert.strictEqual(sum.quality.conflictCount, documented.quality.conflictCount);
});

// ============================================================================
// Chemistry: library, de novo generation, reaction checks, docking, MD, MPO
// ============================================================================

test("reference library selection is domain-specific and clearly labelled virtual prior", () => {
  for (const id of Object.keys(DOMAIN_PACKS)) {
    const lib = selectLibrary(id);
    assert.ok(lib.length >= 2, id + " has reference molecules");
    for (const m of lib) {
      assert.strictEqual(m.source, "reference-library");
      assert.strictEqual(m.deNovo, false);
      assert.ok(m.descriptors.mw > 50 && m.descriptors.tpsa >= 0);
      assert.ok(m.functionalGroups.length >= 0);
    }
  }
  const mal = selectLibrary("human-malaria").map((m) => m.id);
  for (const k of ["cipargamin", "artemisinin", "lumefantrine", "DSM265"]) assert.ok(mal.includes(k), "malaria library contains " + k);
  assert.ok(referenceLibrary().length >= 20);
});

test("de novo generation is deterministic, strategy-specific and produces distinct structures", () => {
  const domain = getDomainPack("human-malaria");
  const lead = domain.defaultLead;
  const a = generateMolecules({ domain, lead, count: 12, round: 1, seed: 7, strategy: "resistance-bypass" });
  const b = generateMolecules({ domain, lead, count: 12, round: 1, seed: 7, strategy: "resistance-bypass" });
  assert.strictEqual(a.length, 12);
  assert.deepStrictEqual(a.map((m) => m.id), b.map((m) => m.id));
  assert.deepStrictEqual(a.map((m) => m.descriptors), b.map((m) => m.descriptors));
  assert.strictEqual(new Set(a.map((m) => m.id)).size, 12, "unique candidate ids");
  assert.ok(a.every((m) => m.deNovo && m.source === "de-novo" && m.strategy === "resistance-bypass"));
  assert.ok(a.every((m) => m.descriptors.mw >= 250 && m.descriptors.mw <= 470));
  const c = generateMolecules({ domain, lead, count: 12, round: 1, seed: 7, strategy: "scaffold-hop" });
  assert.notDeepStrictEqual(a.map((m) => m.id), c.map((m) => m.id));
  assert.notStrictEqual(a[0].scaffold, c[0].scaffold);
  assert.ok(DESIGN_STRATEGIES.length >= 6);
  assert.throws(() => generateMolecules({ domain, lead, count: 2, strategy: "not-a-strategy" }), /unknown design strategy/);
});

test("reaction checks catch structural alerts, propose retrosynthesis and estimate feasibility", () => {
  const domain = getDomainPack("human-malaria");
  const base = generateMolecules({ domain, count: 1, strategy: "bioisostere", round: 0, seed: 3 })[0];
  const make = (groups) => ({ ...base, id: "test-" + groups.join("-"), functionalGroups: groups, descriptors: { ...base.descriptors, reactiveGroups: groups } });

  const hard = reactionChecks(make(["acyl-halide", "amide"]), domain);
  assert.strictEqual(hard.pass, false);
  assert.strictEqual(hard.hardFail, true);
  assert.ok(hard.alerts.some((a) => a.severity === "hard" && a.group === "acyl-halide"));
  assert.ok(hard.stabilityScore < 0.6, "hard alert lowers stability");

  const soft = reactionChecks(make(["epoxide", "amide"]), domain);
  assert.strictEqual(soft.pass, true);
  assert.strictEqual(soft.hardFail, false);
  assert.ok(soft.alerts.some((a) => a.severity === "warning" && a.group === "epoxide"));

  const clean = reactionChecks(make(["amide", "fluoro"]), domain);
  assert.strictEqual(clean.pass, true);
  assert.strictEqual(clean.warnings, 0);
  assert.ok(clean.steps >= 2 && clean.route.length === clean.steps);
  assert.ok(clean.route.every((s) => s.operation && s.stepYield > 0 && s.stepYield < 1));
  assert.ok(clean.saScore > 0 && clean.saScore <= 1);
  assert.ok(clean.estimatedYield > 0 && clean.estimatedYield < 1);
  assert.ok(clean.costIndex >= 0 && clean.costIndex <= 1);
  assert.ok(/confirm/i.test(clean.note), "warns that route is a sketch");

  const plan = retrosynthesisPlan(base, domain);
  assert.ok(plan.length >= 2 && plan[0].operation.length > 5);
});

test("docking ensemble and resistance panel are deterministic and physics-shaped", () => {
  const domain = getDomainPack("human-malaria");
  const target = targetProfileFor(domain, "PfATP4");
  const good = selectLibrary(domain).find((m) => m.id === "cipargamin");
  const frag = { ...good, id: "tiny-fragment", descriptors: { ...good.descriptors, mw: 90, logP: -2, hbd: 5, hba: 1 } };
  const d1 = dockMolecule(good, target, { poses: 7, seed: 4 });
  const d2 = dockMolecule(good, target, { poses: 7, seed: 4 });
  assert.deepStrictEqual(d1, d2);
  assert.strictEqual(d1.poses.length, 7);
  for (let i = 1; i < d1.poses.length; i++) assert.ok(d1.poses[i - 1].bindingScore >= d1.poses[i].bindingScore, "poses sorted best-first");
  assert.ok(d1.wildTypeBindingScore > 0 && d1.wildTypeBindingScore <= 1);
  assert.ok(d1.dockingScoreKcalMol < 0, "docking score is favourable (negative)");
  assert.ok(d1.poseConfidence >= 0 && d1.poseConfidence <= 1);
  assert.strictEqual(d1.mutantPanel.length, target.mutations.length);
  assert.ok(d1.mutantPanel.every((m) => m.mutantScore <= d1.wildTypeBindingScore + 1e-9), "mutations do not improve binding in the panel");
  assert.ok(d1.mutantPanel.every((m) => m.foldShift >= 1));
  assert.ok(d1.foldResistance >= 1 && d1.resistanceRisk > 0 && d1.resistanceRisk <= 1);
  const bad = dockMolecule(frag, target, { poses: 5, seed: 4 });
  assert.ok(d1.wildTypeBindingScore > bad.wildTypeBindingScore, "well-matched drug scores above mismatched fragment");
  assert.ok(/surrogate/i.test(d1.method), "clearly labelled surrogate");
});

test("coarse-grained MD produces a trajectory, stability call and ΔG estimate", () => {
  const domain = getDomainPack("human-malaria");
  const target = targetProfileFor(domain, "PfATP4");
  const mol = selectLibrary(domain).find((m) => m.id === "cipargamin");
  const dock = dockMolecule(mol, target, { seed: 2 });
  const md = runMolecularDynamics(mol, dock, { steps: 25, dtPs: 0.1, seed: 2 });
  const md2 = runMolecularDynamics(mol, dock, { steps: 25, dtPs: 0.1, seed: 2 });
  assert.deepStrictEqual(md, md2);
  assert.strictEqual(md.frames.length, 25);
  assert.strictEqual(md.frames[0].frame, 1);
  assert.ok(md.frames.every((f) => f.rmsdA >= 0 && f.hbondContacts >= 0 && Number.isFinite(f.energyKcalMol)));
  assert.ok(md.meanRmsdA > 0 && md.finalRmsdA > 0);
  assert.ok(md.hbondOccupancy >= 0 && md.hbondOccupancy <= 1);
  assert.strictEqual(typeof md.stable, "boolean");
  assert.ok(Number.isFinite(md.deltaGkcalMol));
  assert.ok(/surrogate/i.test(md.method));
  // A weak, clashing binder should not look more stable than a strong one.
  const weak = { ...mol, id: "weak-mol", descriptors: { ...mol.descriptors, flexibility: 0.95 } };
  const weakDock = { ...dock, wildTypeBindingScore: 0.15, clash: 0.2 };
  const weakMd = runMolecularDynamics(weak, weakDock, { steps: 25, dtPs: 0.1, seed: 2 });
  assert.ok(weakMd.stable === false || weakMd.meanRmsdA > md.meanRmsdA);
});

test("multi-parameter optimisation combines objectives and returns a genuine Pareto frontier", () => {
  assert.ok(Math.abs(Object.values(MPO_WEIGHTS).reduce((a, b) => a + b, 0) - 1) < 1e-9, "weights sum to 1");
  const cand = (id, reaction, docking, md, admet, pkpd, trial) => ({ id, reaction, docking, md, admet, pkpd, trial });
  const reaction = { pass: true, saScore: 0.8, estimatedYield: 0.6, stabilityScore: 0.8, costIndex: 0.3 };
  const docking = { wildTypeBindingScore: 0.8, resistanceRisk: 0.2 };
  const md = { stable: true, hbondOccupancy: 0.7 };
  const admet = { toxicity: { overallRisk: 0.1 } };
  const pkpd = { targetAttainment: { pkpdTargetMet: true, pctTimeAboveEC90: 0.4 }, pd: { sterileCureProbability: 0.9, day28Clearance: true } };
  const trial = { meanCureRate: 0.92 };
  const good = cand("good", reaction, docking, md, admet, pkpd, trial);
  const bad = cand("bad", { ...reaction, pass: false, saScore: 0.3 }, { wildTypeBindingScore: 0.3, resistanceRisk: 0.7 }, { stable: false, hbondOccupancy: 0.1 }, { toxicity: { overallRisk: 0.5 } }, pkpd, { meanCureRate: 0.4 });
  const mid = cand("mid", reaction, docking, md, admet, pkpd, { meanCureRate: 0.85 });
  const sGood = multiParameterScore(good);
  const sBad = multiParameterScore(bad);
  const sMid = multiParameterScore(mid);
  assert.ok(sGood.mpoScore > sMid.mpoScore && sMid.mpoScore > sBad.mpoScore, "MPO ordering follows quality");
  assert.ok(Object.keys(sGood.objectives).length === Object.keys(MPO_WEIGHTS).length);
  assert.ok(sBad.mpoScore < multiParameterScore({ ...bad, reaction }).mpoScore, "failed reaction check penalised");
  good.mpo = sGood; mid.mpo = sMid; bad.mpo = sBad;
  const frontier = paretoFrontier([good, mid, bad]);
  assert.ok(frontier.includes("good"));
  assert.ok(!frontier.includes("bad"), "dominated candidate excluded from Pareto frontier");
  assert.ok(mid.mpo.objectives.efficacy < sGood.objectives.efficacy, "lower mean cure rate lowers the efficacy objective");
});

// ============================================================================
// ADMET, PK/PD, clearance and combinations
// ============================================================================

test("ADMET returns A/D/M/E/T with uncertainty, applicability domain and domain extras", () => {
  const domain = getDomainPack("human-malaria");
  const mol = selectLibrary(domain).find((m) => m.id === "cipargamin");
  const p = predictADMET(mol, domain, { seed: 1 });
  assert.ok(p.absorption.oralBioavailability >= 0 && p.absorption.oralBioavailability <= 1);
  assert.ok(p.distribution.volumeDistributionLkg > 0 && p.distribution.plasmaProteinBinding >= 0 && p.distribution.plasmaProteinBinding <= 1);
  assert.ok(p.metabolism.halfLifeHours > 0 && p.excretion.eliminationHalfLifeH > 0);
  assert.ok(p.toxicity.overallRisk >= 0 && p.toxicity.overallRisk <= 1);
  assert.ok(p.applicability.inDomain === true);
  assert.ok(p.uncertainty >= 0 && p.uncertainty <= 1);
  assert.ok(/ADMET surrogate/i.test(p.method));
  const again = predictADMET(mol, domain, { seed: 1 });
  assert.deepStrictEqual(p, again, "deterministic for a seed");
  const calibrated = predictADMET(mol, domain, { seed: 1, calibration: { toxicity: 1.6 } });
  assert.ok(calibrated.toxicity.overallRisk > p.toxicity.overallRisk, "toxicity calibration applied");

  const huge = { ...mol, id: "huge-molecule", functionalGroups: ["epoxide"], descriptors: { ...mol.descriptors, mw: 900, logP: 7.5, tpsa: 190 } };
  const pHuge = predictADMET(huge, domain, { seed: 1 });
  assert.strictEqual(pHuge.applicability.inDomain, false);
  assert.ok(pHuge.applicability.domainReasons.length >= 2);
  assert.ok(pHuge.toxicity.flags.includes("outside applicability domain"));
  assert.ok(pHuge.toxicity.overallRisk > p.toxicity.overallRisk, "structural alert + outside-domain candidate flagged");

  const vet = predictADMET(mol, getDomainPack("veterinary-helminth"), { seed: 1 });
  assert.ok(vet.extras.residue && vet.extras.residue.withdrawalDaysProxy > 0, "veterinary residue prediction present");
  const plant = predictADMET(selectLibrary("plant-rust")[0], getDomainPack("plant-rust"), { seed: 1 });
  assert.ok(plant.extras.plant && plant.extras.plant.cuticularUptake >= 0, "plant uptake prediction present");
  const energy = predictADMET(selectLibrary("energy-electrolyte")[0], getDomainPack("energy-electrolyte"), { seed: 1 });
  assert.ok(energy.extras.interface && energy.extras.interface.filmStability >= 0, "materials interface prediction present");
});

test("PK regimen supports single and multi-day schedules; free-drug curve is smooth and finite", () => {
  const domain = getDomainPack("human-malaria");
  const mol = selectLibrary(domain).find((m) => m.id === "cipargamin");
  const admet = predictADMET(mol, domain, { seed: 1 });
  const single = buildRegimen(buildTargetContract({ domain }), domain);
  assert.deepStrictEqual(single.scheduleHours, [0]);
  assert.strictEqual(single.horizonHours, 672);

  const contract = buildTargetContract({ domain });
  contract.dosing.timingId = "three-day";
  const three = buildRegimen(contract, domain);
  assert.deepStrictEqual(three.scheduleHours, [0, 24, 48]);
  const curve3 = buildFreeCurve(admet, three, { weightKg: 70 });
  const curve1 = buildFreeCurve(admet, single, { weightKg: 70 });
  assert.strictEqual(curve1.hourly.length, 673);
  assert.strictEqual(curve1.curve.length, 169);
  assert.ok(curve1.hourly.every((c) => Number.isFinite(c) && c >= 0));
  assert.ok(curve3.hourly[48] > curve1.hourly[48], "second/third dose raises exposure");
  assert.ok(curve1.F > 0 && curve1.F <= 1.2);
  // Depot or IV route changes absorption class.
  const iv = { ...three, isIV: true, kaPerH: Infinity };
  assert.ok(buildFreeCurve(admet, iv).hourly[0] > 0, "IV starts at Cmax-like exposure");
});

test("parasite dynamics: no drug grows, potent drug eradicates, weak drug selects resistance", () => {
  const domain = getDomainPack("human-malaria");
  const parasite = domain.parasite;
  const horizon = 672;
  const zeros = new Array(horizon + 1).fill(0);
  const growth = runParasiteDynamics({ hourlyFree: zeros, drugs: [], parasite });
  assert.strictEqual(growth.eradicated, false);
  assert.ok(growth.finalLog10 > growth.initialLog10, "untreated burden grows");
  assert.strictEqual(growth.sterileCureProbability < 0.01, true);

  // Sustained high concentration cures both sensitive and resistant sub-populations.
  const strongCurve = new Array(horizon + 1).fill(1.0);
  const strong = runParasiteDynamics({
    hourlyFree: strongCurve,
    drugs: [{ ec50MgL: 0.005, kmax: 0.32, hill: 2, resistantFold: 2 }],
    parasite,
  });
  assert.strictEqual(strong.eradicated, true, "strong exposure eradicates parasites");
  assert.strictEqual(strong.sterileCureProbability, 1);
  assert.ok(strong.clearanceTimeH != null && strong.clearanceTimeH < 100);
  assert.ok(strong.parasiteReduction48hLog10 > 3);
  assert.ok(strong.burdenByDay[28] < 0, "day 28 burden stays cleared");

  // Brief exposure at a concentration that only suppresses sensitive parasites
  // lets the resistant sub-population regrow and dominate.
  const weakCurve = new Array(horizon + 1).fill(0);
  for (let t = 0; t <= 120; t++) weakCurve[t] = 0.03;
  const weak = runParasiteDynamics({
    hourlyFree: weakCurve,
    drugs: [{ ec50MgL: 0.01, kmax: 0.32, hill: 2, resistantFold: 8 }],
    parasite,
  });
  assert.strictEqual(weak.eradicated, false, "resistant sub-population escapes weak exposure");
  assert.ok(weak.resistantFractionDay7 > 0.5, "resistant sub-population dominates by day 7");
  assert.ok(weak.peakResistantFraction > 0.9, "resistant fraction peaks near fixation during escape");
  assert.strictEqual(weak.resistanceSelected, true);
  assert.ok(weak.sterileCureProbability < 0.2);
});

test("PK/PD links docking -> potency -> exposure -> clearance; combinations give speed/suppression advantage", () => {
  const domain = getDomainPack("human-malaria");
  const contract = buildTargetContract({ domain });
  const target = targetProfileFor(domain, "PfATP4");
  const lib = selectLibrary(domain);
  const evalMol = (mol, seed = 1) => {
    const docking = dockMolecule(mol, target, { seed });
    const admet = predictADMET(mol, domain, { seed });
    const pkpd = simulatePKPD(mol, admet, docking, contract, domain, { seed });
    return { id: mol.id, molecule: mol, targetHint: target.id, docking, admet, pkpd };
  };
  const primary = evalMol(lib.find((m) => m.id === "cipargamin"));
  assert.ok(primary.pkpd.metrics.cmaxFreeMgL > 0);
  assert.ok(primary.pkpd.curve.length > 50);
  assert.ok(primary.pkpd.drugProfile.ec50nM > 0);
  assert.ok(primary.pkpd.targetAttainment.pctTimeAboveEC90 >= 0 && primary.pkpd.targetAttainment.pctTimeAboveEC90 <= 1);
  assert.strictEqual(typeof primary.pkpd.targetAttainment.pkpdTargetMet, "boolean");
  assert.ok(primary.pkpd.pd.burdenByDay[0] === primary.pkpd.pd.initialLog10);
  assert.ok(/one-compartment/i.test(primary.pkpd.method));

  // Calibration shifts EC50 (efficacy) and exposure.
  const boosted = simulatePKPD(primary.molecule, primary.admet, primary.docking, contract, domain, { seed: 1, calibration: { efficacy: 1.6, exposure: 1.5 } });
  assert.ok(boosted.drugProfile.ec50nM < primary.pkpd.drugProfile.ec50nM, "efficacy calibration lowers EC50");
  assert.ok(boosted.metrics.aucFreeMgLh >= primary.pkpd.metrics.aucFreeMgLh, "exposure calibration raises AUC");

  // Combination with a mechanistically distinct partner on another target.
  const partner = evalMol(lib.find((m) => m.id === "lumefantrine"), 2);
  const combo = modelCombination(primary, partner, { contract, domain });
  assert.ok(combo && combo.partnerId === "lumefantrine");
  assert.ok(combo.synergyScore > 0.5);
  assert.ok(combo.resistanceSuppression > 0, "partner suppresses the resistant sub-population");
  assert.ok(combo.speedAdvantageHours >= 0);
  assert.ok(combo.comboPd.sterileCureProbability >= combo.monoCureProbability);
  assert.ok(/fixed-ratio/i.test(combo.interpretation));
  assert.strictEqual(modelCombination(primary, { id: "no-pkpd" }), null);
});

// ============================================================================
// Policy, virtual trials, ledger & wet-lab loop
// ============================================================================

test("UCB1 design-strategy policy is explicit, deterministic and learns from rewards", () => {
  let policy = createPolicy(0);
  const order = [];
  for (let i = 0; i < DESIGN_STRATEGIES.length; i++) {
    const s = selectStrategy(policy);
    assert.ok(!order.includes(s), "unpulled arms are explored first");
    order.push(s);
    policy = updatePolicy(policy, s, 0.5);
  }
  assert.strictEqual(order.length, DESIGN_STRATEGIES.length);
  assert.strictEqual(policy.totalPulls, DESIGN_STRATEGIES.length);
  // Reward one arm repeatedly while the other arms accumulate modest rewards;
  // once exploration bonuses are comparable, UCB1 should prefer the best arm.
  for (let i = 0; i < 12; i++) policy = updatePolicy(policy, "bioisostere", 1.0);
  for (const s of DESIGN_STRATEGIES) {
    if (s === "bioisostere") continue;
    for (let i = 0; i < 10; i++) policy = updatePolicy(policy, s, 0.3);
  }
  assert.strictEqual(selectStrategy(policy), "bioisostere");
  const summary = summarizePolicy(policy);
  assert.strictEqual(summary.algorithm, "UCB1");
  assert.strictEqual(summary.strategies[0].strategy, "bioisostere");
  assert.ok(summary.strategies[0].meanReward > 0.8);
  assert.ok(!("weights" in policy), "no opaque neural weights — explicit counts only");
});

test("virtual trial runs on 7 world-copies with subgroup equity, safety and power", () => {
  const domain = getDomainPack("human-malaria");
  const contract = buildTargetContract({ domain });
  const candidate = {
    id: "synthetic-candidate",
    molecule: { id: "synthetic-candidate", name: "Synthetic" },
    admet: { toxicity: { overallRisk: 0.05 }, uncertainty: 0.2 },
    pkpd: {
      regimen: { timing: "single-dose", route: "oral-single" },
      pd: { sterileCureProbability: 0.97, resistantFractionEnd: 0, resistanceSelected: false, resistantClearanceTimeH: 40 },
      metrics: { aucFreeMgLh: 20, cmaxFreeMgL: 0.5 },
    },
  };
  const t = runVirtualTrial(candidate, contract, domain, { populationN: 120, seed: 9 });
  const t2 = runVirtualTrial(candidate, contract, domain, { populationN: 120, seed: 9 });
  assert.deepStrictEqual(t, t2, "deterministic for a fixed seed/population");
  assert.strictEqual(t.worldCopies, 7);
  assert.strictEqual(t.copies.length, 7);
  assert.strictEqual(t.totalCharacters, 120 * 7);
  assert.ok(t.meanCureRate >= 0 && t.meanCureRate <= 1);
  assert.ok(t.minCopyRate <= t.meanCureRate && t.meanCureRate <= t.maxCopyRate);
  assert.ok(Math.abs(t.copyRange - (t.maxCopyRate - t.minCopyRate)) < 1e-3);
  assert.ok(t.seriousAERate >= 0 && t.seriousAERate <= 1);
  assert.ok(t.anyAERate >= t.seriousAERate);
  assert.ok(Object.keys(t.subgroups.climate).length >= 3, "climate subgroups present");
  assert.ok(Object.keys(t.subgroups.age).length >= 3, "age subgroups present");
  assert.ok(Object.keys(t.subgroups.environment).length >= 2, "environment subgroups present");
  assert.ok(t.equityGap >= 0);
  assert.ok(t.power.power >= 0 && t.power.power <= 1 && t.power.requiredNPerArmFor80Power >= 8);
  assert.strictEqual(t.thresholds.efficacyTarget, contract.efficacyTarget);
  assert.ok(t.verdict === "pass" || t.verdict === "borderline" || t.verdict === "fail");
  assert.ok(t.checks && "primaryEndpointMet" in t.checks && "safetyPass" in t.checks && "consistencyPass" in t.checks);

  // A hopeless candidate must fail rather than pass on safety alone.
  const futile = JSON.parse(JSON.stringify(candidate));
  futile.pkpd.pd.sterileCureProbability = 0.01;
  futile.admet.toxicity.overallRisk = 0.9;
  const f = runVirtualTrial(futile, contract, domain, { populationN: 80, seed: 9 });
  assert.strictEqual(f.verdict, "fail");
  assert.ok(f.meanCureRate < 0.2);
});

test("prospective ledger is registered before testing and wet-lab feedback recalibrates the loop", async () => {
  const call = async (opts) => simulateRound({ domain: "human-malaria", generatedCount: 20, ...opts });

  const r0 = await call({ round: 0, seed: 11 });
  assert.ok(r0.state.ledger.length >= 1);
  const entry = r0.state.ledger[0];
  assert.strictEqual(entry.registeredBeforeTest, true);
  assert.strictEqual(entry.status, "pending");
  assert.ok(entry.prediction.primaryCureRate >= 0 && entry.prediction.primaryCureRate <= 1);
  assert.ok(entry.prediction.seriousAERate >= 0);
  assert.ok(entry.uncertainty && entry.threshold);
  const strategyBefore = r0.policy.selectedStrategy;
  const pullsBefore = r0.state.policy.totalPulls;

  const target = r0.candidates.filter((c) => c.trial).sort((a, b) => b.trial.meanCureRate - a.trial.meanCureRate)[0];
  const targetEntry = r0.state.ledger.find((e) => e.candidateId === target.id);
  const pred = targetEntry.prediction;
  const observedCure = Math.max(0, pred.primaryCureRate - 0.35);
  const observedAuc = pred.exposureAucFreeMgLh * 0.55;
  const source = { institution: "Illustrative wet-lab (test)", type: "wetlab" };

  const tested = ingestWetLabResults(r0.state, [
    { candidateId: target.id, endpoint: "primary", value: observedCure, unit: "probability", assay: "primary efficacy assay", source, tolerance: 0.1, conditions: { replicates: 3 } },
    { candidateId: target.id, endpoint: "exposure", value: observedAuc, unit: "mg*h/L", assay: "PK", source, tolerance: 0.5 },
  ]);
  assert.ok(tested !== r0.state, "ingestion returns a new state (no mutation)");
  assert.strictEqual(r0.state.ledger.find((e) => e.id === targetEntry.id).status, "pending", "original state untouched");
  assert.strictEqual(tested.calibration.samples, 2);
  assert.ok(tested.calibration.efficacy < 1, "efficacy calibration lowered after over-prediction");
  assert.ok(tested.calibration.exposure < 1, "exposure calibration lowered after over-prediction");
  const scored = tested.ledger.find((e) => e.id === targetEntry.id);
  assert.strictEqual(scored.status, "refuted");
  assert.strictEqual(scored.scorings.primary.status, "refuted");
  assert.strictEqual(scored.scorings.exposure.status, "refuted");
  assert.strictEqual(scored.scorings.primary.assay, "primary efficacy assay");
  assert.strictEqual(scored.scorings.exposure.assay, "PK");
  assert.strictEqual(scored.actual.endpoint, "exposure");
  assert.ok(scored.scorings.primary.error < 0 && scored.scoring.error < 0, "observed below predicted recorded as negative error");
  assert.strictEqual(tested.wetLabHistory.length, 2);
  assert.ok(tested.wetLabHistory.every((w) => w.source.institution.includes("Illustrative")));
  assert.ok(tested.policy.totalPulls > pullsBefore, "strategy policy updated from wet-lab outcome");
  const targetStrategy = targetEntry.strategy;
  assert.ok(tested.policy.strategies[targetStrategy].pulls >= 1);

  const summary = calibrationSummary(tested);
  assert.strictEqual(summary.ledger.scored, 1);
  assert.strictEqual(summary.ledger.byStatus.refuted, 1);
  assert.ok(summary.ledger.meanAbsRelativeError > 0);

  // Next round: same round index and seed, same forced strategy, with vs without state.
  const [withState, withoutState] = await Promise.all([
    call({ round: 1, seed: 5, strategy: strategyBefore, state: tested }),
    call({ round: 1, seed: 5, strategy: strategyBefore }),
  ]);
  assert.strictEqual(withState.calibration.before.efficacy, tested.calibration.efficacy, "calibration carried into the next round");
  assert.strictEqual(withState.calibration.before.exposure, tested.calibration.exposure);
  assert.ok(withState.data.byModality.wetlab.count === 2, "wet-lab history is ingested as first-class multi-modal evidence");
  assert.ok(withState.data.quality.coverage > withoutState.data.quality.coverage, "wet-lab data closes coverage gaps");
  assert.strictEqual(withoutState.calibration.before.efficacy, 1);

  // Same generated candidate ids (same round/seed/strategy); calibrated PK/PD must differ.
  const sharedId = withState.candidates.find((c) => c.pkpd && withoutState.candidates.some((d) => d.id === c.id))?.id;
  assert.ok(sharedId, "the same designed candidate is evaluated in both runs");
  const a = withState.candidates.find((c) => c.id === sharedId);
  const b = withoutState.candidates.find((c) => c.id === sharedId);
  assert.notStrictEqual(a.pkpd.drugProfile.ec50nM, b.pkpd.drugProfile.ec50nM, "efficacy calibration changes potency prediction");
  assert.strictEqual(a.pkpd.calibrationApplied.efficacy, tested.calibration.efficacy);
  assert.strictEqual(b.pkpd.calibrationApplied.efficacy, 1);
  assert.ok(a.pkpd.drugProfile.ec50nM > b.pkpd.drugProfile.ec50nM, "lower efficacy calibration => higher (worse) EC50");
  assert.ok(withState.validation.ledger.length > withoutState.validation.ledger.length, "ledger accumulates across rounds");
  assert.strictEqual(withState.validation.wetLabResultsIngested, 2);
  assert.ok(withState.policy.summary.totalPulls > 0);
});

test("active-learning wet-lab proposals are ranked, detailed and require human approval", () => {
  const domain = getDomainPack("human-malaria");
  const contract = buildTargetContract({ domain });
  const makeCandidate = (id, p, extra = {}) => ({
    id, molecule: { id, name: "M-" + id, strategy: extra.strategy ?? "fragment-grow", scaffold: "scaf-" + id },
    reaction: { pass: true, route: [{ step: 1, operation: "amide coupling", purpose: "core", stepYield: 0.8 }], steps: 2, saScore: 0.75, estimatedYield: 0.55, costIndex: 0.25, warnings: extra.warnings ?? 0, alerts: [] },
    docking: { wildTypeBindingScore: 0.7, poseConfidence: 0.6 },
    md: { stable: true, deltaGkcalMol: -7 },
    admet: { uncertainty: extra.uncertainty ?? 0.3, toxicity: { overallRisk: 0.05 } },
    pkpd: { metrics: { aucFreeMgLh: 10 }, pd: { sterileCureProbability: p }, regimen: {} },
    trial: { meanCureRate: p, seriousAERate: 0.02, copyRange: extra.range ?? 0.02, endpointLabel: contract.endpoint.label, verdict: "borderline" },
    mpo: { mpoScore: 0.6 },
  });
  const nearBoundary = makeCandidate("uncertain", 0.5, { uncertainty: 0.6, range: 0.1, strategy: "resistance-bypass" });
  const sure = makeCandidate("sure", 0.99, { uncertainty: 0.05, range: 0.005 });
  const warnings = makeCandidate("warned", 0.7, { warnings: 2 });
  const policy = createPolicy(0);
  const proposals = proposeWetLabExperiments([sure, nearBoundary, warnings], domain, { round: 3, maxExperiments: 2, policy });
  assert.strictEqual(proposals.experiments.length, 2);
  assert.strictEqual(proposals.experiments[0].candidateId, "uncertain", "max-uncertainty experiment outranks the near-certain one");
  assert.ok(proposals.nextBestExperiment.id.startsWith("wetlab:uncertain:r3"));
  assert.ok(proposals.experiments[0].expectedInformationGain > proposals.experiments[1].expectedInformationGain);
  assert.ok(proposals.experiments[0].priority >= proposals.experiments[1].priority);
  for (const e of proposals.experiments) {
    assert.strictEqual(e.approval.humanInTheLoop, true);
    assert.strictEqual(e.approval.status, "proposed-awaiting-human-approval");
    assert.ok(e.approval.requiredChecks.length >= 2);
    assert.ok(e.synthesis.route.length >= 1 && e.synthesis.status === "feasible-sketch");
    assert.ok(e.protocol.primaryAssay.name && e.protocol.secondaryAssay.name);
    assert.ok(e.protocol.design.includes("replicates"));
    assert.ok(e.protocol.killCriteria.length >= 3);
    assert.ok(e.assays.length >= 2 && e.assays.every((a) => a.status === "proposed"));
    assert.ok(e.expected.primaryCureRate === (e.candidateId === "uncertain" ? 0.5 : 0.7));
  }
  assert.strictEqual(proposals.humanInTheLoop.enabled, true);
  assert.ok(/human approves/i.test(proposals.humanInTheLoop.statement));
});

// ============================================================================
// End-to-end engine
// ============================================================================

test("simulateRound runs the full funnel in order with honest flags and evidence", async () => {
  const out = await simulateRound({ domain: "human-malaria", round: 0, seed: 3, generatedCount: 24 });
  const stages = out.logs.map((l) => l.stage);
  for (const s of ["TARGET-CONTRACT", "INGEST-DATA", "GENERATE", "REACTION-CHECKS", "DOCK", "MD", "ADMET", "PKPD", "VIRTUAL-TRIAL", "MPO", "ACTIVE-LEARNING", "WET-LAB"]) {
    assert.ok(stages.includes(s), "stage ran: " + s);
  }
  assert.ok(stages.indexOf("DOCK") < stages.indexOf("MD") && stages.indexOf("MD") < stages.indexOf("ADMET"));
  assert.ok(stages.indexOf("ADMET") < stages.indexOf("PKPD") && stages.indexOf("PKPD") < stages.indexOf("VIRTUAL-TRIAL"));
  assert.ok(stages.indexOf("VIRTUAL-TRIAL") < stages.indexOf("MPO") && stages.indexOf("MPO") < stages.indexOf("ACTIVE-LEARNING"));

  const f = out.funnel;
  assert.strictEqual(f.pool, f.library + f.generated);
  assert.ok(f.pool >= f.reactionPassed && f.reactionPassed >= f.docked && f.docked >= f.mdSimulated);
  assert.ok(f.mdSimulated >= f.virtualTrials && f.virtualTrials >= 1, "cheap funnel: MD/ADMET/PKPD wider than trials");
  assert.ok(f.virtualTrials <= 3, "full trials only on finalists");
  assert.strictEqual(out.candidates.length, f.mdSimulated, "only examined candidates are materialised");
  assert.ok(out.candidates.every((c) => c.simulationIsNotBiology === true && c.pkpd && c.admet && c.docking && c.reaction && c.md && c.mpo));
  assert.ok(out.candidates.every((c) => c.pkpd.hourlyFree === undefined), "large internal curves stripped from public output");
  assert.ok(out.candidates.some((c) => c.source === "de-novo"), "de novo designs reach the funnel");
  assert.ok(out.trials.length === f.virtualTrials);
  assert.ok(out.trials.every((t) => t.power && t.consistentAcrossCopies !== undefined));
  assert.ok(out.pareto.length >= 1 && out.pareto.every((id) => out.candidates.some((c) => c.id === id && c.inPareto)));
  assert.ok(out.best && out.best.requiresWetLabValidation === true);
  assert.ok(out.best.checks && typeof out.best.fullPass === "boolean");
  assert.ok(out.best.caveat.length > 10);
  assert.ok(out.best.recommendation.length > 10);
  assert.ok(!/cure proven|proven cure|worst case|finished/i.test(out.best.recommendation));

  assert.strictEqual(out.stillActive, true);
  assert.strictEqual(out.phase, "SIMULATION");
  assert.ok(out.nextActions.length >= 3 && out.nextActions.some((a) => a.action === "re-survey"));
  assert.ok(out.hardLimit.statement.includes("not biology"));
  assert.ok(out.hardLimit.attacked.includes("wet-lab") || out.hardLimit.attacked.includes("uncertainty"));
  assert.ok(out.validation.prospective === true);
  assert.ok(/registered before testing/i.test(out.validation.statement));
  assert.ok(out.validation.ledger.length === out.trials.length);
  assert.ok(out.validation.ledger.every((e) => e.registeredBeforeTest === true && e.status === "pending"));
  assert.strictEqual(out.validation.ledgerSummary.pending, out.trials.length);
  assert.strictEqual(out.wetLab.proposals.length, out.activeLearning.experiments.length);
  assert.ok(out.wetLab.proposals.every((e) => e.approval.humanInTheLoop === true));
  assert.strictEqual(out.activeLearning.experiments.length, f.proposedWetLab);
  assert.ok(out.data && out.data.modalityCount >= 6);
  assert.ok(out.targetContract && out.targetContract.id.includes("human-malaria"));
  assert.ok(out.energyPlanHint.includes("planInfrastructure"));

  // Evidence: standalone SVG, valid enough, no NaN / undefined leaking.
  assert.ok(out.evidence.svg.startsWith("<?xml") && out.evidence.svg.includes("<svg") && out.evidence.svg.trim().endsWith("</svg>"));
  assert.ok(!/NaN|undefined/.test(out.evidence.svg), "evidence chart has no NaN/undefined");
  assert.ok(out.evidence.svg.includes("not biology") || out.evidence.svg.includes("approximation"));
  assert.strictEqual(out.evidence.summary.worldCopies, 7);
  assert.strictEqual(out.evidence.summary.bestId, out.best.id);
  assert.ok(out.state && JSON.stringify(out.state).length > 100);
  const serialized = JSON.parse(JSON.stringify(out.state));
  assert.ok(serialized.policy.strategies && serialized.calibration && Array.isArray(serialized.ledger));

  // Rendering the SVG function directly works on a minimal shape too.
  const svg = renderSimulationSvg({
    domain: { label: "Test domain" }, round: 0, targetContract: { target: { id: "T1" }, hardLimit: { statement: "Simulation is an approximation of biology, not biology itself." } },
    funnel: { pool: 5, reactionPassed: 4, docked: 3, mdSimulated: 2, pkpd: 2, virtualTrials: 1 },
    candidates: [], best: null, activeLearning: { experiments: [] }, hardLimit: { statement: "Simulation is an approximation of biology, not biology itself." },
    validation: { ledger: [], ledgerSummary: { pending: 0, scored: 0 } },
  });
  assert.ok(svg.includes("No candidate cleared") && !svg.includes("NaN"));
});

test("simulation is deterministic per seed and changes with seed; craft output feeds the contract", async () => {
  const a = await simulateRound({ domain: "human-malaria", round: 0, seed: 21, generatedCount: 16, populationN: 70 });
  const b = await simulateRound({ domain: "human-malaria", round: 0, seed: 21, generatedCount: 16, populationN: 70 });
  assert.strictEqual(a.best.id, b.best.id);
  assert.strictEqual(a.best.mpo.mpoScore, b.best.mpo.mpoScore);
  assert.strictEqual(a.best.trial.meanCureRate, b.best.trial.meanCureRate);
  assert.deepStrictEqual(a.funnel, b.funnel);
  assert.deepStrictEqual(a.logs, b.logs);
  assert.strictEqual(a.evidence.svg, b.evidence.svg);

  const c = await simulateRound({ domain: "human-malaria", round: 0, seed: 22, generatedCount: 16, populationN: 70 });
  assert.notStrictEqual(JSON.stringify(a.funnel), JSON.stringify(c.funnel));

  const craft = await craftRound(MALARIA, { sampleSize: 24, round: 0, populationN: 60 });
  const withCraft = await simulateRound({ domain: "human-malaria", craft, round: 4, seed: 1, generatedCount: 14, populationN: 70 });
  assert.strictEqual(withCraft.targetContract.lead.source, "craft");
  assert.strictEqual(withCraft.targetContract.lead.id, craft.best.id);
  assert.strictEqual(withCraft.targetContract.target.id, craft.best.components.target.id);
  assert.ok(withCraft.targetContract.lead.components && withCraft.targetContract.lead.components.stage);
  assert.strictEqual(withCraft.round, 4);
});

test("same pipeline extends to veterinary, plant and non-medical materials domains", async () => {
  for (const domain of ["veterinary-helminth", "plant-rust", "energy-electrolyte"]) {
    const out = await simulateRound({ domain, round: 0, seed: 2, generatedCount: 16, populationN: 70 });
    assert.strictEqual(out.domain.id, domain);
    assert.strictEqual(out.domain.kind, getDomainPack(domain).kind);
    assert.ok(out.funnel.pool > 10 && out.funnel.mdSimulated >= 3, domain + " funnel runs");
    assert.ok(out.trials.length >= 1, domain + " runs virtual trials");
    assert.ok(out.candidates.some((c) => c.source === "de-novo"), domain + " generates de novo candidates");
    assert.ok(out.best && out.best.trial.meanCureRate >= 0 && out.best.trial.meanCureRate <= 1);
    assert.strictEqual(out.stillActive, true);
    assert.ok(out.best.caveat.length > 10);
    assert.ok(out.evidence.svg.includes("<svg"));
    assert.ok(out.state.ledger.length >= 1);
    const domainExtras = out.candidates.find((c) => c.admet.extras && Object.keys(c.admet.extras).length > 0);
    assert.ok(domainExtras, domain + " exposes domain-specific ADMET extras");
  }
  // Plant and veterinary packs expose non-human assay panels and hosts.
  assert.ok(getDomainPack("plant-rust").host.kingdom === "Plantae");
  assert.ok(getDomainPack("veterinary-helminth").assays.some((a) => /fecal/i.test(a.name) || /FECR|egg/i.test(a.readout)));
});

test("engine catalog declares external toolchains honestly and never fakes integration", () => {
  const ids = new Set(ENGINE_CATALOG.map((e) => e.id));
  for (const id of [
    "rdkit", "openbabel", "deepchem", "torchdrug", "pytorch-geometric", "torch", "chembl", "zinc", "pdb",
    "askcos", "aizynthfinder", "autodock", "autodock-vina", "gromacs", "openmm", "pymol", "chimerax",
    "orca", "gaussian", "psi4", "pyscf", "numpy", "scipy", "sympy", "jax", "julia", "cvxpy", "mpmath",
    "pysr", "sagemath", "mathematica", "matlab", "lean4", "coq", "isabelle", "z3", "geogebra", "manim",
    "matplotlib", "plotly", "openfoam", "fenics", "calculix", "meep", "lammps", "rebound", "mujoco",
    "pybullet", "geant4", "qutip", "qiskit", "cirq", "modulus", "deepxde",
  ]) {
    assert.ok(ids.has(id), "engine catalog declares " + id);
  }
  assert.strictEqual(ids.size, ENGINE_CATALOG.length, "engine ids are unique");
  for (const e of ENGINE_CATALOG) {
    assert.ok(e.label && e.category && e.role, e.id + " describes role");
    assert.ok(e.stages.length >= 1, e.id + " declares its pipeline stage");
    assert.ok(e.binding && e.tier >= 1, e.id + " declares binding/tier");
    assert.strictEqual(e.connected, false, e.id + " is not falsely marked connected");
    assert.strictEqual(e.status, "declared-not-connected");
  }
  const report = engineReport();
  assert.strictEqual(report.total, ENGINE_CATALOG.length);
  assert.strictEqual(report.connected, 0);
  assert.strictEqual(report.declaredOnly, ENGINE_CATALOG.length);
  assert.ok(/No external engine adapter is registered/.test(report.statement), "static report states no adapter registered");
  const withAdapters = engineReport(ENGINE_CATALOG, { adapters: CORE_ADAPTER_IDS });
  assert.strictEqual(withAdapters.implemented, CORE_ADAPTER_IDS.length);
  assert.strictEqual(withAdapters.connected, CORE_ADAPTER_IDS.length);
  assert.strictEqual(withAdapters.declaredOnly, ENGINE_CATALOG.length - CORE_ADAPTER_IDS.length);
  assert.ok(/local adapter\(s\) are implemented/.test(withAdapters.statement));
  assert.ok(report.byCategory.cheminformatics >= 4 && report.byCategory["data-sources"] === 3);
  assert.strictEqual(getEngineDescriptor("autodock-vina").label, "AutoDock Vina");
  assert.throws(() => getEngineDescriptor("not-an-engine"), /unknown engine id/);
  assert.deepStrictEqual(ACCURACY_LADDER.map((l) => l.level), ["L0", "L1", "L2", "L3"]);
  assert.strictEqual(ACCURACY_LADDER.find((l) => l.level === "L0").status, "active");
  assert.strictEqual(ACCURACY_LADDER.find((l) => l.level === "L3").status, "required");
});

test("engine adapter registry is explicit: no silent fallback, adapters are benchmark-gated", async () => {
  const registry = createEngineRegistry();
  assert.deepStrictEqual(selectEnginesForStage(registry, "docking").connected, []);
  assert.ok(/no connected external adapter/.test(selectEnginesForStage(registry, "docking").note));
  await assert.rejects(() => invokeEngine(registry, "autodock-vina", { poses: 3 }), /no connected adapter/);

  const vina = defineEngineAdapter({
    engineId: "autodock-vina",
    call: (payload, opts) => ({ poses: payload.poses ?? 1, seed: opts.seed ?? 0, engine: "mock-vina" }),
  });
  assert.strictEqual(vina.engineId, "autodock-vina");
  assert.deepStrictEqual(vina.stages, ["docking"]);
  assert.strictEqual(registry.register(vina), registry);
  assert.ok(registry.has("autodock-vina"));
  assert.strictEqual(registry.list({ stage: "docking" }).length, 1);
  const invoked = await invokeEngine(registry, "autodock-vina", { poses: 4 }, { seed: 7 });
  assert.strictEqual(invoked.engineId, "autodock-vina");
  assert.strictEqual(invoked.tier, 1);
  assert.deepStrictEqual(invoked.result, { poses: 4, seed: 7, engine: "mock-vina" });
  assert.deepStrictEqual(selectEnginesForStage(registry, "docking").connected, ["autodock-vina"]);
  assert.strictEqual(registry.describe().count, 1);
  assert.throws(() => registry.register(vina), /already registered/);
  assert.throws(() => defineEngineAdapter({ engineId: "autodock-vina" }), /requires a call/);
  assert.throws(() => defineEngineAdapter({ engineId: "not-listed", call: () => {} }), /unlisted engine id/);
  assert.throws(() => defineEngineAdapter({ engineId: "rdkit", stages: ["continuum"], call: () => {} }), /unsupported stage/);

  for (const row of BENCHMARK_PROTOCOL) {
    assert.ok(row.stage && row.metric && row.status === "not-yet-benchmarked", row.stage + " benchmark is explicitly pending");
    assert.ok(Array.isArray(row.referenceEngines) && row.referenceEngines.length >= 1);
  }
  for (const stage of ["reaction", "docking", "md", "admet", "pkpd", "trial", "quantum", "continuum", "proof"]) {
    assert.strictEqual(benchmarkProtocol(stage).stage, stage);
  }
  assert.throws(() => benchmarkProtocol("not-a-stage"), /unknown benchmark stage/);
  assert.ok(/No accuracy claim is made/.test(ACCURACY_CLAIM_RULE));
  assert.ok(/Simulation is never biology itself/.test(ACCURACY_CLAIM_RULE));
});

test("default adapter registry binds implemented open-source adapters only", () => {
  const registry = createDefaultAdapterRegistry();
  const desc = registry.describe();
  for (const id of ["rdkit", "scipy", "sympy", "z3", "pyscf", "autodock-vina", "openbabel"]) {
    assert.ok(registry.has(id), "default registry has local adapter " + id);
    assert.ok(CORE_ADAPTER_IDS.includes(id));
  }
  assert.strictEqual(desc.count, CORE_ADAPTER_IDS.length);
  for (const id of ["gromacs", "orca", "openfoam", "qiskit", "lean4"]) {
    assert.strictEqual(registry.has(id), false, "unimplemented tool stays declared-only: " + id);
  }
  assert.ok(registry.get("rdkit").describe().hasProbe);
  assert.ok(registry.get("scipy").probe);
  assert.ok(registry.get("autodock-vina").stages.includes("docking"));
  assert.ok(registry.get("openbabel").stages.includes("ingest"));
});

test("adapter probes report availability honestly and missing dependencies never silently fall back", async () => {
  const registry = createDefaultAdapterRegistry();
  const probes = await probeAdapterRegistry(registry);
  assert.strictEqual(probes.length, CORE_ADAPTER_IDS.length);
  for (const p of probes) {
    assert.ok(p.engineId && Array.isArray(p.stages));
    assert.strictEqual(typeof p.available, "boolean");
    if (!p.available) assert.ok(p.error || p.hint, p.engineId + " unavailable probe gives a reason");
    if (p.available) assert.ok(p.version, p.engineId + " available probe reports a version");
  }

  // Missing interpreter is loud, never falls back to the in-repo surrogate.
  await assert.rejects(
    () => registry.get("rdkit").call({ smilesList: ["C"] }, { python: "__no_such_python_binary__" }),
    (err) => err instanceof AdapterError && err.code === "PYTHON_UNAVAILABLE" && /AE_PYTHON/.test(err.hint ?? ""),
  );

  // Binary adapters fail with clear install hints when their executable is absent.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "infinity-ae-adapter-"));
  try {
    const receptor = path.join(tmp, "receptor.pdbqt");
    const ligand = path.join(tmp, "ligand.pdbqt");
    const out = path.join(tmp, "docked.pdbqt");
    fs.writeFileSync(receptor, "REMARK test receptor\n");
    fs.writeFileSync(ligand, "REMARK test ligand\n");
    await assert.rejects(
      () => runVinaDocking({
        receptorPath: receptor, ligandPath: ligand, outPath: out,
        center: [0, 0, 0], size: [10, 10, 10],
      }, { command: "__no_such_vina__" }),
      (err) => err instanceof AdapterError && err.code === "ENGINE_UNAVAILABLE" && /AutoDock Vina/.test(err.message) && /official open-source/.test(err.hint ?? ""),
    );
    await assert.rejects(
      () => runVinaDocking({ receptorPath: receptor, ligandPath: ligand, outPath: out, center: [0, 0], size: [10, 10, 10] }),
      (err) => err instanceof AdapterError && err.code === "INVALID_PAYLOAD",
    );
    await assert.rejects(
      () => runVinaDocking({ receptorPath: path.join(tmp, "absent.pdbqt"), ligandPath: ligand, outPath: out, center: [0, 0, 0], size: [10, 10, 10] }),
      (err) => err instanceof AdapterError && err.code === "FILE_NOT_FOUND",
    );
    await assert.rejects(
      () => openbabelConvert({ smiles: "c1ccccc1", outPath: path.join(tmp, "benzene.sdf") }, { command: "__no_such_obabel__" }),
      (err) => err instanceof AdapterError && err.code === "ENGINE_UNAVAILABLE" && /Open Babel/.test(err.message) && /openbabel\.org/.test(err.hint ?? ""),
    );
    await assert.rejects(
      () => openbabelConvert({ outPath: path.join(tmp, "nothing.sdf") }),
      (err) => err instanceof AdapterError && err.code === "INVALID_PAYLOAD",
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("SciPy ODE adapter independently reproduces the analytic oral PK curve", async () => {
  const probes = await probeAdapterRegistry(createDefaultAdapterRegistry());
  const scipyProbe = probes.find((p) => p.engineId === "scipy");
  if (!scipyProbe.available) {
    assert.ok(/pip install numpy scipy/.test(scipyProbe.hint ?? scipyProbe.error ?? ""));
    await assert.rejects(
      () => scipyOralPK({}),
      (err) => err instanceof AdapterError && /SciPy|NumPy|Python/.test(err.message),
    );
    return;
  }
  const domain = getDomainPack("human-malaria");
  const contract = buildTargetContract({ domain });
  const regimen = buildRegimen(contract, domain);
  const mol = selectLibrary(domain).find((m) => m.id === "cipargamin");
  const admet = predictADMET(mol, domain, { seed: 1 });
  const curve = buildFreeCurve(admet, regimen, { weightKg: 70 });
  const out = await scipyOralPK({
    isIV: regimen.isIV,
    doseAmountMg: regimen.doseMgPerKg * 70,
    scheduleHours: regimen.scheduleHours,
    kaPerH: regimen.kaPerH,
    kePerH: curve.ke,
    vdL: admet.distribution.volumeDistributionLkg * 70,
    F: curve.F,
    freeFraction: curve.freeFraction,
    horizonHours: 168,
  });
  assert.strictEqual(out.hourlyFree.length, 169);
  assert.ok(/SciPy/.test(out.method) && /solve_ivp/.test(out.method));
  const jsSlice = curve.hourly.slice(0, 169);
  let maxAbs = 0;
  let jsAuc = 0;
  for (let i = 0; i <= 168; i++) {
    maxAbs = Math.max(maxAbs, Math.abs(out.hourlyFree[i] - jsSlice[i]));
    if (i > 0) jsAuc += 0.5 * (jsSlice[i] + jsSlice[i - 1]);
  }
  const jsCmax = Math.max(...jsSlice);
  assert.ok(maxAbs < Math.max(1e-5, jsCmax * 1e-5), "ODE curve matches analytic curve, maxAbs=" + maxAbs);
  assert.ok(Math.abs(out.cmaxFreeMgL - jsCmax) / jsCmax < 1e-4, "Cmax matches");
  assert.ok(Math.abs(out.aucFreeMgLh - jsAuc) / jsAuc < 1e-4, "AUC matches");
});

test("RDKit, SymPy, Z3 and PySCF adapters execute real open-source engines when installed", async () => {
  const registry = createDefaultAdapterRegistry();
  const probes = await probeAdapterRegistry(registry);
  const status = Object.fromEntries(probes.map((p) => [p.engineId, p]));

  // RDKit: real descriptors / sanitisation of legitimate reference molecules.
  if (status.rdkit.available) {
    const out = await rdkitDescriptors([
      "CCN(CC)CCCC(C)NC1=C2C=CC(=CC2=NC=C1)Cl",
      "c1ccccc1",
      "definitely-not-a-smiles",
    ]);
    assert.strictEqual(out.results.length, 3);
    assert.ok(/RDKit/.test(out.method));
    const chq = out.results[0];
    assert.strictEqual(chq.valid, true);
    assert.strictEqual(chq.formula, "C18H26ClN3");
    assert.ok(Math.abs(chq.descriptors.mw - 319.88) < 0.5, "chloroquine MW from RDKit: " + chq.descriptors.mw);
    assert.ok(chq.descriptors.logP > 2 && chq.descriptors.qed >= 0 && chq.descriptors.qed <= 1);
    assert.strictEqual(out.results[1].valid, true);
    assert.strictEqual(out.results[1].formula, "C6H6");
    assert.strictEqual(out.results[2].valid, false);
    const missing = await rdkitDescriptors([], { registry });
    assert.strictEqual(missing.results.length, 0);
  } else {
    assert.ok(/pip install rdkit/.test(status.rdkit.hint ?? status.rdkit.error ?? ""));
  }

  // SymPy: symbolic proof that the analytic PK solution satisfies its ODE.
  if (status.sympy.available) {
    const proof = await sympyVerifyPkAnalytic();
    assert.strictEqual(proof.verified, true);
    assert.strictEqual(proof.odeResidual, "0");
    assert.strictEqual(proof.initialCondition, "0");
    const identity = await registry.get("sympy").call({
      action: "check_identity", lhs: "(x + 1)^2", rhs: "x^2 + 2*x + 1",
    });
    assert.strictEqual(identity.verified, true);
    await assert.rejects(
      () => registry.get("sympy").call({ action: "check_identity", lhs: "__import__('os').system('echo no')", rhs: "0" }),
      (err) => err instanceof AdapterError && /restricted grammar/.test(err.message),
    );
    assert.strictEqual((await sympyVerifyPkAnalytic()).version, status.sympy.version);
  } else {
    assert.ok(/pip install sympy/.test(status.sympy.hint ?? status.sympy.error ?? ""));
  }

  // Z3: SMT feasibility and witness for integer dosing schedules.
  if (status.z3.available) {
    const sat = await z3ScheduleDosing({ horizonHours: 672, requiredDoses: 3, minSpacingHours: 24, maxDoses: 3 });
    assert.strictEqual(sat.feasible, true);
    assert.strictEqual(sat.solverStatus, "sat");
    assert.strictEqual(sat.scheduleHours.length, 3);
    assert.strictEqual(sat.scheduleHours[0], 0);
    for (let i = 1; i < sat.scheduleHours.length; i++) {
      assert.ok(sat.scheduleHours[i] - sat.scheduleHours[i - 1] >= 24, "doses respect minimum spacing");
      assert.ok(sat.scheduleHours[i] <= 672);
    }
    const unsat = await z3ScheduleDosing({ horizonHours: 48, requiredDoses: 5, minSpacingHours: 24, maxDoses: 5 });
    assert.strictEqual(unsat.feasible, false);
    assert.strictEqual(unsat.solverStatus, "unsat");
    assert.deepStrictEqual(unsat.scheduleHours, []);
    const tooMany = await z3ScheduleDosing({ horizonHours: 672, requiredDoses: 4, minSpacingHours: 24, maxDoses: 2 });
    assert.strictEqual(tooMany.feasible, false);
    assert.ok(/exceeds maxDoses/.test(tooMany.reason));
  } else {
    assert.ok(/pip install z3-solver/.test(status.z3.hint ?? status.z3.error ?? ""));
  }

  // PySCF: real Hartree-Fock energy for H2/STO-3G at 0.74 A (~ -1.1167 Hartree;
  // the commonly quoted -1.137 is the FCI/STO-3G correlation energy).
  if (status.pyscf.available) {
    const h2 = await pyscfHartreeFock({
      atoms: [
        { symbol: "H", x: 0, y: 0, z: 0 },
        { symbol: "H", x: 0, y: 0, z: 0.74 },
      ],
      charge: 0, spin: 0, basis: "sto-3g",
    });
    assert.strictEqual(h2.converged, true);
    assert.strictEqual(h2.method, "RHF/sto-3g");
    assert.ok(Math.abs(h2.eHartree - (-1.1167)) < 0.005, "H2 RHF/STO-3G energy: " + h2.eHartree);
    assert.ok(h2.nBas >= 2 && h2.nElectrons === 2);
    assert.ok(/PySCF/.test(h2.source));
    await assert.rejects(
      () => pyscfHartreeFock({ atoms: [{ symbol: "Xx", x: 0, y: 0, z: 0 }] }),
      (err) => err instanceof AdapterError && /element not allowed/.test(err.message),
    );
  } else {
    assert.ok(/pip install pyscf/.test(status.pyscf.hint ?? status.pyscf.error ?? ""));
  }
});

test("Open Babel adapter performs a real local format conversion when installed", async () => {
  const registry = createDefaultAdapterRegistry();
  const probes = await probeAdapterRegistry(registry);
  const obabel = probes.find((p) => p.engineId === "openbabel");
  if (!obabel.available) {
    assert.ok(/openbabel-wheel|openbabel\.org|AE_OBABEL/.test(obabel.hint ?? obabel.error ?? ""));
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "infinity-ae-obabel-"));
  try {
    const outPath = path.join(tmp, "benzene.sdf");
    const out = await openbabelConvert({ smiles: "c1ccccc1", outPath, gen3d: false });
    assert.ok(/Open Babel/.test(out.method));
    assert.strictEqual(out.outExists, true);
    const sdf = fs.readFileSync(outPath, "utf8");
    assert.ok(sdf.includes("V2000"), "SDF is a molfile with V2000 counts line");
    assert.ok((sdf.match(/^\s+-?\d+\.\d+\s+-?\d+\.\d+\s+-?\d+\.\d+\s+[A-Z][a-z]?/gm) ?? []).length >= 6, "benzene has 6 heavy atoms");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("digital-twin LOD ladder is evidence-capped and public data cannot claim LOD 500", () => {
  assert.deepStrictEqual(LOD_LEVELS.map((l) => l.level), [100, 200, 300, 350, 400, 500]);
  for (const level of LOD_LEVELS) {
    assert.ok(level.label && level.description && level.quantityAccuracy);
    for (const tier of level.requiredEvidence) assert.ok(EVIDENCE_TIERS[tier], level.level + " names a real evidence tier");
  }
  assert.ok(FAIRNESS_RULES.some((r) => /weakest evidence tier/.test(r)));
  assert.ok(/not the physical asset/.test(TWIN_HARD_LIMIT));

  const publicBurj = buildDigitalTwin("burj-khalifa", { lod: 500 });
  assert.strictEqual(publicBurj.requestedLod, 500);
  assert.ok(publicBurj.achievedLod < 500, "public facts cannot reach LOD 500");
  assert.ok(publicBurj.achievedLod <= publicBurj.lodCap);
  assert.ok(publicBurj.achievedLod <= 200, "public-data twin is capped at schematic level");
  assert.ok(publicBurj.limitingComponents.length > 0);
  assert.ok(publicBurj.warnings.some((w) => /capped at LOD/.test(w)));
  assert.strictEqual(publicBurj.dataQuality.verifiedMassFraction, 0);
  assert.ok(publicBurj.dataQuality.estimatedMassFraction > 0);
  assert.strictEqual(publicBurj.fairness.exactCountsClaimed, false);
  assert.strictEqual(publicBurj.fairness.rangesReported, true);
  assert.strictEqual(publicBurj.checks.ok, true);
  assert.ok(publicBurj.totals.massKg > 0);
  assert.ok(publicBurj.totals.massRangeKg[0] <= publicBurj.totals.massKg);
  assert.ok(publicBurj.totals.massKg <= publicBurj.totals.massRangeKg[1]);

  // A caller who actually has as-built/fabrication records can upgrade the
  // same pack; the model does not fabricate that provenance itself.
  const overrides = DIGITAL_TWIN_PACKS["burj-khalifa"].components.map((l) => ({
    componentId: l.componentId,
    count: l.count ?? (l.countRange[0] + l.countRange[1]) / 2,
    evidenceTier: "as-built-verified",
    source: { institution: "Site as-built survey (test fixture)", type: "as-built" },
  }));
  const verifiedBurj = buildDigitalTwin("burj-khalifa", { lod: 500, verifiedData: overrides });
  assert.strictEqual(verifiedBurj.achievedLod, 500);
  assert.strictEqual(verifiedBurj.dataQuality.verifiedMassFraction, 1);
  assert.strictEqual(verifiedBurj.checks.ok, true);
  assert.strictEqual(verifiedBurj.fairness.exactCountsClaimed, true);

  assert.throws(() => buildDigitalTwin("not-a-twin"), /unknown digital-twin pack/);
  assert.throws(() => buildDigitalTwin("burj-khalifa", { lod: 250 }), /unsupported LOD/);
  assert.throws(() => buildDigitalTwin("burj-khalifa", { verifiedData: [
    { componentId: "steel-column", count: 1, evidenceTier: "as-built-verified" },
  ] }), /requires a source/);
  assert.throws(() => buildDigitalTwin("burj-khalifa", { verifiedData: [
    { componentId: "steel-column", count: 1, evidenceTier: "not-a-tier", source: "x" },
  ] }), /unknown evidenceTier/);
  assert.throws(() => buildDigitalTwin("burj-khalifa", { verifiedData: [
    { componentId: "steel-column", count: 1, evidenceTier: "as-built-verified", source: "x" },
    { componentId: "steel-column", count: 2, evidenceTier: "as-built-verified", source: "x" },
  ] }), /duplicate verifiedData/);
});

test("digital-twin packs are reusable, deterministic and fair about uncertainty", () => {
  assert.deepStrictEqual(listTwinPacks().map((p) => p.id).sort(), Object.keys(DIGITAL_TWIN_PACKS).sort());
  for (const id of Object.keys(DIGITAL_TWIN_PACKS)) {
    const a = buildDigitalTwin(id, { lod: 300 });
    const b = buildDigitalTwin(id, { lod: 300 });
    assert.strictEqual(JSON.stringify(a), JSON.stringify(b), id + " is deterministic");
    assert.ok(a.achievedLod <= 300 && a.achievedLod >= 100);
    assert.ok(a.totals.massKg > 0);
    assert.ok(a.totals.costUSD > 0 && a.totals.carbonKg > 0);
    assert.ok(a.dataQuality.score >= 0 && a.dataQuality.score <= 1);
    assert.ok(["A", "B", "C", "D"].includes(a.dataQuality.grade));
    assert.strictEqual(a.checks.ok, true, id + " passes fairness/LOD checks");
    assert.strictEqual(a.hardLimit, TWIN_HARD_LIMIT);
    assert.ok(a.components.every((c) => COMPONENT_LIBRARY[c.componentId]));
    assert.ok(a.components.every((c) => c.achievedLod <= c.maxLod));
    assert.ok(a.components.every((c) => c.hasProvenance));
    const report = twinReport(a);
    assert.strictEqual(report.id, id);
    assert.ok(report.massTonnes > 0 && report.dataQuality.score >= 0);
  }
  assert.strictEqual(DIGITAL_TWIN_PACKS["nuclear-pwr"].defaultEvidenceTier, "estimate");
  assert.ok(/Generic/.test(DIGITAL_TWIN_PACKS["nuclear-pwr"].label));
  assert.strictEqual(DIGITAL_TWIN_PACKS["digital-grotesque-ii"].complexity.algorithmicSurfaces, 1.3e9);
});

test("cross-asset reuse plans recover material without claiming structural equivalence", () => {
  const plan = reusePlan("burj-khalifa", "seawise-giant");
  assert.ok(plan.matches.length > 0);
  assert.ok(plan.recoveredMassKg > 0 && plan.recoveredMassTonnes > 0);
  assert.ok(plan.carbonSavedKg > 0);
  assert.ok(plan.matches.some((m) => m.mode === "recycle"));
  assert.strictEqual(plan.engineeringEquivalence, false);
  assert.ok(/not structural equivalence/i.test(plan.note));
  assert.ok(/Recovered/.test(plan.summary));
  for (const m of plan.matches) {
    assert.ok(m.allocatedMassKg > 0 && m.recoveredMassKg > 0 && m.recoveredMassKg <= m.allocatedMassKg);
    assert.ok(m.lossMassKg >= 0 && m.carbonSavedKg >= 0);
  }
  assert.ok(plan.unmatchedSourceMassKg >= 0 && plan.unmatchedTargetDemandKg >= 0);

  const cmp = compareTwins("burj-khalifa", "seawise-giant");
  assert.ok(cmp.delta.massTonnes !== 0);
  assert.ok(cmp.a.achievedLod >= 100 && cmp.b.achievedLod >= 100);
  assert.ok(Array.isArray(cmp.sharedComponents));

  const svg = renderTwinSvg(buildDigitalTwin("burj-khalifa", { lod: 500 }));
  assert.ok(svg.includes("Digital Twin / BIM Evidence"));
  assert.ok(svg.includes("LOD 500"));
  assert.ok(svg.includes("Fairness"));
  assert.ok(svg.includes("not the physical asset"));
  assert.ok(!/NaN|undefined/.test(svg));
});

test("public API exports the simulation phase; no old curriculum attribution in simulation sources", () => {
  for (const k of [
    "DOMAIN_PACKS", "buildTargetContract", "ingestMultiModal", "generateMolecules", "reactionChecks",
    "dockMolecule", "runMolecularDynamics", "predictADMET", "simulatePKPD", "modelCombination",
    "runVirtualTrial", "proposeWetLabExperiments", "ingestWetLabResults", "simulateRound",
    "ENGINE_CATALOG", "defineEngineAdapter", "createEngineRegistry", "invokeEngine",
    "selectEnginesForStage", "benchmarkProtocol", "engineReport",
    "CORE_ADAPTERS", "CORE_ADAPTER_IDS", "createDefaultAdapterRegistry", "probeAdapterRegistry",
    "rdkitDescriptors", "scipyOralPK", "sympyVerifyPkAnalytic", "z3ScheduleDosing",
    "pyscfHartreeFock", "runVinaDocking", "openbabelConvert", "AdapterError",
    "LOD_LEVELS", "EVIDENCE_TIERS", "COMPONENT_LIBRARY", "DIGITAL_TWIN_PACKS",
    "listTwinPacks", "buildDigitalTwin", "checkDigitalTwin", "twinReport",
    "reusePlan", "compareTwins", "renderTwinSvg", "TWIN_HARD_LIMIT",
  ]) {
    assert.ok(k in publicApi, "index exports " + k);
  }
  const dir = new URL("../src/sim/", import.meta.url);
  let all = "";
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".js")) continue;
    all += fs.readFileSync(new URL(f, dir), "utf8");
  }
  assert.ok(all.length > 50000, "simulation sources present");
  assert.ok(!/nigerian/i.test(all), "no Nigerian curriculum attribution in simulation sources");
  assert.ok(!/neural network is used|we use a neural/i.test(all) || /not a neural|no opaque neural/i.test(all));
  assert.ok(/human-in-the-loop|human approval|humanInTheLoop/i.test(all), "human-in-the-loop documented in code");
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
