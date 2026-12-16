// Test: the Infinity Æ architecture — discovery, curiosity, 7-world
// population simulation, contribution, and the always-active excellence cycle.
// Run: node test/invariants.test.js

import assert from "node:assert";
import { runRound } from "../src/discovery-engine.js";
import { curiosityProfile, curiosityPull } from "../src/curiosity.js";
import { invariants } from "../src/invariants.js";
import { buildWorldCopy, simulateOnWorld, WORLD_COPIES } from "../src/population.js";
import { buildCharacter, realizedCure, MATTER_STATES, GENES, GEOLOGY } from "../src/character.js";
import { verifyAll } from "../src/verification.js";

let pass = 0;
let fail = 0;
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

console.log("");
console.log("Infinity Æ architecture tests");
console.log("");

// 1. The Æ discovers problems BY ITSELF (nobody hands it a task list).
test("the Æ discovers problems itself (no external tasking)", async () => {
  const out = await runRound({ round: 0, populationN: 100, workTopN: 0 });
  assert.ok(out.surveyed > 0, "must survey discovered problems");
  assert.ok(out.pursued.length > 0, "must pursue at least one");
});

// 2. Positive-correlation rule: merely-hard dead ends are shelved.
test("positive correlation: dead ends are shelved, not pursued", async () => {
  const out = await runRound({ round: 0, populationN: 100, workTopN: 0 });
  const shelved = out.shelved.map((p) => p.id);
  assert.ok(shelved.some((id) => id.includes("pvs-np")), "P vs NP should be shelved");
  assert.ok(shelved.some((id) => id.includes("twin-primes")), "twin-primes should be shelved");
  assert.ok(
    out.pursued.every((p) => (p.scores?.advanceability ?? 0) >= 0.5),
    "all pursued problems must be advanceable"
  );
});

// 3. Curiosity pull is positive-correlated with advanceability.
test("curiosity pull correlates with advanceability (positive)", () => {
  const profile = curiosityProfile();
  const good = { scores: { advanceability: 0.9, impact: 0.9, curiosity: 0.8 } };
  const dead = { scores: { advanceability: 0.1, impact: 0.9, curiosity: 0.8 } };
  assert.ok(
    curiosityPull(good, profile) > curiosityPull(dead, profile),
    "advanceable must pull harder than a dead end"
  );
});

// 4. Characters are real-world: they carry genes, behavior, geology, matter.
test("characters carry real-world qualities (genes, geology, matter, etc.)", () => {
  let s = 42;
  const rng = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const ch = buildCharacter(0, rng);
  assert.ok(GENES.includes(ch.gene), "gene must be from the known pool");
  assert.ok(GEOLOGY.some((g) => g.id === ch.geology), "geology must be real");
  assert.ok(ch.matter && ch.matter.dim >= 3, "matter state must be 3D or above");
  assert.ok(ch.susceptibility >= 0 && ch.susceptibility <= 1, "susceptibility in [0,1]");
  assert.ok(ch.age && ch.behavior && ch.comorbidity, "age/behavior/comorbidity present");
});

// 5. A simulation runs on 7 copies of the world (the "copy the world 7 times" rule).
test("simulation runs on 7 world-copies (copy the world 7 times)", () => {
  const res = simulateOnWorld(() => 0.99, 200, {});
  assert.strictEqual(res.copies.length, 7, "must be 7 world-copies");
  assert.strictEqual(res.modelsTested, 200 * 7, "total = 7 copies x N");
  assert.ok(res.realWorldEstimate.realPopulation === 8.33e9, "extrapolates to 8.33B");
});

// 6. A result is only trusted if consistent across all 7 copies.
test("a result must be consistent across all 7 copies to verify", () => {
  const good = simulateOnWorld(() => 0.999, 300, {});
  assert.ok(good.consistentAcrossCopies, "a uniform mechanism is consistent across copies");
  const problem = { fidelity: 0.999, criteria: [{ name: "cure", target: 0.9 }], minModels: 1000 };
  const cand = { id: "x", result: { accuracy: 0.99, cost: 0.3, score: 0.99 / 1.3, world: good } };
  const { verified } = verifyAll(problem, [cand]);
  assert.strictEqual(verified.length, 1, "consistent 7-copy result must verify");
});

// 7. Failed simulations are excluded; the Æ focuses on promising ones.
test("failed ideas are excluded; the Æ focuses on promising ones", async () => {
  const out = await runRound({ round: 0, populationN: 300, workTopN: 1, cycles: 2 });
  const worked = out.worked[0];
  assert.ok(Array.isArray(worked.excluded), "excluded list must exist");
  assert.ok(worked.accuracy >= 0, "a result was produced");
});

// 8. A hard invariant failure rejects the candidate (independent verification).
test("hard invariant failure rejects the candidate", () => {
  const problem = { fidelity: 0.999, criteria: [{ target: 0.9 }] };
  const candidate = { id: "weak", result: { accuracy: 0.5, cost: 0, score: 0.5 } };
  const { rejected, verified } = verifyAll(problem, [candidate]);
  assert.strictEqual(verified.length, 0);
  assert.strictEqual(rejected.length, 1);
});

// 9. Human contribution: the Æ helps make a dream possible (idea stays the human's).
test("human contribution is worked by the Æ (idea stays the human's)", async () => {
  const out = await runRound({
    round: 0,
    populationN: 300,
    workTopN: 0,
    contributedIdea: { id: "aetheric-computers", text: "compute in the aetheric field" },
  });
  const contrib = out.worked.find((w) => w.contribution);
  assert.ok(contrib, "a contribution result must exist");
  assert.strictEqual(contrib.id, "aetheric-computers", "the Æ works the human's idea id");
});

// 10. The Æ is always active: every round re-surveys (never a terminal state).
test("always active: every round re-surveys for new problems", async () => {
  const r0 = await runRound({ round: 0, populationN: 100, workTopN: 0 });
  const r1 = await runRound({ round: 1, populationN: 100, workTopN: 0 });
  assert.ok(r0.nextActions.some((a) => a.action === "re-survey"), "round 0 plans re-survey");
  assert.ok(r1.surveyed > 0, "round 1 still surveys - the Æ never stops");
  const newOnes = r1.ranked.filter((x) => !r0.ranked.find((y) => y.id === x.id));
  assert.ok(newOnes.length > 0, "a new round must surface new discovered problems");
});

// 11. Matter-state coverage: the simulation tests 3D-and-above states.
test("simulation covers the 3D-and-above matter-state space", () => {
  const res = simulateOnWorld(() => 0.99, 100, {});
  assert.strictEqual(res.matterStatesTested, MATTER_STATES.length, "tests all matter states");
  assert.ok(MATTER_STATES.some((m) => m.dim > 3), "includes 3D-and-above states");
});

// 12. Score is internally consistent.
test("score is internally consistent (re-derived)", () => {
  const result = { accuracy: 0.8, cost: 0.5, score: 0.8 / 1.5 };
  assert.ok(invariants.internallyConsistent(result).passed);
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

console.log("");
console.log(pass + " passed, " + fail + " failed.");
console.log("");
process.exit(fail ? 1 : 0);
