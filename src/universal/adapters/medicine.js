// Universal Stack field adapter: Medicine
// Core bottleneck: slow biological loops and high toxicity cost.
// Hard limit: in-silico effect is never a clinical claim; tier-3 stays human trials.

import { attrs, opt, scenario, kill, COMMON_POLICY } from "./_shared.js";

export const medicineAdapter = {
  id: "medicine",
  label: "Medicine",
  domains: ["medicine"],
  bottleneck: "Slow biological loops and high toxicity cost",
  hiddenState: "Deep tissue reservoirs, epigenetic state and individual immune variation",
  fastOracle: "Automated cell-free assays, patient-derived organoids and high-throughput screening",
  hardRealityConstraint: "Safety margin, cold-chain independence, affordable dosing across diverse genetics",
  impossibleTarget: "Universal broad-spectrum antivirals; curative latent-virus eradication; early Alzheimer's reversal",
  feasibilityClass: "distribution_hard",
  target: "Durable, broadly accessible antiviral with a wide safety margin and low resistance liability",
  tags: ["antiviral", "resistance", "toxicity", "latent reservoir", "access"],

  invariants: [
    "Conservation of mass and energy: no drug effect is created without exposure and a mechanism.",
    "Causal ordering: molecular engagement precedes cellular effect, which precedes clinical outcome.",
    "Safety margin: predicted exposure at the therapeutic dose must stay below the toxicity floor.",
    "Pharmacokinetic mass balance: dose in = absorbed + eliminated + retained.",
    "No in-silico, organoid or animal result is a proven clinical cure; tier-3 human evidence is required.",
  ],

  stateSpace: {
    scale_hierarchy: ["molecular", "cellular", "tissue/organoid", "organ", "patient", "population"],
    observable_variables: [
      { id: "plasma_exposure", label: "Plasma drug exposure", unit: "AUC", measuredBy: "LC-MS/MS PK sampling" },
      { id: "target_engagement", label: "Target engagement", unit: "occupancy fraction", measuredBy: "cellular assay / PET tracer" },
      { id: "viral_load", label: "Pathogen load", unit: "copies/mL", measuredBy: "qPCR / digital PCR" },
      { id: "adverse_events", label: "Adverse events", unit: "grade", measuredBy: "clinical monitoring" },
    ],
    hidden_variables: [
      { id: "tissue_reservoir", label: "Deep tissue / latent reservoir", whyHidden: "Not reachable by blood sampling", proxy: "biopsy, PET tracer or ex-vivo reservoir assay" },
      { id: "epigenetic_state", label: "Epigenetic silencing state", whyHidden: "Cell-type specific and dynamic", proxy: "single-cell chromatin assay" },
      { id: "immune_repertoire", label: "Individual immune repertoire", whyHidden: "High-dimensional and person-specific", proxy: "TCR/BCR sequencing and HLA typing" },
      { id: "efflux_expression", label: "Efflux pump expression", whyHidden: "Varies across tissues and time", proxy: "transporter expression panel" },
    ],
  },

  constraints: {
    safety_floor: { label: "No more than 5% grade >=3 adverse events in the target population", metric: "safety", threshold: 0.74 },
    unit_cost_ceiling: { label: "Per-course manufacturing cost within the ceiling", value: 1.0, unit: "fraction of per-course ceiling" },
    deployment_environment: { label: "Works with 2-8 C or heat-stable supply, limited clinics, no continuous power" },
    equity_and_access: [
      "Oral or community-administered dosing preferred over IV-only regimens",
      "Affordable for low- and middle-income health systems",
      "Compatible with diverse genetics, pregnancy status and common co-medications",
    ],
  },

  synthesis: {
    baseline: {
      efficacy: 0.48, safety: 0.74, access: 0.45, durability: 0.42,
      resistanceRisk: 0.48, toxicityRisk: 0.28, coldChainDependence: 0.35,
    },
    objectives: [
      { id: "efficacy", label: "Efficacy", weight: 0.35, floor: 0.70 },
      { id: "safety", label: "Safety margin", weight: 0.25, floor: 0.74 },
      { id: "access", label: "Access", weight: 0.20, floor: 0.62 },
      { id: "durability", label: "Durability", weight: 0.20, floor: 0.60 },
    ],
    antiMetrics: [
      { id: "resistanceRisk", label: "Resistance risk", weight: 0.20, ceiling: 0.45 },
      { id: "toxicityRisk", label: "Toxicity risk", weight: 0.12, ceiling: 0.30 },
      { id: "coldChainDependence", label: "Cold-chain dependence", weight: 0.08, ceiling: 0.35 },
    ],
    gates: { manufacturability: 0.60, supplyChain: 0.60, biodegradability: 0.45, maintainability: 0.55 },
    baseCostShare: 0.15,
    layerLabels: {
      hardware: "therapeutic modality", software: "decision / control logic",
      protocol: "dosing protocol", delivery: "delivery route",
    },
    options: [
      opt("h-small-molecule", "hardware", "Oral small-molecule lead",
        { efficacy: 0.14, safety: 0.02, access: 0.20, durability: 0.02, resistanceRisk: 0.02, toxicityRisk: -0.03, coldChainDependence: -0.20 },
        0.18, attrs(0.90, 0.90, 0.55, 0.85),
        { mitigations: { weather: 0.15, "manufacturing-tolerance": 0.10 }, note: "Cheap, heat-stable and scalable." }),
      opt("h-biologic", "hardware", "Cold-chain biologic (mAb / vector)",
        { efficacy: 0.24, safety: 0.04, access: -0.18, durability: 0.16, resistanceRisk: -0.05, toxicityRisk: -0.04, coldChainDependence: 0.35 },
        0.55, attrs(0.65, 0.45, 0.35, 0.45),
        { mitigations: { mutation: 0.25, weather: 0.05 }, note: "High potency but fragile supply and cold chain." }),
      opt("h-nanocarrier", "hardware", "Long-acting nanocarrier depot",
        { efficacy: 0.16, safety: 0.01, access: 0.02, durability: 0.22, resistanceRisk: -0.04, toxicityRisk: 0.05, coldChainDependence: -0.10 },
        0.38, attrs(0.60, 0.65, 0.45, 0.60),
        { mitigations: { mutation: 0.15, weather: 0.10, "human-misuse": 0.20 }, note: "Long exposure window; nanocarrier clearance must be verified." }),
      opt("h-self-spreading", "hardware", "Self-spreading engineered vector",
        { efficacy: 0.30, safety: -0.05, access: 0.25, durability: 0.20, resistanceRisk: 0.05, toxicityRisk: 0.05, coldChainDependence: -0.10 },
        0.20, attrs(0.75, 0.80, 0.40, 0.55),
        { dualUseRisk: 0.95, flags: ["self-spreading", "novel-engineered-pathogen"], note: "Dual-use prohibited without extraordinary legal authorization; never auto-selected." }),

      opt("s-pkpd", "software", "Mechanistic PK/PD regimen model",
        { efficacy: 0.08, safety: 0.06, durability: 0.04, resistanceRisk: -0.06, toxicityRisk: -0.03, coldChainDependence: 0 },
        0.08, attrs(0.95, 0.95, 0.90, 0.85),
        { mitigations: { "sensor-drift": 0.20, "human-misuse": 0.20 } }),
      opt("s-genotype", "software", "Genotype-guided dose selector",
        { efficacy: 0.12, safety: 0.05, access: -0.03, durability: 0.06, resistanceRisk: -0.10, toxicityRisk: -0.02, coldChainDependence: 0 },
        0.12, attrs(0.80, 0.75, 0.90, 0.75),
        { mitigations: { "sensor-drift": 0.10, mutation: 0.25 } }),
      opt("s-static", "software", "Fixed-dose guess (no feedback)",
        { efficacy: -0.05, safety: -0.05, access: 0.05, durability: -0.04, resistanceRisk: 0.08, toxicityRisk: 0.05, coldChainDependence: 0.05 },
        0.02, attrs(0.90, 0.90, 0.90, 0.75),
        { mitigations: {}, note: "Cheap but ignores individual exposure." }),

      opt("p-combination", "protocol", "Short-course orthogonal combination",
        { efficacy: 0.18, safety: 0.02, access: 0.04, durability: 0.18, resistanceRisk: -0.20, toxicityRisk: 0.04, coldChainDependence: 0 },
        0.22, attrs(0.80, 0.80, 0.60, 0.80),
        { mitigations: { mutation: 0.45, "human-misuse": 0.15, "manufacturing-tolerance": 0.10 } }),
      opt("p-monotherapy", "protocol", "Single-agent long course",
        { efficacy: 0.04, safety: 0.02, access: 0.08, durability: -0.12, resistanceRisk: 0.20, toxicityRisk: 0.02, coldChainDependence: 0.05 },
        0.12, attrs(0.85, 0.85, 0.60, 0.80),
        { mitigations: { mutation: 0.0 } }),
      opt("p-adaptive", "protocol", "Response-guided adaptive dosing",
        { efficacy: 0.12, safety: 0.06, access: 0.02, durability: 0.10, resistanceRisk: -0.08, toxicityRisk: -0.04, coldChainDependence: 0 },
        0.16, attrs(0.75, 0.75, 0.70, 0.75),
        { mitigations: { "sensor-drift": 0.15, mutation: 0.25, "human-misuse": 0.15, "manufacturing-tolerance": 0.05 } }),

      opt("d-oral", "delivery", "Heat-stable oral tablet",
        { efficacy: 0.04, safety: 0, access: 0.22, durability: 0.02, resistanceRisk: 0, toxicityRisk: 0, coldChainDependence: -0.25 },
        0.10, attrs(0.95, 0.90, 0.60, 0.90),
        { mitigations: { weather: 0.35, "human-misuse": 0.15 } }),
      opt("d-iv", "delivery", "IV infusion at clinic",
        { efficacy: 0.12, safety: 0.03, access: -0.22, durability: 0.04, resistanceRisk: 0, toxicityRisk: 0.02, coldChainDependence: 0.20 },
        0.30, attrs(0.70, 0.60, 0.45, 0.60),
        { mitigations: { "sensor-drift": 0.15, weather: 0.10 } }),
      opt("d-implant", "delivery", "Community-placed long-acting implant",
        { efficacy: 0.10, safety: 0.02, access: 0.06, durability: 0.20, resistanceRisk: -0.04, toxicityRisk: 0.02, coldChainDependence: -0.15 },
        0.32, attrs(0.65, 0.70, 0.45, 0.65),
        { mitigations: { weather: 0.15, "human-misuse": 0.25, "sensor-drift": 0.10 } }),
    ],
  },

  scenarios: [
    scenario("med-mutation", "mutation", "Escape variants emerge under drug pressure", 0.70, 0.65,
      ["efficacy", "durability", "resistanceRisk"], "Mutated pathogen panel reduces susceptibility and selects resistant escape."),
    scenario("med-weather", "weather", "Heat and humidity excursion", 0.60, 0.50,
      ["access", "durability", "coldChainDependence"], "Cold-chain failure or tropical heat degrades exposure at the point of care."),
    scenario("med-sensor", "sensor-drift", "Diagnostic / biomarker drift", 0.55, 0.55,
      ["efficacy", "safety", "toxicityRisk"], "Stale or biased assay misclassifies dose or response."),
    scenario("med-manufacturing", "manufacturing-tolerance", "Batch potency and impurity variation", 0.50, 0.45,
      ["efficacy", "durability", "resistanceRisk"], "Worst-case manufacturing tolerance shifts exposure below the effective band."),
    scenario("med-misuse", "human-misuse", "Non-adherence and off-label use", 0.65, 0.55,
      ["safety", "efficacy", "resistanceRisk"], "Missed doses, wrong timing or use in excluded populations."),
  ],

  killCriteria: [
    kill("med-kill-efficacy", "efficacy", "<", 0.55, "Predicted efficacy under adversarial stress falls below 0.55: stop this branch."),
    kill("med-kill-safety", "safety", "<", 0.55, "Predicted safety margin under stress falls below 0.55: stop this branch."),
    kill("med-kill-resistance", "resistanceRisk", ">", 0.70, "Predicted resistance risk under stress exceeds 0.70: stop this branch."),
  ],

  oracle: {
    tier_1_fast_cheap: "Automated cell-free target-engagement assay and primary-cell toxicity screen (hours-days)",
    tier_2_mid_fidelity: "Patient-derived organoid antiviral potency + hepatic/organoid safety panel (weeks-months)",
    tier_3_ground_truth: "Phase 1-3 human clinical trials with pre-registered endpoints (months-years)",
    batch_budget: 12,
    tierCostUnits: { 1: 1, 2: 4, 3: 20 },
    tierFidelity: { 1: 0.85, 2: 0.93, 3: 0.99 },
  },
  clock: {
    tier1Days: 0.25, tier2Days: 45, tier3Days: 1800,
    accelerationTarget: "Cut organoid-to-decision turnaround from months to weeks; tier-3 human trials remain the hard truth.",
  },

  causalModel: {
    nodes: [
      { id: "dose", label: "Administered dose", kind: "intervention", scale: "patient" },
      { id: "exposure", label: "Systemic exposure (AUC)", kind: "mechanism", scale: "patient" },
      { id: "reservoir", label: "Tissue / latent reservoir", kind: "hidden", scale: "tissue/organoid" },
      { id: "engagement", label: "Target engagement", kind: "mechanism", scale: "molecular" },
      { id: "replication", label: "Pathogen replication", kind: "mechanism", scale: "cellular" },
      { id: "mutation", label: "Resistance selection", kind: "mechanism", scale: "cellular" },
      { id: "toxicity", label: "Host toxicity", kind: "failure", scale: "organ" },
      { id: "viral_load", label: "Observed viral load", kind: "observable", scale: "patient" },
      { id: "durable_cure", label: "Durable cure", kind: "outcome", scale: "population" },
    ],
    edges: [
      { from: "dose", to: "exposure", sign: "+", delay: "hours", mechanism: "absorption, distribution, clearance" },
      { from: "exposure", to: "engagement", sign: "+", delay: "hours", mechanism: "receptor occupancy (Emax model)" },
      { from: "exposure", to: "toxicity", sign: "+", delay: "days", mechanism: "off-target / organ exposure" },
      { from: "engagement", to: "replication", sign: "-", delay: "hours", mechanism: "inhibition of pathogen replication" },
      { from: "replication", to: "mutation", sign: "+", delay: "days", mechanism: "mutant selection under drug pressure" },
      { from: "mutation", to: "engagement", sign: "-", delay: "days", mechanism: "reduced binding / efflux" },
      { from: "reservoir", to: "replication", sign: "+", delay: "weeks", mechanism: "latent reservoir reactivation" },
      { from: "replication", to: "viral_load", sign: "+", delay: "days", mechanism: "observable biomarker" },
      { from: "replication", to: "durable_cure", sign: "-", delay: "weeks", mechanism: "persistent replication prevents cure" },
      { from: "toxicity", to: "durable_cure", sign: "-", delay: "days", mechanism: "dose-limiting harm" },
    ],
  },

  defaultProblem: {
    id: "medicine-accessible-antiviral",
    title: "Accessible antiviral with low resistance liability",
    target: "Design a layered antiviral intervention that reaches durable efficacy with a wide safety margin, minimal cold-chain dependence and a high barrier to resistance.",
  },

  policy: COMMON_POLICY,
};
