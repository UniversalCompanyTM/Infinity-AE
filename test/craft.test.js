// Tests: Craft phase (malaria), chemistry/physics sourcing, infrastructure model.
// Run: node test/craft.test.js

import assert from "node:assert";
import * as chem from "../src/chemistry_data.js";
import * as phys from "../src/physics_data.js";
import {
  MALARIA, CRAFT_AXES, AXIS_ORDER, totalIdeas, totalIdeasLabel, totalIdeasString,
  ideaAt, explode, ideasFromBase, thinkDeeper, ingestThoughts, simulatorForIdea,
  targetStageValidity,
} from "../src/craft.js";
import { craftRound, monitorPopulation, enhanceIdea } from "../src/craft-engine.js";
import { planInfrastructure, minimumNodes, referenceBudgets, WORKLOAD } from "../src/infrastructure.js";
import { buildCharacter, MATTER_STATES } from "../src/character.js";

let pass = 0, fail = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

console.log("\nInfinity Æ craft + infrastructure tests\n");

// ---- sourcing ---------------------------------------------------------------
test("chemistry loads and is sourced from MIT/Oxford/Cambridge/Harvard (not a Nigerian curriculum)", () => {
  const d = chem.default;
  assert.ok(d && Object.keys(d).length >= 18, "18 chemistry namespaces must load");
  assert.ok(d.ATOM_AND_PERIODIC_TABLE && d.ORGANIC_CHEMISTRY_II && d.ELECTROCHEMISTRY, "core chemistry topics present");
  const raw = JSON.stringify(d).toLowerCase();
  assert.ok(!raw.includes("nigerian"), "no Nigerian curriculum attribution anywhere");
});

test("chemistry and physics header attributions cite global institutions", async () => {
  const fs = await import("node:fs");
  const c = fs.readFileSync(new URL("../src/chemistry_data.js", import.meta.url), "utf8");
  const p = fs.readFileSync(new URL("../src/physics_data.js", import.meta.url), "utf8");
  for (const src of [c, p]) {
    const head = src.slice(0, 900);
    assert.ok(/MIT/.test(head) && /Oxford/.test(head) && /Cambridge/.test(head) && /Harvard/.test(head), "header cites MIT, Oxford, Cambridge, Harvard");
    assert.ok(!/Nigerian/i.test(src), "no Nigerian curriculum reference");
  }
  assert.ok(phys.default && Object.keys(phys.default).length >= 20, "physics namespaces load");
});

// ---- base -------------------------------------------------------------------
test("malaria base surveys the recorded history and treatment timeline", () => {
  assert.ok(MALARIA.thoughts.length >= 30, "at least 30 recorded human/AI thoughts");
  const t = MALARIA.treatmentTimeline.map((x) => x.compound).join(" | ");
  for (const k of ["Qinghao", "Cinchona", "Quinine", "Chloroquine", "SP", "Artemisinin", "ACTs"]) {
    assert.ok(t.includes(k), "timeline includes " + k);
  }
  const h = MALARIA.history.map((x) => x.era).join(" | ");
  assert.ok(/2700 BCE/.test(h) && /1880/.test(h) && /1897/.test(h) && /1898/.test(h) && /1948/.test(h), "history milestones present");
});

test("ingestThoughts extends the base (always learning)", () => {
  const p = ingestThoughts(MALARIA, [{ id: "T99", thread: "new thread", thought: "new surveyed thought" }]);
  assert.strictEqual(p.thoughts.length, MALARIA.thoughts.length + 1);
  assert.ok(p.thoughts.some((t) => t.id === "T99"));
});

// ---- unbounded idea space ---------------------------------------------------
test("craft space is unbounded-scale: quintillions of distinct designs from a grammar", () => {
  const n = totalIdeas();
  assert.ok(n > 10n ** 18n, "space exceeds a quintillion (1e18)");
  assert.ok(/quintillion/.test(totalIdeasLabel()), "label names quintillions");
  assert.strictEqual(totalIdeasString(), n.toString());
  // product of axis cardinalities equals total
  let prod = 1n;
  for (const k of AXIS_ORDER) prod *= BigInt(CRAFT_AXES[k].length);
  assert.strictEqual(prod, n, "count is exactly the mixed-radix product");
});

test("ideaAt decodes any design lazily (no materialisation) and is deterministic", () => {
  const big = 123456789012345678n; // deep inside the space
  const a = ideaAt(big);
  const b = ideaAt(big);
  assert.strictEqual(a.id, b.id);
  assert.strictEqual(a.hypothesis, b.hypothesis);
  assert.ok(a.components.stage && a.components.modality && a.components.target && a.components.resistance && a.components.parasite);
  assert.ok(a.potential >= 0 && a.potential <= 1);
  const c = ideaAt(big + 1n);
  assert.notStrictEqual(a.hypothesis, c.hypothesis, "neighbouring indices are different designs");
  assert.throws(() => ideaAt(totalIdeas()), /out of range/);
});

test("explode samples distinct designs and anchors to base thoughts", () => {
  const ex = explode(MALARIA, { count: 48, round: 0 });
  assert.strictEqual(ex.ideas.length, 48);
  assert.strictEqual(new Set(ex.ideas.map((i) => i.id)).size, 48, "sampled ideas are distinct");
  const anchored = ideasFromBase(MALARIA);
  assert.strictEqual(anchored.length, MALARIA.thoughts.length);
  assert.ok(anchored.every((i) => i.anchoredThought));
});

// ---- deeper reasoning -------------------------------------------------------
test("thinkDeeper reasons in layers and refines promise", () => {
  const idea = ideaAt(123456789012345678n);
  const shallow = thinkDeeper(idea, { depth: 2 });
  const deep = thinkDeeper(idea, { depth: 8 });
  assert.strictEqual(shallow.layers.length, 2);
  assert.strictEqual(deep.layers.length, 8);
  assert.strictEqual(deep.depth, 8);
  assert.ok(deep.layers.every((l) => l.question && l.finding && typeof l.delta === "number"));
  assert.ok(deep.reasoningConfidence >= shallow.reasoningConfidence, "more depth -> more confidence in the reasoning");
  assert.ok(deep.refinedPotential >= 0 && deep.refinedPotential <= 1);
  const keys = deep.layers.map((l) => l.key);
  assert.deepStrictEqual(keys, ["mechanism", "priorArt", "resistance", "delivery", "safety", "measurement", "scale", "killCriteria"]);
});

test("target-stage biological validity is checked", () => {
  assert.ok(targetStageValidity("blood-schizont", "PfATP4") > targetStageValidity("blood-schizont", "doublesex"));
  assert.ok(targetStageValidity("multi-stage", "CSP") > 0.9);
});

// ---- simulation + verification ---------------------------------------------
test("crafted idea simulator is bounded and population-realistic", () => {
  const idea = thinkDeeper(ideaAt(123456789012345678n), { depth: 8 });
  const sim = simulatorForIdea(idea)({ problem: MALARIA });
  assert.ok(sim.accuracy >= 0 && sim.accuracy <= 1);
  assert.ok(sim.cost > 0 && sim.cost < 1);
  let s = 7;
  const rng = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 20; i++) {
    const ch = buildCharacter(i, rng);
    for (const m of MATTER_STATES) {
      const v = sim.mechanism(ch, m);
      assert.ok(v >= 0 && v <= 1, "realized efficacy in [0,1]");
    }
  }
});

test("monitorPopulation reports per-character and per-climate outcomes", () => {
  const mon = monitorPopulation(() => 0.95, 100, 42);
  assert.strictEqual(mon.charactersMonitored, 100);
  assert.ok(mon.meanByCharacter > 0.9);
  assert.ok(Object.keys(mon.byClimate).length > 0);
  assert.ok(Object.keys(mon.byEnvironment).length > 0);
});

test("craftRound runs the excellence cycle and verifies on 7 world-copies", async () => {
  const out = await craftRound(MALARIA, { sampleSize: 48, deepenTop: 6, maxDepth: 8, populationN: 200, cycles: 1, round: 0 });
  assert.ok(out.base.thoughts >= 30);
  assert.ok(BigInt(out.explosion.totalIdeas) > 10n ** 18n);
  assert.strictEqual(out.explosion.sampledThisRound, 48);
  assert.strictEqual(out.deepened.length, 6);
  assert.ok(out.deepened.every((d) => d.layers.length === 8));
  assert.ok(out.verified.length > 0, "at least one crafted design must verify");
  assert.ok(out.best, "a best design exists");
  assert.strictEqual(out.best.consistentAcrossCopies, true, "verified result consistent across all 7 copies");
  assert.strictEqual(out.best.charactersPerCopy, 200);
  assert.strictEqual(out.evidence.summary.worldCopies, 7);
  assert.strictEqual(out.evidence.summary.modelsPerCopy, 200);
  assert.ok(out.evidence.summary.meanCureRate >= 0.9, "best design has high mean cure: " + out.evidence.summary.meanCureRate);
  assert.ok(out.best.accuracy >= 0.9, "best accuracy >= primary criterion 0.9, got " + out.best.accuracy);
  assert.ok(out.best.monitored && Object.keys(out.best.monitored.byClimate).length > 0);
  assert.ok(out.evidence.svg.startsWith("<?xml"), "evidence SVG chart produced");
  assert.ok(out.excluded.length === out.rejected.length);
  assert.ok(out.enhanced && out.enhanced.id.startsWith("enhanced:"));
  assert.ok(out.nextActions.some((a) => a.action === "re-survey"), "always active");
  assert.strictEqual(out.stillActive, true);
  assert.ok(out.logs.some((l) => l.stage === "EXPLODE"));
  assert.ok(out.logs.some((l) => l.stage === "THINK-DEEPER"));
  assert.ok(out.logs.some((l) => l.stage === "SIMULATE"));
  assert.ok(out.logs.some((l) => l.stage === "VERIFY"));
  assert.ok(out.logs.some((l) => l.stage === "ENHANCE"));
});

test("enhanceIdea strengthens the best design for the next cycle", () => {
  const idea = thinkDeeper(ideaAt(5), { depth: 8 });
  const e = enhanceIdea({ idea, id: idea.id });
  assert.ok(e.id.startsWith("enhanced:"));
  assert.ok(e.refinedPotential >= idea.refinedPotential);
  assert.ok(e.hypothesis.includes("enhanced("));
});

// ---- infrastructure ---------------------------------------------------------
test("billion thinking steps fit ordinary hardware without stress", () => {
  const p = planInfrastructure({ thoughts: 1e9, characters: 7 * 1e6, nodes: 1 });
  assert.strictEqual(p.withinLimits, true, "plan within limits");
  assert.strictEqual(p.stressed, false);
  assert.ok(p.node.utilization <= 0.6, "utilization capped at 60%");
  assert.ok(p.thermal.estimatedJunctionC <= p.thermal.junctionLimitC, "junction below limit");
  assert.ok(p.thermal.junctionHeadroomC >= 25, "large thermal headroom");
  assert.ok(p.energy.totalKwh < 1, "billion thoughts cost < 1 kWh, got " + p.energy.totalKwh);
  assert.ok(p.energy.costUsd < 0.5);
  assert.ok(p.work.thinkingSeconds < 600, "billion steps on one ordinary node in under 10 minutes");
  assert.ok(p.storage.workingSetPerNodeGb < 5, "small resident working set");
});

test("infrastructure energy arithmetic is internally consistent", () => {
  const p = planInfrastructure({ thoughts: 1e9, characters: 7 * 1e6, nodes: 1 });
  const expected = p.node.activePowerW * 1 * p.work.elapsedSeconds * p.energy.pue / 3.6e6;
  assert.ok(Math.abs(expected - p.energy.totalKwh) < 1e-6, "kWh equals W × s × PUE");
  const btu = p.thermal.facilityHeatW * 3.412142;
  assert.ok(Math.abs(btu - p.thermal.heatBtuPerHour) < 2);
});

test("reference budgets: 7 copies of the 8.33B world and a trillion thoughts fit a small cluster", () => {
  const b = referenceBudgets();
  for (const [name, plan] of [["billion", b.billionThoughts], ["trillion", b.trillionThoughts], ["sevenWorlds", b.sevenWorlds]]) {
    assert.strictEqual(plan.withinLimits, true, name + " plan must be within limits");
    assert.ok(plan.node.utilization <= 0.6);
    assert.ok(plan.thermal.estimatedJunctionC < plan.thermal.junctionLimitC);
  }
  assert.ok(b.sevenWorlds.energy.totalKwh < 20, "simulating 7 × 8.33B characters costs < 20 kWh, got " + b.sevenWorlds.energy.totalKwh);
  assert.ok(b.billionThoughts.energy.nanoJoulesPerThought > 0);
});

test("minimumNodes scales node count until limits are met", () => {
  const p = minimumNodes({ thoughts: 1e12, characters: 7 * 1e9 });
  assert.ok(p.withinLimits);
  assert.ok(p.inputs.nodes >= 1);
});

for (const t of tests) {
  try {
    await t.fn();
    console.log("  PASS  " + t.name);
    pass++;
  } catch (e) {
    console.log("  FAIL  " + t.name + ": " + e.message);
    fail++;
  }
}
console.log(`\n${pass} passed, ${fail} failed.\n`);
process.exit(fail ? 1 : 0);
