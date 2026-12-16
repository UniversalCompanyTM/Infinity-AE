// Simulation Phase — domain packs & target contracts
// ----------------------------------------------------------------------------
// Survey and Craft discover the problem and a promising design. The Simulation
// Phase starts by turning that design into an explicit TARGET CONTRACT: the
// organism(s), molecular target, delivery, dosing, endpoints, success criteria
// and kill criteria. Every later simulator (reaction checks, docking, MD,
// ADMET, PK/PD, virtual trial, wet-lab proposal) reads the contract rather
// than improvising.
//
// Domain packs let the same excellence loop serve human medicine, veterinary
// medicine, plant health and non-medical chemistry (e.g. battery electrolytes)
// without pretending one biology fits all. Each pack declares its species,
// targets, parasite/pathogen kinetics, assays and success thresholds.

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function pocket(volumeA3, hydrophobicity, donorSites, acceptorSites, charge, flexibility, druggability, shape) {
  return {
    volumeA3, hydrophobicity, donorSites, acceptorSites, charge, flexibility,
    druggability, shape: shape ?? [0.72, 0.55, 0.42],
  };
}

function comp(id, label, q = 0.9) {
  return { id, label, q };
}

function leadComponents(spec) {
  const base = {
    stage: comp(spec.stageId, spec.stageLabel, 0.95),
    modality: comp(spec.modalityId ?? "small-molecule", spec.modalityLabel ?? "small-molecule inhibitor", 0.9),
    target: comp(spec.targetId, spec.targetLabel, 0.92),
    delivery: comp(spec.deliveryId ?? "oral-single", spec.deliveryLabel ?? "single-dose oral", 0.94),
    formulation: comp("heat-stable", "heat-stable formulation", 0.9),
    resistance: comp(spec.resistanceId ?? "multi-target", spec.resistanceLabel ?? "multi-target design", 0.94),
    synergy: comp(spec.synergyId ?? "none-synergy", spec.synergyLabel ?? "single agent", 0.75),
    host: comp(spec.hostId ?? "adults", spec.hostLabel ?? "target host", 0.86),
    vector: comp("vector", "vector / exposure route", 0.84),
    parasite: comp("target-pathogen", spec.pathogenLabel ?? "target pathogen", 0.86),
    timing: comp(spec.timingId ?? "single-dose", spec.timingLabel ?? "single dose", 0.94),
    endpoint: comp(spec.endpointId ?? "radical-cure", spec.endpointLabel ?? "sustained cure", 0.92),
    population: comp("universal", "universal access", 0.86),
    scaleUp: comp("chemical-synthesis", "chemical synthesis", 0.9),
    safety: comp("wide-margin", "wide safety margin", 0.88),
    monitoring: comp("rdt", "rapid diagnostic monitoring", 0.84),
    evidence: comp("insilico-7", "7-world-copy in-silico simulation", 0.86),
  };
  return base;
}

// Illustrative mutant panels used by the docking/MD resistance check. Real
// programmes replace these with curated genotype-phenotype tables.
const MALARIA_TARGETS = {
  PfATP4: {
    name: "PfATP4 sodium efflux pump",
    pocket: pocket(640, 0.62, 3, 6, 0.18, 0.32, 0.92, [0.82, 0.55, 0.42]),
    mutations: [
      { id: "PfATP4-L350V", label: "L350V (model)", penalty: 0.17 },
      { id: "PfATP4-I398V", label: "I398V (model)", penalty: 0.12 },
      { id: "PfATP4-G223V", label: "G223V (model)", penalty: 0.10 },
    ],
  },
  DHODH: {
    name: "dihydroorotate dehydrogenase (DHODH)",
    pocket: pocket(520, 0.56, 4, 5, -0.10, 0.30, 0.88, [0.74, 0.58, 0.40]),
    mutations: [
      { id: "DHODH-F227V", label: "F227V (model)", penalty: 0.13 },
      { id: "DHODH-G183V", label: "G183V (model)", penalty: 0.10 },
    ],
  },
  PI4K: {
    name: "phosphatidylinositol 4-kinase (PI4K)",
    pocket: pocket(700, 0.58, 4, 6, 0.05, 0.34, 0.9, [0.8, 0.62, 0.48]),
    mutations: [{ id: "PI4K-A1319T", label: "A1319T (model)", penalty: 0.14 }],
  },
  falcipain: {
    name: "falcipain cysteine proteases",
    pocket: pocket(480, 0.64, 3, 4, 0.20, 0.36, 0.86, [0.68, 0.50, 0.40]),
    mutations: [{ id: "falcipain-V32I", label: "V32I (model)", penalty: 0.11 }],
  },
  DHFR: {
    name: "dihydrofolate reductase (DHFR)",
    pocket: pocket(430, 0.52, 4, 4, -0.08, 0.26, 0.84, [0.62, 0.52, 0.38]),
    mutations: [{ id: "DHFR-S108N", label: "S108N (model)", penalty: 0.16 }],
  },
  DHPS: {
    name: "dihydropteroate synthase (DHPS)",
    pocket: pocket(470, 0.5, 4, 5, -0.14, 0.3, 0.82, [0.66, 0.56, 0.4]),
    mutations: [{ id: "DHPS-A437G", label: "A437G (model)", penalty: 0.12 }],
  },
  hemozoin: {
    name: "haem detoxification (haemozoin formation)",
    pocket: pocket(900, 0.7, 2, 4, 0.05, 0.5, 0.8, [0.9, 0.7, 0.5]),
    mutations: [{ id: "hemozoin-pfCRT", label: "pfCRT transport (model)", penalty: 0.16 }],
  },
  "proteasome-20S": {
    name: "Pf20S proteasome",
    pocket: pocket(760, 0.56, 4, 6, 0.0, 0.35, 0.88, [0.84, 0.6, 0.45]),
    mutations: [{ id: "20S-G107C", label: "G107C (model)", penalty: 0.1 }],
  },
  HDAC: {
    name: "histone deacetylase (HDAC)",
    pocket: pocket(510, 0.5, 4, 5, -0.05, 0.3, 0.84, [0.7, 0.52, 0.4]),
    mutations: [{ id: "HDAC-H976Y", label: "H976Y (model)", penalty: 0.1 }],
  },
  DOXP: {
    name: "apicoplast DOXP isoprenoid pathway",
    pocket: pocket(560, 0.5, 4, 5, -0.12, 0.32, 0.8, [0.72, 0.54, 0.42]),
    mutations: [{ id: "DOXP-L244F", label: "L244F (model)", penalty: 0.09 }],
  },
  "cyt-b": {
    name: "mitochondrial cytochrome bc1",
    pocket: pocket(660, 0.66, 3, 5, 0.08, 0.3, 0.86, [0.82, 0.58, 0.44]),
    mutations: [{ id: "cyt-b-Y268S", label: "Y268S (model)", penalty: 0.18 }],
  },
  plasmepsin: {
    name: "plasmepsin V / IX / X",
    pocket: pocket(540, 0.55, 3, 5, 0.1, 0.34, 0.84, [0.7, 0.55, 0.4]),
    mutations: [{ id: "plasmepsin-A117T", label: "A117T (model)", penalty: 0.1 }],
  },
};

const VET_TARGETS = {
  GluCl: {
    name: "glutamate-gated chloride channel (GluCl)",
    pocket: pocket(590, 0.67, 3, 4, 0.06, 0.40, 0.86, [0.78, 0.58, 0.44]),
    mutations: [{ id: "GluCl-A309V", label: "A309V (model)", penalty: 0.13 }],
  },
  "beta-tubulin": {
    name: "parasite beta-tubulin",
    pocket: pocket(510, 0.52, 4, 5, -0.06, 0.34, 0.84, [0.7, 0.52, 0.4]),
    mutations: [
      { id: "beta-tubulin-F200Y", label: "F200Y (model)", penalty: 0.16 },
      { id: "beta-tubulin-E198A", label: "E198A (model)", penalty: 0.12 },
    ],
  },
  nAChR: {
    name: "nicotinic acetylcholine receptor (nAChR)",
    pocket: pocket(530, 0.56, 3, 4, 0.12, 0.36, 0.82, [0.72, 0.54, 0.42]),
    mutations: [{ id: "nAChR-E211A", label: "E211A (model)", penalty: 0.1 }],
  },
};

const PLANT_TARGETS = {
  SDH: {
    name: "succinate dehydrogenase (SDH)",
    pocket: pocket(610, 0.6, 3, 5, 0.0, 0.3, 0.88, [0.78, 0.58, 0.44]),
    mutations: [{ id: "SDH-H272R", label: "H272R (model)", penalty: 0.15 }],
  },
  CYP51: {
    name: "sterol 14-alpha demethylase (CYP51)",
    pocket: pocket(570, 0.55, 4, 5, -0.08, 0.32, 0.86, [0.74, 0.56, 0.42]),
    mutations: [{ id: "CYP51-Y136F", label: "Y136F (model)", penalty: 0.13 }],
  },
  "QoI-cytb": {
    name: "cytochrome b Qo site (QoI)",
    pocket: pocket(640, 0.63, 3, 5, 0.05, 0.28, 0.86, [0.8, 0.58, 0.44]),
    mutations: [{ id: "QoI-G143A", label: "G143A (model)", penalty: 0.18 }],
  },
};

const ENERGY_TARGETS = {
  "SEI-site": {
    name: "anode-electrolyte interphase nucleation site",
    pocket: pocket(430, 0.5, 2, 4, -0.15, 0.22, 0.9, [0.68, 0.5, 0.38]),
    mutations: [
      { id: "SEI-high-temp", label: "high-temperature ageing stress (model)", penalty: 0.10 },
      { id: "SEI-high-rate", label: "high-rate cycling stress (model)", penalty: 0.08 },
    ],
  },
  "cathode-interface": {
    name: "cathode-electrolyte interface",
    pocket: pocket(460, 0.48, 3, 5, -0.05, 0.25, 0.88, [0.7, 0.52, 0.4]),
    mutations: [
      { id: "CEI-high-voltage", label: "high-voltage oxidation stress (model)", penalty: 0.12 },
      { id: "CEI-trace-water", label: "trace-water hydrolysis stress (model)", penalty: 0.08 },
    ],
  },
};

export const DOMAIN_PACKS = {
  "human-malaria": {
    id: "human-malaria",
    label: "Human medicine — malaria radical cure and resistance-proof control",
    shortLabel: "human malaria",
    kind: "biomedical",
    problemId: "malaria",
    host: {
      commonName: "human", species: "Homo sapiens", kingdom: "Animalia",
      population: 8.33e9, worldCopies: 7, referenceWeightKg: 70,
    },
    pathogen: {
      name: "Plasmodium falciparum / Plasmodium vivax",
      kind: "protozoan parasite",
    },
    defaultTarget: "PfATP4",
    targets: MALARIA_TARGETS,
    fallbackTarget: "PfATP4",
    defaultLead: {
      id: "domain-default-human-malaria",
      label: "single-dose oral PfATP4 inhibitor for multi-stage radical cure",
      hypothesis: "A resistance-proof, single-dose oral chemotype that clears liver, blood and gametocyte stages.",
      components: leadComponents({
        stageId: "multi-stage", stageLabel: "whole-lifecycle radical cure",
        targetId: "PfATP4", targetLabel: "PfATP4 sodium efflux pump",
        deliveryId: "oral-single", deliveryLabel: "single-dose oral tablet",
        timingId: "single-dose", timingLabel: "single dose",
        endpointId: "radical-cure", endpointLabel: "radical cure (no relapse)",
        hostId: "adults", hostLabel: "adults and children in endemic areas",
        pathogenLabel: "Plasmodium falciparum / vivax",
        resistanceId: "multi-target", resistanceLabel: "fixed-dose multi-target (3+ unrelated targets)",
        synergyId: "artesunate", synergyLabel: "artemisinin derivative partner",
      }),
    },
    parasite: {
      doublingHours: 8,
      growthPerHour: Math.LN2 / 8,
      initialBurden: 1e11,
      kmaxPerHour: 0.27,
      mutantFraction: 5e-5,
      resistantFold: 7,
      resistantFitnessCost: 0.9,
      detectionThreshold: 1e6,
      radicalThreshold: 1e4,
    },
    speciesAdmet: {
      referenceWeightKg: 70,
      pkWeightKg: 70,
      clearanceMultiplier: 1.0,
      absorptionMultiplier: 1.0,
      metabolicRoute: "human hepatic CYP3A4 / CYP2D6",
      g6pdRisk: true,
    },
    doseMgPerKg: 10,
    efficacyTarget: 0.9,
    safetyMaxAE: 0.10,
    consistencyTolerance: 0.06,
    controlRate: 0.62,
    endpoints: [
      "28-day sustained parasite clearance",
      "radical cure (no relapse)",
      "transmission reduction",
      "safety and tolerability",
    ],
    referencePartnerIds: ["artesunate", "lumefantrine", "piperaquine", "cipargamin", "DSM265", "pyrimethamine"],
    assays: [
      { id: "biochem-ATP4", name: "PfATP4 Na+-efflux biochemical assay", readout: "IC50 (nM)", days: 7 },
      { id: "wholecell-Pf", name: "P. falciparum whole-cell growth inhibition (72 h)", readout: "EC50 (nM)", days: 10 },
      { id: "resistance-panel", name: "Resistant mutant panel (L350V, I398V, G223V)", readout: "fold-resistance", days: 14 },
      { id: "hepatocyte-cytotox", name: "Primary human hepatocyte viability + CYP induction", readout: "viability %, CYP IC50", days: 10 },
      { id: "herg", name: "hERG patch-clamp", readout: "IC50 (uM)", days: 14 },
      { id: "mouse-pk", name: "Mouse PK (single oral dose)", readout: "Cmax, AUC, t1/2", days: 14 },
      { id: "mouse-efficacy", name: "P. berghei mouse efficacy (Peter's 4-day test)", readout: "ED90 (mg/kg)", days: 21 },
      { id: "g6pd-hemolysis", name: "G6PD-deficient erythrocyte hemolysis screen", readout: "% hemolysis", days: 7 },
    ],
    stageLabels: {
      admet: "ADMET prediction (human)",
      pkpd: "PK/PD — dosing and parasite clearance dynamics",
      trial: "Phase 5 virtual clinical trial (7 world-copies)",
    },
  },

  "veterinary-helminth": {
    id: "veterinary-helminth",
    label: "Veterinary medicine — resistance-breaking control of Haemonchus contortus in small ruminants",
    shortLabel: "veterinary helminth",
    kind: "veterinary",
    problemId: "haemonchus",
    host: {
      commonName: "sheep / goat", species: "Ovis aries / Capra hircus", kingdom: "Animalia",
      population: 2.2e9, worldCopies: 7, referenceWeightKg: 45,
    },
    pathogen: {
      name: "Haemonchus contortus (barber's pole worm)",
      kind: "nematode parasite",
    },
    defaultTarget: "GluCl",
    targets: VET_TARGETS,
    fallbackTarget: "GluCl",
    defaultLead: {
      id: "domain-default-veterinary-helminth",
      label: "single oral drench acting on GluCl in resistant Haemonchus contortus",
      hypothesis: "A resistance-breaking oral anthelmintic for small ruminants with a long meat/withdrawal margin.",
      components: leadComponents({
        stageId: "adult-worm", stageLabel: "adult abomasal worm",
        targetId: "GluCl", targetLabel: "glutamate-gated chloride channel (GluCl)",
        deliveryId: "oral-drench", deliveryLabel: "single oral drench",
        timingId: "single-dose", timingLabel: "single dose",
        endpointId: "fecal-egg-reduction", endpointLabel: "96% fecal egg count reduction",
        hostId: "small-ruminants", hostLabel: "sheep and goats",
        pathogenLabel: "Haemonchus contortus",
        resistanceId: "multi-target", resistanceLabel: "multi-target resistance-breaking design",
        synergyId: "none-synergy", synergyLabel: "single agent",
      }),
    },
    parasite: {
      doublingHours: 48,
      growthPerHour: Math.LN2 / 48,
      initialBurden: 1e5,
      kmaxPerHour: 0.11,
      mutantFraction: 2e-4,
      resistantFold: 5,
      resistantFitnessCost: 0.88,
      detectionThreshold: 1e4,
      radicalThreshold: 1e2,
    },
    speciesAdmet: {
      referenceWeightKg: 45,
      pkWeightKg: 45,
      clearanceMultiplier: 0.15,
      absorptionMultiplier: 0.95,
      metabolicRoute: "ovine hepatic CYP / UGT conjugation",
      g6pdRisk: false,
      foodResidue: true,
    },
    doseMgPerKg: 8,
    efficacyTarget: 0.9,
    safetyMaxAE: 0.08,
    consistencyTolerance: 0.06,
    controlRate: 0.42,
    endpoints: [
      "96% fecal egg count reduction at 14 days",
      "worm burden reduction",
      "no viable eggs in coproculture",
      "meat/milk withdrawal safety",
    ],
    referencePartnerIds: ["albendazole", "ivermectin", "levamisole", "moxidectin"],
    assays: [
      { id: "larval-migration", name: "Larval migration inhibition assay", readout: "IC50 (uM)", days: 5 },
      { id: "egg-hatch", name: "Egg-hatch assay (benzimidazole-resistant isolate)", readout: "EC50 (uM)", days: 7 },
      { id: "sheep-pk", name: "Sheep PK (oral drench)", readout: "Cmax, AUC, t1/2", days: 14 },
      { id: "fecrt", name: "Controlled fecal egg count reduction trial", readout: "% FECR", days: 28 },
      { id: "residue", name: "Meat/milk residue depletion (LC-MS/MS)", readout: "residue (ppb), withdrawal days", days: 28 },
    ],
    stageLabels: {
      admet: "Veterinary ADMET / residue prediction",
      pkpd: "Veterinary PK/PD — drench kinetics and worm clearance",
      trial: "Phase 5 virtual herd trial (7 world-copies)",
    },
  },

  "plant-rust": {
    id: "plant-rust",
    label: "Plant health — resistance-proof control of wheat stem rust (Puccinia graminis)",
    shortLabel: "plant rust",
    kind: "agritech",
    problemId: "wheat-stem-rust",
    host: {
      commonName: "bread wheat", species: "Triticum aestivum", kingdom: "Plantae",
      population: 1e8, worldCopies: 7, referenceWeightKg: 1,
    },
    pathogen: {
      name: "Puccinia graminis f. sp. tritici",
      kind: "fungal plant pathogen",
    },
    defaultTarget: "SDH",
    targets: PLANT_TARGETS,
    fallbackTarget: "SDH",
    defaultLead: {
      id: "domain-default-plant-rust",
      label: "systemic foliar SDH inhibitor for rust control in wheat",
      hypothesis: "A rainfast, translaminar fungicide that stops rust pustules and manages SDH resistance with a second mode of action.",
      components: leadComponents({
        stageId: "foliar-infection", stageLabel: "foliar infection and pustule formation",
        targetId: "SDH", targetLabel: "succinate dehydrogenase (SDH)",
        deliveryId: "foliar-spray", deliveryLabel: "foliar spray",
        timingId: "single-dose", timingLabel: "single spray at first pustule",
        endpointId: "6-month-protection", endpointLabel: "season-long disease control",
        hostId: "wheat-crop", hostLabel: "bread wheat crop",
        pathogenLabel: "Puccinia graminis f. sp. tritici",
        resistanceId: "multi-target", resistanceLabel: "multi-site resistance management",
        synergyId: "none-synergy", synergyLabel: "single agent",
        formulation: undefined,
      }),
    },
    parasite: {
      doublingHours: 72,
      growthPerHour: Math.LN2 / 72,
      initialBurden: 1e5,
      kmaxPerHour: 0.075,
      mutantFraction: 1e-4,
      resistantFold: 5,
      resistantFitnessCost: 0.92,
      detectionThreshold: 1e3,
      radicalThreshold: 1e2,
    },
    speciesAdmet: {
      referenceWeightKg: 1,
      pkWeightKg: 70,
      clearanceMultiplier: 0.12,
      absorptionMultiplier: 0.85,
      metabolicRoute: "plant CYP / GST metabolism",
      plantUptake: true,
      ecotoxicology: true,
    },
    doseMgPerKg: 10,
    efficacyTarget: 0.88,
    safetyMaxAE: 0.08,
    consistencyTolerance: 0.06,
    controlRate: 0.38,
    endpoints: [
      "season-long rust suppression",
      "no phytotoxicity",
      "rainfastness after 2 h",
      "non-target pollinator safety",
    ],
    referencePartnerIds: ["tebuconazole", "azoxystrobin", "boscalid"],
    assays: [
      { id: "sdh-enzyme", name: "Fungal SDH enzyme inhibition", readout: "IC50 (uM)", days: 5 },
      { id: "detached-leaf", name: "Detached-leaf rust protection assay", readout: "% disease control", days: 10 },
      { id: "rainfastness", name: "Simulated rainfall rainfastness", readout: "% retention", days: 5 },
      { id: "phytotox", name: "Wheat phytotoxicity screen (3 varieties)", readout: "phytotox score", days: 14 },
      { id: "pollinator", name: "Non-target pollinator contact toxicity", readout: "LC50 (ug/bee)", days: 14 },
    ],
    stageLabels: {
      admet: "Plant uptake / fate / ecotoxicology prediction",
      pkpd: "Plant-surface PK/PD — rust suppression dynamics",
      trial: "Phase 5 virtual field trial (7 world-copies)",
    },
  },

  "energy-electrolyte": {
    id: "energy-electrolyte",
    label: "Energy storage — interface-stabilising electrolyte additive for sodium-ion batteries",
    shortLabel: "battery electrolyte",
    kind: "materials",
    problemId: "sodium-ion-electrolyte",
    host: {
      commonName: "sodium-ion cell", species: "Na-ion battery cell", kingdom: "non-living materials",
      population: 1e6, worldCopies: 7, referenceWeightKg: 1,
    },
    pathogen: {
      name: "interfacial degradation, gas evolution and dendrite growth",
      kind: "materials degradation process",
    },
    defaultTarget: "SEI-site",
    targets: ENERGY_TARGETS,
    fallbackTarget: "SEI-site",
    defaultLead: {
      id: "domain-default-energy-electrolyte",
      label: "film-forming SEI additive for long-cycle sodium-ion cells",
      hypothesis: "A low-dose additive that forms a thin, stable, ion-conducting interphase on the anode and survives high voltage.",
      components: leadComponents({
        stageId: "anode-interface", stageLabel: "anode-electrolyte interface",
        targetId: "SEI-site", targetLabel: "anode-electrolyte interphase nucleation site",
        deliveryId: "electrolyte-additive", deliveryLabel: "1-2 wt% electrolyte additive",
        timingId: "single-dose", timingLabel: "single formation cycle",
        endpointId: "cycle-life", endpointLabel: "500-cycle capacity retention",
        hostId: "sodium-ion-cell", hostLabel: "hard-carbon / layered-oxide sodium-ion cell",
        pathogenLabel: "SEI instability and gas evolution",
        resistanceId: "high-barrier", resistanceLabel: "robust across temperature and rate stress",
        synergyId: "none-synergy", synergyLabel: "single additive",
      }),
    },
    parasite: {
      doublingHours: 24,
      growthPerHour: 0.001,
      initialBurden: 1e3,
      kmaxPerHour: 0.12,
      mutantFraction: 1e-3,
      resistantFold: 3,
      resistantFitnessCost: 0.95,
      detectionThreshold: 1e3,
      radicalThreshold: 1e2,
    },
    speciesAdmet: {
      referenceWeightKg: 1,
      pkWeightKg: 70,
      clearanceMultiplier: 0.08,
      absorptionMultiplier: 1.0,
      metabolicRoute: "electrochemical reduction / hydrolysis",
      materials: true,
      ecotoxicology: true,
    },
    doseMgPerKg: 20,
    efficacyTarget: 0.88,
    safetyMaxAE: 0.08,
    consistencyTolerance: 0.06,
    controlRate: 0.4,
    endpoints: [
      "500-cycle capacity retention >= 80%",
      "low gas evolution",
      "low interfacial resistance",
      "no transition-metal leaching",
    ],
    referencePartnerIds: ["FEC", "VC", "DTD", "PS", "SN"],
    assays: [
      { id: "coin-cell", name: "Coin-cell formation + 100-cycle durability", readout: "retention %, CE", days: 28 },
      { id: "eis", name: "Electrochemical impedance spectroscopy", readout: "Rct (ohm)", days: 2 },
      { id: "dsc", name: "DSC thermal stability / gas evolution", readout: "onset temp, gas (uL)", days: 5 },
      { id: "nmr", name: "NMR / LC-MS interphase composition", readout: "SEI species, decomposition %", days: 7 },
      { id: "leach-icp", name: "ICP-MS leaching screen", readout: "metal (ppm)", days: 5 },
    ],
    stageLabels: {
      admet: "Stability, interphase & safety prediction",
      pkpd: "Electrolyte kinetics — film formation and capacity fade",
      trial: "Phase 5 virtual cell-fleet validation (7 duty-cycle copies)",
    },
  },
};

export function getDomainPack(idOrPack = "human-malaria") {
  if (typeof idOrPack === "object" && idOrPack !== null) return idOrPack;
  const pack = DOMAIN_PACKS[idOrPack];
  if (!pack) {
    throw new Error("unknown simulation domain: " + idOrPack + " (known: " + Object.keys(DOMAIN_PACKS).join(", ") + ")");
  }
  return pack;
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Pocket/target profile, with a deterministic fallback for unlisted targets. */
export function targetProfileFor(domainInput, targetId) {
  const domain = getDomainPack(domainInput);
  const id = targetId ?? domain.defaultTarget;
  if (domain.targets?.[id]) return { id, fallback: false, ...domain.targets[id] };
  const h = hashString(domain.id + ":" + id);
  const r = (n, lo, hi) => lo + ((h >>> n) % 1000) / 999 * (hi - lo);
  return {
    id,
    name: id,
    pocket: pocket(
      Math.round(r(0, 480, 760)), r(4, 0.48, 0.68), Math.round(r(8, 2, 4)),
      Math.round(r(12, 4, 6)), r(16, -0.15, 0.2), r(20, 0.26, 0.42), r(24, 0.78, 0.9),
      [r(3, 0.64, 0.86), r(7, 0.5, 0.62), r(11, 0.38, 0.48)],
    ),
    mutations: [],
    fallback: true,
  };
}

/** Choose the craft lead, or fall back to the domain's default lead. */
export function resolveLead(craftOutput, domainInput) {
  const domain = getDomainPack(domainInput);
  const best = craftOutput?.best ?? craftOutput?.lead ?? null;
  if (best && best.components && best.components.target) {
    return {
      id: best.id ?? "craft-lead",
      label: best.label ?? best.hypothesis ?? best.id ?? "craft lead",
      hypothesis: best.hypothesis ?? best.label ?? "craft lead",
      components: best.components,
      source: "craft",
      accuracy: best.accuracy ?? null,
      depth: best.depth ?? null,
    };
  }
  if (best && best.idea?.components) {
    return {
      id: best.id ?? best.idea.id ?? "craft-lead",
      label: best.idea.label ?? best.label ?? "craft lead",
      hypothesis: best.hypothesis ?? best.idea.hypothesis ?? "craft lead",
      components: best.idea.components,
      source: "craft",
      accuracy: best.accuracy ?? null,
      depth: best.idea.depth ?? best.depth ?? null,
    };
  }
  return { ...domain.defaultLead, source: "domain-default", accuracy: null, depth: null };
}

/**
 * Build the explicit target contract from the surveyed problem, the crafted
 * lead and the domain pack. This is the contract every simulator obeys.
 */
export function buildTargetContract({ problem, craft, domain: domainInput, round = 0 } = {}) {
  const domain = getDomainPack(domainInput ?? problem?.domainPack ?? "human-malaria");
  const lead = resolveLead(craft, domain);
  const c = lead.components;
  const targetId = c.target?.id ?? domain.defaultTarget;
  const target = targetProfileFor(domain, targetId);
  const targetSource = target.fallback ? "deterministic-fallback" : "domain-pack";

  const p = problem ?? {};
  const efficacyTarget = domain.efficacyTarget ?? 0.9;
  const killCriteria = [
    `shelve if mean virtual efficacy across 7 copies is below ${(efficacyTarget * 100).toFixed(0)}%`,
    `shelve if predicted serious adverse-event rate exceeds ${((domain.safetyMaxAE ?? 0.1) * 100).toFixed(0)}%`,
    "shelve if reaction checks fail or synthesis route is not feasible",
    "shelve if resistant mutants break through in the mutant panel",
    "revise the model if prospective wet-lab results contradict the prediction",
  ];

  return {
    id: `${domain.id}:${p.id ?? domain.problemId}:r${round}`,
    round,
    domainId: domain.id,
    domainLabel: domain.label,
    domainKind: domain.kind,
    problem: { id: p.id ?? domain.problemId, label: p.label ?? domain.label },
    lead: {
      id: lead.id, label: lead.label, hypothesis: lead.hypothesis,
      source: lead.source, accuracy: lead.accuracy, depth: lead.depth,
      components: c,
    },
    host: { ...domain.host },
    pathogen: { ...domain.pathogen },
    target: {
      id: target.id, name: target.name, source: targetSource,
      pocket: { ...target.pocket },
      mutations: [...(target.mutations ?? [])],
      druggability: target.pocket.druggability,
      fallback: !!target.fallback,
    },
    modality: { id: c.modality?.id, label: c.modality?.label, quality: c.modality?.q },
    stage: { id: c.stage?.id, label: c.stage?.label, quality: c.stage?.q },
    delivery: { id: c.delivery?.id, label: c.delivery?.label, quality: c.delivery?.q },
    formulation: { id: c.formulation?.id, label: c.formulation?.label },
    dosing: {
      timingId: c.timing?.id ?? "single-dose",
      timingLabel: c.timing?.label ?? "single dose",
      route: c.delivery?.id ?? "oral-single",
      doseMgPerKg: domain.doseMgPerKg ?? 10,
    },
    hostGroup: { id: c.host?.id, label: c.host?.label },
    resistance: { id: c.resistance?.id, label: c.resistance?.label, quality: c.resistance?.q },
    synergy: { id: c.synergy?.id, label: c.synergy?.label, quality: c.synergy?.q },
    endpoint: { id: c.endpoint?.id, label: c.endpoint?.label, quality: c.endpoint?.q },
    safety: { id: c.safety?.id, label: c.safety?.label },
    monitoring: { id: c.monitoring?.id, label: c.monitoring?.label },
    endpoints: [...(domain.endpoints ?? [])],
    efficacyTarget,
    safetyMaxAE: domain.safetyMaxAE ?? 0.1,
    consistencyTolerance: domain.consistencyTolerance ?? 0.04,
    controlRate: domain.controlRate ?? 0.5,
    successCriteria: [
      `virtual efficacy >= ${efficacyTarget}`,
      `consistent across 7 world-copies (range <= ${((domain.consistencyTolerance ?? 0.04) * 100).toFixed(0)} percentage points)`,
      `predicted serious adverse events <= ${((domain.safetyMaxAE ?? 0.1) * 100).toFixed(0)}%`,
      "docking + MD support a stable complex (or interface) with acceptable resistance margin",
      "reaction checks pass and a synthesis route is proposed",
    ],
    killCriteria,
    constraints: {
      minEfficacy: efficacyTarget,
      maxSeriousAE: domain.safetyMaxAE ?? 0.1,
      maxToxicityRisk: domain.kind === "materials" ? 0.4 : 0.38,
      minSynthesizability: 0.4,
      minStability: 0.35,
      minApplicability: 0.35,
      requireChecksPass: true,
      requireConsistency: true,
    },
    hardLimit: {
      statement: domain.kind === "materials"
        ? "Simulation is an approximation of physical ageing and electrochemistry, not a cycled cell."
        : "Simulation is an approximation of biology, not biology itself.",
      notBroken: "physical wet-lab / field / cell validation",
      attacked: "wet-lab bottleneck via uncertainty-aware ranking, active learning and a prospective validation loop",
    },
  };
}

export default {
  DOMAIN_PACKS, getDomainPack, targetProfileFor, resolveLead, buildTargetContract,
};
