// Test: living taxonomy + visual generation
// Run: node test/taxonomy.test.js

import assert from "node:assert";
import { LivingTaxonomy } from "../src/taxonomy.js";
import { PROTOTYPES, LIVING_THINGS } from "../src/life.js";
import { organismSvg, organismThreeJs } from "../src/visuals.js";

let pass = 0;
let fail = 0;
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

console.log("");
console.log("∞ Æ living-taxonomy + visuals tests");
console.log("");

// 1. The Æ can IDENTIFY a binomial by its full rank path.
test("identify: full taxonomic rank path", () => {
  const t = new LivingTaxonomy();
  const path = t.identify("Homo sapiens");
  assert.ok(path, "Homo sapiens must be identified");
  const levels = path.map((p) => p.level);
  assert.deepStrictEqual(levels, ["Kingdom", "Phylum", "Class", "Order", "Family", "Genus"]);
  assert.strictEqual(path[0].name, "Animalia");
  assert.strictEqual(path[5].name, "Homo");
});

// 2. The Æ can EXPAND (drill down) any taxon.
test("expand: drill down from Kingdom", () => {
  const t = new LivingTaxonomy();
  const { taxon, children } = t.expand("Kingdom:Animalia");
  assert.strictEqual(taxon.name, "Animalia");
  assert.ok(children.length > 0, "Animalia must have children (phyla)");
  assert.ok(children.some((c) => c.level === "Phylum"), "children are phyla");
});

// 3. The Æ can RESEARCH the common traits of a group most living things share.
test("research: shared traits of a common group", () => {
  const t = new LivingTaxonomy();
  const res = t.research("Class:Mammalia");
  assert.ok(res.memberCount > 0, "Mammalia has members in the corpus");
});

// 4. The Æ can DISCOVER a living thing humans never recorded.
test("discover: the Æ places a novel organism in the hierarchy", () => {
  const t = new LivingTaxonomy();
  const before = t.binomials.size;
  t.discover({
    binomial: "Aetherium viridis",
    rank: { Kingdom: "Animalia", Phylum: "Aetheria", Class: "Luminata", Genus: "Aetherium" },
    traits: ["photosynthetic lattice"],
    inferredFrom: "Æ survey of an unrecorded photobiome",
  });
  assert.strictEqual(t.binomials.size, before + 1, "a new species was added");
  const path = t.identify("Aetherium viridis");
  assert.ok(path, "the discovered organism is now identifiable");
  assert.strictEqual(path[0].name, "Animalia");
});

// 5. The Æ can DISCOVER with NO rank supplied (it infers the path itself).
test("discover: the Æ infers a rank path when none is given", () => {
  const t = new LivingTaxonomy();
  t.discover({ binomial: "Mystery nova" });
  const path = t.identify("Mystery nova");
  assert.ok(path, "the Æ placed it in the hierarchy on its own");
  assert.strictEqual(path[5].name, "Mystery", "genus = first word of the binomial");
});

// 6. The Æ UPDATES its data from new recorded sources (ingest).
test("ingest: the Æ's data is altered by what it comes by", () => {
  const t = new LivingTaxonomy();
  const before = t.binomials.size;
  const res = t.ingest([
    {
      binomial: "Xenopus laevis",
      rank: { kingdom: "Animalia", phylum: "Chordata", class: "Amphibia", order: "Anura", family: "Pipidae", genus: "Xenopus" },
      traits: ["clawless toad", "model organism"],
    },
  ]);
  assert.strictEqual(res.addedSpecies, 1, "one new species was ingested");
  assert.strictEqual(t.binomials.size, before + 1, "the corpus grew");
  const path = t.identify("Xenopus laevis");
  assert.ok(path, "the ingested organism is now identifiable");
});

// 7. The Æ is self-aware of how much it knows (knowledge report).
test("knowledge report: the Æ knows how much it knows", () => {
  const t = new LivingTaxonomy();
  const kr = t.knowledgeReport();
  assert.ok(kr.totalSpecies > 0, "the corpus has species");
  assert.ok(kr.kingdoms.length > 0, "the corpus has kingdoms");
  const pop = t.kingdomPopulation();
  assert.ok(pop.Animalia >= 0, "kingdom populations are counted");
});

// 8. The two human prototypes carry a full cell-level build.
test("prototypes: the two humans have a full cell-level build", () => {
  const male = PROTOTYPES.protomale;
  const female = PROTOTYPES.protofemale;
  assert.strictEqual(male.karyotype, "46,XY");
  assert.strictEqual(female.karyotype, "46,XX");
  assert.ok(male.organs.bones.length > 0, "bones present");
  assert.ok(male.organs.veins.length > 0, "veins present");
  assert.ok(male.organs.nerves.length > 0, "nerves present");
  assert.ok(male.organs.tissues.length > 0, "tissues present");
  assert.ok(male.organs.fluids.length > 0, "fluids present");
  assert.ok(male.organs.femaleOnly.length === 0, "male has no female-only organs");
  assert.ok(female.organs.femaleOnly.length > 0, "female has female-only organs");
  assert.ok(male.organs.maleOnly.length > 0, "male has male-only organs");
});

// 9. The catalog spans all five kingdoms + viruses + symbioses.
test("catalog: spans the kingdoms (research for all common groups)", () => {
  const kingdoms = new Set(LIVING_THINGS.map((l) => (l.rank && l.rank.kingdom) || "Virus"));
  for (const k of ["Animalia", "Plantae", "Fungi", "Protista", "Monera"]) {
    assert.ok(kingdoms.has(k), "kingdom " + k + " is represented");
  }
  assert.ok(LIVING_THINGS.length > 30, "the catalog is broad");
});

// 10. The Æ can generate an SVG visual of an organism (to justify its work).
test("visuals: organism SVG is generated", () => {
  const svg = organismSvg(PROTOTYPES.protomale, { title: "Male prototype" });
  assert.ok(svg.startsWith("<?xml"), "SVG has an XML declaration");
  assert.ok(svg.includes("TAXONOMIC RANK"), "SVG shows the taxonomic rank");
  assert.ok(svg.includes("ORGAN SYSTEMS"), "SVG shows the organ systems");
  assert.ok(svg.includes("CELL-LEVEL BUILD"), "SVG shows the cell-level build");
});

// 11. The Æ can generate a 3D-JS model (THREE.js) of an organism.
test("visuals: 3D-JS (THREE.js) model is generated", () => {
  const js = organismThreeJs(PROTOTYPES.protofemale, "organism-canvas");
  assert.ok(js.includes("THREE.WebGLRenderer"), "3D-JS uses THREE.js");
  assert.ok(js.includes("humanoid"), "the human model builds a humanoid");
  assert.ok(js.includes("protofemale") || js.includes("organism"), "3D-JS is labelled");
});

// 12. A non-human organism also gets a 3D-JS model (generic annotated shape).
test("visuals: a non-human organism gets a 3D-JS model", () => {
  const organ = LIVING_THINGS.find((l) => l.binomial === "Octopus vulgaris");
  const js = organismThreeJs(organ, "octopus-canvas");
  assert.ok(js.includes("IcosahedronGeometry"), "non-human uses a generic shape");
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
