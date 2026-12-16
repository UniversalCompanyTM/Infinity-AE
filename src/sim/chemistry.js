// Simulation Phase — chemical library, generative design, reaction checks,
// docking, molecular dynamics and multi-parameter optimisation.
// ----------------------------------------------------------------------------
// This module is an explicit, deterministic, inspectable surrogate stack. It
// produces structured candidate molecules (pharmacophore descriptors +
// reaction/route checks), physics-inspired docking ensembles and coarse-grained
// MD trajectories, and ranks candidates by multi-parameter optimisation.
//
// It is NOT a claim to be quantum chemistry or atomistic MD. External engines
// (RDKit, AutoDock/Vina, OpenMM/GROMACS, Free Energy Perturbation, DFT) plug in
// behind the same interfaces where higher fidelity is available. The surrogate
// keeps the whole loop fast, reproducible and testable on ordinary hardware.

import { mulberry32 } from "../rng.js";

export const DESIGN_STRATEGIES = [
  "scaffold-hop",
  "fragment-grow",
  "bioisostere",
  "prodrug",
  "resistance-bypass",
  "conformation-lock",
  "combination-hybrid",
  "pharmacophore-refine",
];

export const STRATEGY_LABELS = {
  "scaffold-hop": "scaffold hopping",
  "fragment-grow": "fragment growing",
  "bioisostere": "bioisosteric replacement",
  "prodrug": "prodrug design",
  "resistance-bypass": "resistance-bypass design",
  "conformation-lock": "conformation locking",
  "combination-hybrid": "combination hybrid",
  "pharmacophore-refine": "pharmacophore refinement",
};

export const REACTION_ALERT_GROUPS = [
  "acyl-halide",
  "unprotected-peroxide",
  "epoxide",
  "michael-acceptor",
  "nitro-aromatic",
  "hydrazine",
  "aldehyde",
  "sultone",
];

const HARD_ALERT_GROUPS = new Set(["acyl-halide", "unprotected-peroxide"]);
const GENOTOX_ALERT_GROUPS = new Set(["epoxide", "michael-acceptor", "nitro-aromatic", "hydrazine", "aldehyde"]);

const BENIGN_GROUPS = [
  "amide", "tertiary-amine", "ether", "fluoro", "hydroxyl", "heteroaryl",
  "sulfonamide", "carbamate", "endoperoxide", "fluorinated-carbonate",
  "borate-ester", "polymerizable-alkene", "ester-prodrug",
];

function clamp(x, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, x));
}
function clamp01(x) {
  return clamp(x, 0, 1);
}
function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}
const roundTo = round;
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// ===========================================================================
// 1. REFERENCE CHEMICAL LIBRARY (curated virtual prior; not measured data)
// ===========================================================================

const RAW_REFERENCE_LIBRARY = [
  // ---- human malaria ----
  { id: "artemisinin", name: "Artemisinin", domains: ["human-malaria"], className: "sesquiterpene endoperoxide", scaffold: "endoperoxide",
    descriptors: { mw: 282.3, logP: 2.9, hbd: 0, hba: 5, tpsa: 54, rotBonds: 2, aromaticRings: 0, rings: 4, flexibility: 0.25, shapeAnisotropy: 0.42 }, groups: ["endoperoxide"] },
  { id: "chloroquine", name: "Chloroquine", smiles: "CCN(CC)CCCC(C)NC1=C2C=CC(=CC2=NC=C1)Cl", domains: ["human-malaria"], target: "hemozoin", className: "4-aminoquinoline", scaffold: "aminoquinoline",
    descriptors: { mw: 319.9, logP: 4.4, hbd: 1, hba: 4, tpsa: 28, rotBonds: 5, aromaticRings: 2, rings: 3, flexibility: 0.55, shapeAnisotropy: 0.52 } },
  { id: "quinine", name: "Quinine", domains: ["human-malaria"], target: "hemozoin", className: "cinchona alkaloid", scaffold: "quinoline-alkaloid",
    descriptors: { mw: 324.4, logP: 3.4, hbd: 2, hba: 4, tpsa: 45, rotBonds: 4, aromaticRings: 2, rings: 5, flexibility: 0.5, shapeAnisotropy: 0.48 } },
  { id: "pyrimethamine", name: "Pyrimethamine", domains: ["human-malaria"], target: "DHFR", className: "diaminopyrimidine", scaffold: "diaminopyrimidine",
    descriptors: { mw: 248.7, logP: 2.6, hbd: 2, hba: 4, tpsa: 63, rotBonds: 2, aromaticRings: 2, rings: 2, flexibility: 0.25, shapeAnisotropy: 0.38 } },
  { id: "mefloquine", name: "Mefloquine", domains: ["human-malaria"], className: "quinoline methanol", scaffold: "quinoline-methanol",
    descriptors: { mw: 378.3, logP: 4.2, hbd: 1, hba: 5, tpsa: 36, rotBonds: 4, aromaticRings: 2, rings: 4, flexibility: 0.5, shapeAnisotropy: 0.5 } },
  { id: "lumefantrine", name: "Lumefantrine", domains: ["human-malaria"], target: "hemozoin", className: "aryl-aminoalcohol", scaffold: "fluorenyl-aminoalcohol",
    descriptors: { mw: 528.9, logP: 6.0, hbd: 2, hba: 4, tpsa: 33, rotBonds: 13, aromaticRings: 3, rings: 5, flexibility: 0.78, shapeAnisotropy: 0.68 } },
  { id: "atovaquone", name: "Atovaquone", domains: ["human-malaria"], target: "cyt-b", className: "hydroxynaphthoquinone", scaffold: "naphthoquinone",
    descriptors: { mw: 366.8, logP: 5.0, hbd: 1, hba: 3, tpsa: 54, rotBonds: 5, aromaticRings: 3, rings: 4, flexibility: 0.45, shapeAnisotropy: 0.58 } },
  { id: "cipargamin", name: "Cipargamin (KAE609)", domains: ["human-malaria"], target: "PfATP4", className: "spiroindolone", scaffold: "spiroindolone",
    descriptors: { mw: 348.8, logP: 3.1, hbd: 1, hba: 5, tpsa: 58, rotBonds: 2, aromaticRings: 2, rings: 4, flexibility: 0.3, shapeAnisotropy: 0.5 } },
  { id: "DSM265", name: "DSM265", domains: ["human-malaria"], target: "DHODH", className: "triazolopyrimidine", scaffold: "triazolopyrimidine",
    descriptors: { mw: 368.3, logP: 3.0, hbd: 2, hba: 5, tpsa: 64, rotBonds: 3, aromaticRings: 3, rings: 4, flexibility: 0.35, shapeAnisotropy: 0.52 } },
  { id: "tafenoquine", name: "Tafenoquine", domains: ["human-malaria"], target: "hemozoin", className: "8-aminoquinoline", scaffold: "aminoquinoline",
    descriptors: { mw: 463.5, logP: 4.7, hbd: 2, hba: 5, tpsa: 62, rotBonds: 8, aromaticRings: 4, rings: 5, flexibility: 0.55, shapeAnisotropy: 0.6 } },

  // ---- veterinary ----
  { id: "ivermectin", name: "Ivermectin", domains: ["veterinary-helminth"], target: "GluCl", className: "macrocyclic lactone", scaffold: "macrocyclic-lactone",
    descriptors: { mw: 875.1, logP: 5.8, hbd: 2, hba: 11, tpsa: 94, rotBonds: 8, aromaticRings: 0, rings: 8, flexibility: 0.62, shapeAnisotropy: 0.7 } },
  { id: "albendazole", name: "Albendazole", domains: ["veterinary-helminth"], target: "beta-tubulin", className: "benzimidazole carbamate", scaffold: "benzimidazole",
    descriptors: { mw: 265.3, logP: 3.0, hbd: 2, hba: 3, tpsa: 67, rotBonds: 2, aromaticRings: 2, rings: 3, flexibility: 0.25, shapeAnisotropy: 0.42 } },
  { id: "levamisole", name: "Levamisole", domains: ["veterinary-helminth"], target: "nAChR", className: "imidazothiazole", scaffold: "imidazothiazole",
    descriptors: { mw: 204.3, logP: 2.0, hbd: 0, hba: 3, tpsa: 24, rotBonds: 1, aromaticRings: 1, rings: 3, flexibility: 0.2, shapeAnisotropy: 0.32 } },
  { id: "moxidectin", name: "Moxidectin", domains: ["veterinary-helminth"], target: "GluCl", className: "milbemycin", scaffold: "macrocyclic-lactone",
    descriptors: { mw: 639.8, logP: 5.3, hbd: 1, hba: 8, tpsa: 76, rotBonds: 5, aromaticRings: 0, rings: 6, flexibility: 0.55, shapeAnisotropy: 0.64 } },

  // ---- plant health ----
  { id: "boscalid", name: "Boscalid", domains: ["plant-rust"], target: "SDH", className: "pyridine carboxamide SDHI", scaffold: "pyridine-carboxamide",
    descriptors: { mw: 342.8, logP: 2.9, hbd: 2, hba: 3, tpsa: 51, rotBonds: 3, aromaticRings: 3, rings: 3, flexibility: 0.35, shapeAnisotropy: 0.5 } },
  { id: "tebuconazole", name: "Tebuconazole", domains: ["plant-rust"], target: "CYP51", className: "triazole demethylase inhibitor", scaffold: "triazole",
    descriptors: { mw: 307.8, logP: 3.7, hbd: 1, hba: 3, tpsa: 33, rotBonds: 5, aromaticRings: 3, rings: 4, flexibility: 0.5, shapeAnisotropy: 0.46 } },
  { id: "azoxystrobin", name: "Azoxystrobin", domains: ["plant-rust"], target: "QoI-cytb", className: "strobilurin QoI", scaffold: "strobilurin",
    descriptors: { mw: 403.4, logP: 2.5, hbd: 0, hba: 6, tpsa: 72, rotBonds: 6, aromaticRings: 4, rings: 5, flexibility: 0.55, shapeAnisotropy: 0.58 } },
  { id: "fluxapyroxad", name: "Fluxapyroxad", domains: ["plant-rust"], target: "SDH", className: "pyrazole carboxamide SDHI", scaffold: "pyrazole-carboxamide",
    descriptors: { mw: 381.4, logP: 3.2, hbd: 1, hba: 4, tpsa: 46, rotBonds: 4, aromaticRings: 3, rings: 4, flexibility: 0.45, shapeAnisotropy: 0.54 } },

  // ---- energy / battery electrolyte ----
  { id: "FEC", name: "Fluoroethylene carbonate (FEC)", domains: ["energy-electrolyte"], target: "SEI-site", className: "fluorinated cyclic carbonate", scaffold: "cyclic-carbonate",
    descriptors: { mw: 106.1, logP: 0.2, hbd: 0, hba: 3, tpsa: 44, rotBonds: 1, aromaticRings: 0, rings: 1, flexibility: 0.1, shapeAnisotropy: 0.22 }, groups: ["fluorinated-carbonate"] },
  { id: "VC", name: "Vinylene carbonate (VC)", domains: ["energy-electrolyte"], target: "SEI-site", className: "polymerisable cyclic carbonate", scaffold: "cyclic-carbonate",
    descriptors: { mw: 86.1, logP: 0.0, hbd: 0, hba: 3, tpsa: 44, rotBonds: 0, aromaticRings: 0, rings: 1, flexibility: 0.05, shapeAnisotropy: 0.18 }, groups: ["polymerizable-alkene"] },
  { id: "DTD", name: "Ethylene sulfate (DTD)", domains: ["energy-electrolyte"], target: "SEI-site", className: "cyclic sulfate", scaffold: "cyclic-sulfate",
    descriptors: { mw: 122.1, logP: -0.1, hbd: 0, hba: 4, tpsa: 61, rotBonds: 0, aromaticRings: 0, rings: 1, flexibility: 0.05, shapeAnisotropy: 0.2 } },
  { id: "PS", name: "1,3-Propane sultone (PS)", domains: ["energy-electrolyte"], target: "SEI-site", className: "cyclic sultone", scaffold: "sultone",
    descriptors: { mw: 122.1, logP: 0.3, hbd: 0, hba: 3, tpsa: 51, rotBonds: 0, aromaticRings: 0, rings: 1, flexibility: 0.1, shapeAnisotropy: 0.24 }, groups: ["sultone"] },
  { id: "SN", name: "Succinonitrile (SN)", domains: ["energy-electrolyte"], target: "SEI-site", className: "dinitrile additive", scaffold: "dinitrile",
    descriptors: { mw: 80.1, logP: -0.3, hbd: 0, hba: 2, tpsa: 48, rotBonds: 2, aromaticRings: 0, rings: 0, flexibility: 0.15, shapeAnisotropy: 0.16 } },
  { id: "LiDFOB", name: "Lithium difluoro(oxalato)borate (LiDFOB)", domains: ["energy-electrolyte"], target: "SEI-site", className: "borate salt additive", scaffold: "borate-ester",
    descriptors: { mw: 191.8, logP: 0.5, hbd: 0, hba: 6, tpsa: 80, rotBonds: 2, aromaticRings: 0, rings: 1, flexibility: 0.2, shapeAnisotropy: 0.3 }, groups: ["borate-ester"] },
];

function finalizeMolecule(base) {
  const d = base.descriptors ?? {};
  const mw = d.mw ?? 350;
  const descriptors = {
    mw,
    logP: d.logP ?? 2.5,
    hbd: d.hbd ?? 1,
    hba: d.hba ?? 4,
    tpsa: d.tpsa ?? 70,
    rotBonds: d.rotBonds ?? 4,
    aromaticRings: d.aromaticRings ?? 2,
    rings: d.rings ?? (d.aromaticRings ?? 2) + 1,
    heavyAtoms: d.heavyAtoms ?? Math.round(mw / 13.5),
    formalCharge: d.formalCharge ?? 0,
    flexibility: d.flexibility ?? 0.45,
    shapeAnisotropy: d.shapeAnisotropy ?? 0.45,
    halogenBonds: d.halogenBonds ?? 0,
    reactiveGroups: [...(base.groups ?? d.reactiveGroups ?? [])],
  };
  return {
    ...base,
    descriptors,
    representation: base.smiles ? "smiles+descriptors" : "pharmacophore-descriptors-v1",
    functionalGroups: [...new Set([...(base.groups ?? []), ...(d.reactiveGroups ?? [])])],
  };
}

/** Select the reference chemical library for a domain (deterministic). */
export function selectLibrary(domain) {
  const domainId = domain?.id ?? domain;
  return RAW_REFERENCE_LIBRARY
    .filter((m) => m.domains.includes(domainId))
    .map((m) => finalizeMolecule({
      ...m, source: "reference-library", deNovo: false, strategy: null,
      parentId: null, domains: m.domains,
    }));
}

/** All reference entries (for inspection / tests). */
export function referenceLibrary() {
  return RAW_REFERENCE_LIBRARY.map((m) => finalizeMolecule({ ...m }));
}

// ===========================================================================
// 2. DE NOVO GENERATIVE DESIGN (rule-based fragment assembly, deterministic)
// ===========================================================================

const STRATEGY_SCAFFOLDS = {
  "scaffold-hop": ["spiro-oxindole", "dihydroisoquinolone", "pyrazolopyrimidine", "naphthoquinone", "benzimidazole-urea", "thiazole-piperidine", "cyclic-carbonate"],
  "fragment-grow": ["aminoquinoline-fragment", "endoperoxide-fragment", "spiroindolone-fragment", "triazolopyrimidine-fragment", "pyridine-amide-fragment", "cyclic-sulfate"],
  "bioisostere": ["fluorinated-aminoquinoline", "pyrazole-urea", "oxadiazole-amide", "difluoro-quinoline", "sulfone-pyrimidine", "fluorinated-carbonate"],
  "prodrug": ["ester-prodrug-quinoline", "carbonate-prodrug-amine", "phosphate-prodrug-phenol", "lactone-prodrug", "amide-prodrug"],
  "resistance-bypass": ["spiro-oxindole-B", "dihydroorotate-mimic", "imidazopyrazine", "naphthoquinone-B", "pyrazole-carboxamide-B", "borate-ester"],
  "conformation-lock": ["macrocycle-locked", "bridged-piperidine", "atropisomer-locked", "fused-tricycle", "spiro-locked"],
  "combination-hybrid": ["aminoquinoline-endoperoxide-hybrid", "spiro-pyrimidine-hybrid", "quinoline-pyrazole-hybrid", "dual-pharmacophore-hybrid"],
  "pharmacophore-refine": ["aminoquinoline-refined", "spiroindolone-refined", "triazolopyrimidine-refined", "pyridine-carboxamide-refined", "cyclic-carbonate-refined"],
};

const STRATEGY_BIAS = {
  "scaffold-hop": { mw: [290, 460], logP: [1.6, 4.0], flex: [0.25, 0.6], alert: 0.14 },
  "fragment-grow": { mw: [260, 430], logP: [1.2, 3.6], flex: [0.2, 0.55], alert: 0.12 },
  "bioisostere": { mw: [280, 470], logP: [1.4, 3.9], flex: [0.2, 0.55], alert: 0.08 },
  "prodrug": { mw: [340, 540], logP: [2.2, 4.8], flex: [0.3, 0.7], alert: 0.16 },
  "resistance-bypass": { mw: [270, 440], logP: [1.3, 3.6], flex: [0.2, 0.5], alert: 0.06 },
  "conformation-lock": { mw: [300, 470], logP: [1.8, 4.1], flex: [0.08, 0.34], alert: 0.08 },
  "combination-hybrid": { mw: [390, 560], logP: [1.8, 4.4], flex: [0.3, 0.68], alert: 0.14 },
  "pharmacophore-refine": { mw: [260, 450], logP: [1.2, 3.7], flex: [0.18, 0.5], alert: 0.09 },
};

const ALERT_POOL = [
  "epoxide", "michael-acceptor", "nitro-aromatic", "hydrazine",
  "aldehyde", "acyl-halide", "unprotected-peroxide",
];

function pickOne(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}
function between(rng, [lo, hi]) {
  return lo + rng() * (hi - lo);
}

/**
 * Generate de novo candidate molecules for a domain + crafted lead.
 * Deterministic for a given seed/round/strategy/count. The lead's target and
 * domain bias the descriptor envelope, but every candidate is a distinct
 * explicit structure record with a reaction-route check.
 */
export function generateMolecules({
  domain, lead = null, count = 24, round = 0, seed = 0, strategy = "scaffold-hop",
} = {}) {
  if (!domain) throw new Error("generateMolecules requires a domain pack");
  if (!DESIGN_STRATEGIES.includes(strategy)) throw new Error("unknown design strategy: " + strategy);
  const strat = STRATEGY_SCAFFOLDS[strategy] ?? STRATEGY_SCAFFOLDS["scaffold-hop"];
  const bias = STRATEGY_BIAS[strategy] ?? STRATEGY_BIAS["scaffold-hop"];
  const baseSeed = hashString(`${domain.id}:${lead?.id ?? "lead"}:${round}:${seed}:${strategy}`);
  const out = [];
  for (let i = 0; i < count; i++) {
    const h = hashString(`${baseSeed}:${i}`);
    const rng = mulberry32(h || 1);
    const scaffold = strat[i % strat.length];
    const mw = roundTo(between(rng, bias.mw), 1);
    const logP = roundTo(between(rng, bias.logP), 2);
    const hbd = Math.floor(rng() * 4);
    const hba = 2 + Math.floor(rng() * 7);
    const flex = roundTo(between(rng, bias.flex), 2);
    const rotBonds = Math.max(0, Math.round(1 + flex * 10 + rng() * 2));
    const aromaticRings = Math.floor(rng() * 4);
    const rings = Math.max(1, aromaticRings + Math.floor(rng() * 3));
    const tpsa = roundTo(clamp(24 + (hbd + hba) * 7.5 + (rng() - 0.5) * 24, 18, 142), 1);
    const formalCharge = rng() < 0.72 ? 0 : (rng() < 0.5 ? -1 : 1);
    const shapeAnisotropy = roundTo(0.22 + rng() * 0.56, 2);
    const groups = [];
    // 1-2 benign functional groups, then an occasional reactive alert.
    groups.push(pickOne(BENIGN_GROUPS, rng));
    if (rng() < 0.45) groups.push(pickOne(BENIGN_GROUPS, rng));
    if (strategy === "prodrug" && !groups.includes("ester-prodrug")) groups.push("ester-prodrug");
    if (strategy === "bioisostere" && !groups.includes("fluoro") && rng() < 0.7) groups.push("fluoro");
    if (rng() < bias.alert) groups.push(pickOne(ALERT_POOL, rng));
    const id = `dn-r${round}-${strategy}-${String(i + 1).padStart(3, "0")}-${h.toString(36)}`;
    const mol = finalizeMolecule({
      id,
      name: `DN-${strategy}-r${round}-${String(i + 1).padStart(3, "0")}`,
      source: "de-novo",
      deNovo: true,
      strategy,
      scaffold,
      parentId: lead?.id ?? null,
      targetHint: lead?.components?.target?.id ?? null,
      domains: [domain.id],
      smiles: null,
      groups,
      descriptors: {
        mw, logP, hbd, hba, tpsa, rotBonds, aromaticRings, rings,
        flexibility: flex, shapeAnisotropy, formalCharge, halogenBonds: 0, reactiveGroups: groups,
      },
    });
    out.push(mol);
  }
  return out;
}

/**
 * Reaction-aware checks + rule-based retrosynthesis sketch + synthetic
 * feasibility. A hard fail (e.g. acyl halide in an aqueous formulation) stops
 * a candidate before expensive docking/MD.
 */
export function reactionChecks(molecule, domain) {
  const groups = molecule.functionalGroups ?? molecule.descriptors?.reactiveGroups ?? [];
  const alerts = [];
  for (const g of groups) {
    if (HARD_ALERT_GROUPS.has(g)) {
      alerts.push({ group: g, severity: "hard", message: `${g} is incompatible with the planned aqueous/physiological formulation — hydrolysis or instability risk.` });
    } else if (GENOTOX_ALERT_GROUPS.has(g)) {
      alerts.push({ group: g, severity: "warning", message: `${g} is a structural alert: reactive/electrophilic or genotoxic flag; requires assay confirmation.` });
    } else if (REACTION_ALERT_GROUPS.includes(g)) {
      alerts.push({ group: g, severity: "warning", message: `${g} flagged for stability or selectivity review.` });
    }
  }
  const hard = alerts.some((a) => a.severity === "hard");
  const warnings = alerts.filter((a) => a.severity === "warning").length;
  const d = molecule.descriptors;

  // Rule-based synthetic accessibility and route sketch.
  const route = retrosynthesisPlan(molecule, domain);
  const steps = route.length;
  const saScore = round(clamp01(1 - (steps - 1) / 12 - Math.max(0, d.rotBonds - 8) * 0.03 - (d.logP > 5 ? 0.08 : 0)), 3);
  const estimatedYield = round(clamp(route.reduce((acc, r) => acc * r.stepYield, 1), 0.02, 0.94), 3);
  const stabilityScore = round(clamp01(
    0.95 - (hard ? 0.55 : 0) - warnings * 0.07 - Math.max(0, d.logP - 4.5) * 0.1
    - (d.mw > 550 ? 0.1 : 0) + (groups.includes("ester-prodrug") ? 0.04 : 0)
  ), 3);
  const costIndex = round(clamp01(0.12 + steps * 0.06 + (d.mw - 250) / 1200 + (hard ? 0.2 : 0) + Math.max(0, d.rotBonds - 8) * 0.02), 3);

  return {
    pass: !hard,
    hardFail: hard,
    alerts,
    warnings,
    flags: alerts.map((a) => a.group),
    saScore,
    steps,
    route,
    estimatedYield,
    stabilityScore,
    costIndex,
    note: "Rule-based synthetic-feasibility sketch; confirm with a dedicated retrosynthesis engine and a chemist before wet-lab synthesis.",
  };
}

const RETRO_RULES = [
  { match: /aminoquinoline|quinoline/, first: "S_NAr at C4 of 4,7-dichloroquinoline with the diamine side chain" },
  { match: /endoperoxide/, first: "photo-oxygenation / semisynthesis from dihydroartemisinic acid" },
  { match: /spiro/, first: "acid-catalysed spirocyclisation of oxindole with an imine" },
  { match: /triazolo|imidazo|pyrazolo/, first: "SNAr / Pd-catalysed cross-coupling to build the fused heterocycle" },
  { match: /pyrazole|pyridine|pyrimidine/, first: "amide/urea coupling with the heteroaryl acid or amine" },
  { match: /naphthoquinone/, first: "Friedel-Crafts acylation / oxidative demethylation" },
  { match: /benzimidazole/, first: "cyclocondensation of o-phenylenediamine with the carbonyl partner" },
  { match: /triazole/, first: "copper-catalysed azide-alkyne cycloaddition" },
  { match: /strobilurin/, first: "acrylate formation / Horner-Wadsworth-Emmons olefination" },
  { match: /macrocycl/, first: "macrolactonisation / ring-closing metathesis" },
  { match: /carbonate|sulfate|sultone|borate|dinitrile/, first: "electrophilic ring formation / salt metathesis" },
];
const GENERIC_RETRO = [
  "amide coupling (HATU/T3P) with the amine partner",
  "Suzuki-Miyaura cross-coupling of the aryl halide and boronate",
  "deprotection (TFA or Pd/C) and chromatographic purification",
];

/** Rule-based retrosynthesis sketch for a candidate molecule. */
export function retrosynthesisPlan(molecule, domain) {
  const scaffold = molecule.scaffold ?? "";
  const d = molecule.descriptors;
  const rule = RETRO_RULES.find((r) => r.match.test(scaffold)) ?? { first: GENERIC_RETRO[0] };
  const complexity = clamp(Math.round(1 + d.aromaticRings * 0.45 + d.rings * 0.25 + d.rotBonds * 0.08), 1, 6);
  const steps = [];
  steps.push({ step: 1, operation: rule.first, purpose: "assemble core scaffold", stepYield: round(0.68 + ((hashString(molecule.id + ":1") % 18) / 100), 2) });
  if (complexity >= 2) steps.push({ step: 2, operation: "install the pharmacophore warhead / substituent", purpose: "target engagement", stepYield: round(0.72 + ((hashString(molecule.id + ":2") % 16) / 100), 2) });
  if (complexity >= 3) steps.push({ step: 3, operation: GENERIC_RETRO[1], purpose: "append the second aryl/heteroaryl unit", stepYield: round(0.7 + ((hashString(molecule.id + ":3") % 15) / 100), 2) });
  if (complexity >= 4) steps.push({ step: 4, operation: "protecting-group manipulation / selective functionalisation", purpose: "chemoselectivity", stepYield: round(0.74 + ((hashString(molecule.id + ":4") % 14) / 100), 2) });
  if (complexity >= 5) steps.push({ step: 5, operation: "chiral resolution or stereoselective step", purpose: "enantiopurity", stepYield: round(0.7 + ((hashString(molecule.id + ":5") % 14) / 100), 2) });
  steps.push({ step: steps.length + 1, operation: GENERIC_RETRO[2], purpose: "isolate and purify candidate", stepYield: round(0.82 + ((hashString(molecule.id + ":pur") % 12) / 100), 2) });
  return steps;
}

// ===========================================================================
// 3. MOLECULAR DOCKING (physics-inspired ensemble surrogate + resistance panel)
// ===========================================================================

export function dockMolecule(molecule, target, { poses = 7, seed = 0 } = {}) {
  const d = molecule.descriptors;
  const p = target.pocket;
  const optMw = clamp(p.volumeA3 * 0.55, 180, 470);
  const sizeMatch = Math.exp(-(((d.mw - optMw) / (0.32 * optMw)) ** 2));
  const logPNorm = clamp(d.logP / 5, 0, 1.2);
  const hydrophobic = clamp01(1 - Math.abs(logPNorm - p.hydrophobicity) / 0.65);
  const polarGroups = d.hbd + d.hba;
  const pocketPolar = p.donorSites + p.acceptorSites;
  const hbond = clamp01(1 - Math.abs(polarGroups - pocketPolar) / 8);
  const charge = clamp01(1 - Math.abs(clamp(d.formalCharge, -1, 1) - p.charge) / 2);
  const shapeTarget = clamp01(p.shape[0] - p.shape[2]);
  const shape = clamp01(1 - Math.abs(d.shapeAnisotropy - shapeTarget) / 0.7);
  const aromaticBonus = d.aromaticRings > 0 ? 0.055 : 0;
  const halogenBonus = d.halogenBonds * 0.02 + (molecule.functionalGroups?.includes("fluoro") ? 0.015 : 0);
  const flexPenalty = d.flexibility * 0.2;
  const clash = d.mw > p.volumeA3 * 0.95 ? clamp01((d.mw - p.volumeA3 * 0.95) / 150) * 0.35 : 0;
  const druggabilityAdj = (p.druggability - 0.85) * 0.12;

  const baseScore = clamp01(
    0.25 * sizeMatch + 0.22 * hydrophobic + 0.2 * hbond + 0.12 * charge
    + 0.12 * shape + aromaticBonus + halogenBonus - flexPenalty - clash + druggabilityAdj
  );

  const rng = mulberry32((hashString(`${molecule.id}:${target.id}:${seed}:dock`) || 1) >>> 0);
  const poseList = [];
  for (let k = 0; k < poses; k++) {
    const noise = (rng() - 0.5) * 0.07;
    const posePenalty = k * 0.018 + d.flexibility * k * 0.004;
    const score = clamp01(baseScore + noise - posePenalty);
    poseList.push({
      pose: k + 1,
      bindingScore: round(score, 4),
      rmsdA: round(0.25 + k * 0.42 + d.flexibility * 0.9 * (0.4 + rng() * 0.6), 2),
      contacts: Math.max(2, Math.round(2 + score * 10)),
      hbondContacts: Math.max(0, Math.round(score * 4.2 - 0.5 + (rng() - 0.5))),
      hydrophobicContacts: Math.max(1, Math.round(score * 7)),
    });
  }
  poseList.sort((a, b) => b.bindingScore - a.bindingScore);
  const best = poseList[0];
  const second = poseList[1] ?? best;
  const bindingScore = best.bindingScore;
  const poseConfidence = round(clamp01(0.5 + (best.bindingScore - second.bindingScore) * 4 + sizeMatch * 0.18), 3);

  // Resistance / stress panel: each mutation erodes binding in a ligand-dependent way.
  const mutations = target.mutations ?? [];
  const mutantPanel = mutations.map((mut, i) => {
    const sensitivity = 0.8 + 0.4 * (1 - shape) + 0.2 * ((i % 2 === 0) ? (1 - hbond) : (1 - hydrophobic));
    const mutantScore = clamp01(bindingScore - mut.penalty * sensitivity);
    const foldShift = round((bindingScore + 0.08) / (mutantScore + 0.08), 2);
    return {
      id: mut.id, label: mut.label, mutantScore: round(mutantScore, 4),
      foldShift, impact: round(bindingScore - mutantScore, 4),
    };
  });
  const worstMutant = mutantPanel.reduce((w, x) => (w === null || x.mutantScore < w.mutantScore ? x : w), null);
  const resistanceRisk = mutantPanel.length
    ? round(clamp01((bindingScore - worstMutant.mutantScore) * 2.4 + (1 - bindingScore) * 0.25 + (mutantPanel.length * 0.015)), 3)
    : 0.08;
  const foldResistance = worstMutant?.foldShift ?? 1;

  return {
    targetId: target.id,
    method: "physics-inspired pharmacophore docking ensemble (deterministic surrogate; pluggable external docking engine)",
    wildTypeBindingScore: round(bindingScore, 4),
    dockingScoreKcalMol: round(-(1 + 10 * bindingScore), 2),
    poses: poseList,
    poseConfidence,
    contactCount: best.contacts,
    clash: round(clash, 3),
    mutantPanel,
    worstMutant: worstMutant?.id ?? null,
    mutantScore: worstMutant ? worstMutant.mutantScore : round(bindingScore, 4),
    foldResistance,
    resistanceRisk,
  };
}

// ===========================================================================
// 4. MOLECULAR DYNAMICS (coarse-grained trajectory surrogate)
// ===========================================================================

export function runMolecularDynamics(molecule, docking, { steps = 40, dtPs = 0.1, seed = 0 } = {}) {
  const d = molecule.descriptors;
  const binding = docking.wildTypeBindingScore;
  const rng = mulberry32((hashString(`${molecule.id}:${docking.targetId}:${seed}:md`) || 1) >>> 0);
  const targetRmsd = 0.42 + (1 - binding) * 2.6 + d.flexibility * 1.35 + docking.clash * 2;
  const frames = [];
  let sumRmsd = 0;
  let maxRmsd = 0;
  let sumHbond = 0;
  const hbBase = clamp01(0.22 + binding * 0.68 - d.flexibility * 0.14);
  for (let k = 0; k < steps; k++) {
    const tPs = round((k + 1) * dtPs, 2);
    const relax = 1 - Math.exp(-(k + 1) / 7.5);
    const wobble = (rng() - 0.5) * 0.28;
    const rmsd = Math.max(0.08, targetRmsd * relax + wobble + Math.sin(k / 5) * 0.05 * d.flexibility);
    const hbond = clamp01(hbBase + (rng() - 0.5) * 0.12 - Math.max(0, rmsd - 2.2) * 0.08);
    const energy = -(binding * 10) + 0.45 * rmsd * rmsd - hbond * 1.3 + (rng() - 0.5) * 0.35;
    frames.push({
      frame: k + 1, timePs: tPs, rmsdA: round(rmsd, 3),
      energyKcalMol: round(energy, 2), hbondContacts: +hbond.toFixed(2),
    });
    sumRmsd += rmsd;
    if (rmsd > maxRmsd) maxRmsd = rmsd;
    sumHbond += hbond;
  }
  const meanRmsd = sumRmsd / steps;
  const hbondOccupancy = sumHbond / steps;
  const finalRmsd = frames[frames.length - 1].rmsdA;
  const rmsf = clamp01((meanRmsd / 3.2) * 0.6 + d.flexibility * 0.4);
  const deltaG = round(-12 * binding + 2.5 * (1 - hbondOccupancy) + d.flexibility * 1.2 + Math.max(0, meanRmsd - 2.2) * 0.8, 2);
  const stable = meanRmsd <= 2.45 && finalRmsd <= 3.1 && hbondOccupancy >= 0.34;

  return {
    method: "coarse-grained MD trajectory surrogate (deterministic; pluggable OpenMM/GROMACS adapter)",
    steps, dtPs,
    frames,
    meanRmsdA: round(meanRmsd, 2),
    maxRmsdA: round(maxRmsd, 2),
    finalRmsdA: round(finalRmsd, 2),
    rmsf: round(rmsf, 3),
    hbondOccupancy: round(hbondOccupancy, 3),
    deltaGkcalMol: deltaG,
    stable,
    note: "Surrogate trajectory for funnel ranking; confirm binding with explicit-solvent MD / free-energy calculations.",
  };
}

// ===========================================================================
// 5. MULTI-PARAMETER OPTIMISATION + PARETO FRONTIER
// ===========================================================================

export const MPO_WEIGHTS = {
  efficacy: 0.27,
  potentBinding: 0.13,
  complexStability: 0.11,
  safety: 0.15,
  exposure: 0.10,
  resistanceMargin: 0.10,
  synthesizability: 0.06,
  stability: 0.05,
  costEfficiency: 0.03,
};

export function multiParameterScore(candidate) {
  const reaction = candidate.reaction;
  const docking = candidate.docking;
  const md = candidate.md;
  const admet = candidate.admet;
  const pkpd = candidate.pkpd;
  const trial = candidate.trial;
  const efficacy = clamp01(
    trial?.meanCureRate
    ?? (pkpd?.pd?.sterileCureProbability != null
      ? 0.55 * pkpd.pd.sterileCureProbability + 0.45 * (pkpd.pd.day28Clearance ? 1 : 0)
      : 0),
  );
  const objectives = {
    efficacy: round(efficacy, 4),
    potentBinding: round(clamp01(docking?.wildTypeBindingScore ?? 0), 4),
    complexStability: round(clamp01((md?.stable ? 0.75 : 0.2) + (md?.hbondOccupancy ?? 0) * 0.25), 4),
    safety: round(clamp01(1 - (admet?.toxicity?.overallRisk ?? 0.5)), 4),
    exposure: round(clamp01(pkpd?.targetAttainment?.pkpdTargetMet ? 1 : (pkpd?.targetAttainment?.pctTimeAboveEC90 ?? 0) * 0.7), 4),
    resistanceMargin: round(clamp01(1 - (docking?.resistanceRisk ?? 0.5)), 4),
    synthesizability: round(clamp01(0.55 * (reaction?.saScore ?? 0.5) + 0.45 * ((reaction?.estimatedYield ?? 0.4) / 0.7)), 4),
    stability: round(clamp01(reaction?.stabilityScore ?? 0.5), 4),
    costEfficiency: round(clamp01(1 - (reaction?.costIndex ?? 0.5)), 4),
  };
  let score = 0;
  for (const [k, w] of Object.entries(MPO_WEIGHTS)) score += w * (objectives[k] ?? 0);
  if (reaction && !reaction.pass) score *= 0.35;
  if (md && !md.stable) score *= 0.9;
  return { objectives, weights: { ...MPO_WEIGHTS }, mpoScore: round(clamp01(score), 4) };
}

/**
 * Pareto frontier over selected objective keys (higher is better).
 */
export function paretoFrontier(candidates, keys = ["efficacy", "safety", "resistanceMargin", "synthesizability"]) {
  const entries = candidates.filter((c) => c.mpo?.objectives);
  const frontier = [];
  for (const a of entries) {
    const dominated = entries.some((b) => {
      if (a === b) return false;
      const betterOrEqual = keys.every((k) => (b.mpo.objectives[k] ?? 0) >= (a.mpo.objectives[k] ?? 0));
      const strictlyBetter = keys.some((k) => (b.mpo.objectives[k] ?? 0) > (a.mpo.objectives[k] ?? 0));
      return betterOrEqual && strictlyBetter;
    });
    if (!dominated) frontier.push(a.id);
  }
  if (!frontier.length && entries.length) frontier.push(entries[0].id);
  return frontier;
}

export default {
  DESIGN_STRATEGIES, STRATEGY_LABELS, REACTION_ALERT_GROUPS,
  selectLibrary, referenceLibrary, generateMolecules, reactionChecks,
  retrosynthesisPlan, dockMolecule, runMolecularDynamics,
  MPO_WEIGHTS, multiParameterScore, paretoFrontier,
};
