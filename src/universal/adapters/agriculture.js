// Universal Stack field adapter: Agriculture
// Core bottleneck: long seasonal feedback and chaotic local ecosystems.
// The slow clock is the point: speed-breeding and root-zone sensing shorten it.

import { attrs, opt, scenario, kill, COMMON_POLICY } from "./_shared.js";

export const agricultureAdapter = {
  id: "agriculture",
  label: "Agriculture",
  domains: ["agriculture"],
  bottleneck: "Long seasonal feedback (1-2 trials/year) and chaotic local ecosystems",
  hiddenState: "Soil microbiome webs, root-zone water/nutrient flux and epigenetics under drought",
  fastOracle: "Speed-breeding chambers, hyperspectral drone phenotyping and microfluidic root sensors",
  hardRealityConstraint: "No fragile supply-chain dependency, smallholder affordability and soil regeneration",
  impossibleTarget: "Self-fertilising (nitrogen-fixing) cereals; multi-stress drought/heat/blight staple crops",
  feasibilityClass: "distribution_hard",
  target: "Stabilise cereal yield across combined drought, heat and pest pressure while regenerating soil and staying affordable for smallholders",
  tags: ["crop", "drought", "soil", "nitrogen", "smallholder", "pest"],

  invariants: [
    "Conservation of mass and water: nitrogen, carbon and water flows balance across the root zone.",
    "Liebig's law of the minimum: yield is limited by the scarcest resource, not the average.",
    "Evolutionary pressure: pests and pathogens adapt to static selection; no static resistance is permanent.",
    "Ecological carrying capacity: intensification cannot exceed local water and soil regeneration rates.",
    "Seasonal causality: one season's soil and pest state sets the initial condition for the next.",
  ],

  stateSpace: {
    scale_hierarchy: ["gene", "root-zone", "plant", "field", "farm", "landscape", "season"],
    observable_variables: [
      { id: "canopy_index", label: "Canopy cover / NDVI", unit: "index", measuredBy: "hyperspectral drone" },
      { id: "root_moisture", label: "Root-zone moisture", unit: "volumetric %", measuredBy: "soil moisture probes" },
      { id: "nitrate_flux", label: "Soil nitrate pool", unit: "kg N/ha", measuredBy: "soil sampling / microfluidic sensors" },
      { id: "yield", label: "Harvested yield", unit: "t/ha", measuredBy: "plot weighbridge" },
    ],
    hidden_variables: [
      { id: "microbiome", label: "Soil microbiome web", whyHidden: "Millions of interacting taxa, mostly uncultured", proxy: "metagenomics + enzyme activity panels" },
      { id: "root_flux", label: "Root-zone water/nutrient flux", whyHidden: "Spatially heterogeneous and event-driven", proxy: "microfluidic root sensors + lysimeters" },
      { id: "epigenetics", label: "Drought priming / epigenetics", whyHidden: "Transient and parent-of-origin dependent", proxy: "methylation sequencing across generations" },
      { id: "pest_refugia", label: "Pest overwintering reservoirs", whyHidden: "Dispersed outside the sampled field", proxy: "landscape pheromone traps and spore traps" },
    ],
  },

  constraints: {
    safety_floor: { label: "No increase in soil depletion or water drawdown beyond regeneration rates", metric: "soilHealth", threshold: 0.65 },
    unit_cost_ceiling: { label: "Season input cost within the smallholder ceiling", value: 1.0, unit: "fraction of seasonal input ceiling" },
    deployment_environment: { label: "Rain-fed and smallholder plots; erratic power, limited extension services" },
    equity_and_access: [
      "Affordable seasonal inputs with no lock-in to proprietary packages",
      "Traits and practices usable in rain-fed, low-input smallholder fields",
      "Local seed saving and extension capacity preserved",
    ],
  },

  synthesis: {
    baseline: {
      yieldStability: 0.48, soilHealth: 0.50, affordability: 0.55, stressTolerance: 0.42, nitrogenUseEfficiency: 0.36,
      soilDepletionRisk: 0.46, waterDrawdownRisk: 0.44, supplyDependency: 0.50,
    },
    objectives: [
      { id: "yieldStability", label: "Yield stability", weight: 0.28, floor: 0.68 },
      { id: "soilHealth", label: "Soil health", weight: 0.22, floor: 0.65 },
      { id: "affordability", label: "Smallholder affordability", weight: 0.20, floor: 0.68 },
      { id: "stressTolerance", label: "Multi-stress tolerance", weight: 0.18, floor: 0.62 },
      { id: "nitrogenUseEfficiency", label: "Nitrogen-use efficiency", weight: 0.12, floor: 0.60 },
    ],
    antiMetrics: [
      { id: "soilDepletionRisk", label: "Soil depletion risk", weight: 0.18, ceiling: 0.42 },
      { id: "waterDrawdownRisk", label: "Water drawdown risk", weight: 0.14, ceiling: 0.42 },
      { id: "supplyDependency", label: "Supply-chain dependency", weight: 0.12, ceiling: 0.45 },
    ],
    gates: { manufacturability: 0.60, supplyChain: 0.60, biodegradability: 0.55, maintainability: 0.55 },
    baseCostShare: 0.15,
    layerLabels: {
      hardware: "genetics & field hardware", software: "sensing & decision support",
      protocol: "agronomic protocol", delivery: "seed / extension delivery",
    },
    options: [
      opt("h-speed-breeding", "hardware", "Speed-breeding + marker-assisted trait stack",
        { yieldStability: 0.14, soilHealth: 0.0, affordability: -0.04, stressTolerance: 0.22, nitrogenUseEfficiency: 0.08, soilDepletionRisk: 0, waterDrawdownRisk: 0, supplyDependency: -0.08 },
        0.28, attrs(0.85, 0.80, 0.65, 0.80),
        { mitigations: { weather: 0.15, mutation: 0.25, "manufacturing-tolerance": 0.10 }, note: "Multi-stress landraces and wide crosses; no single-gene silver bullet." }),
      opt("h-drip", "hardware", "Solar drip + mulch kit",
        { yieldStability: 0.12, soilHealth: 0.04, affordability: -0.10, stressTolerance: 0.12, nitrogenUseEfficiency: 0.06, soilDepletionRisk: -0.02, waterDrawdownRisk: -0.12, supplyDependency: 0.04 },
        0.30, attrs(0.70, 0.70, 0.55, 0.60),
        { mitigations: { weather: 0.30, "human-misuse": 0.15 }, note: "Water savings only if maintained and not pumping a depleted aquifer." }),
      opt("h-intercrop", "hardware", "Legume intercropping / rotation",
        { yieldStability: 0.10, soilHealth: 0.22, affordability: 0.08, stressTolerance: 0.08, nitrogenUseEfficiency: 0.18, soilDepletionRisk: -0.16, waterDrawdownRisk: -0.04, supplyDependency: -0.10 },
        0.08, attrs(0.90, 0.90, 0.85, 0.80),
        { mitigations: { weather: 0.20, mutation: 0.15, "human-misuse": 0.10 }, note: "Biological nitrogen fixation and pest break cycles." }),
      opt("h-input-package", "hardware", "Proprietary input package",
        { yieldStability: 0.18, soilHealth: -0.06, affordability: -0.22, stressTolerance: 0.10, nitrogenUseEfficiency: 0.08, soilDepletionRisk: 0.12, waterDrawdownRisk: 0.10, supplyDependency: 0.30 },
        0.42, attrs(0.80, 0.35, 0.40, 0.40),
        { mitigations: { mutation: 0.10 }, note: "Yield bump is real but supply-chain and affordability gates reject it." }),

      opt("s-hyperspectral", "software", "Hyperspectral drone + root-zone sensor model",
        { yieldStability: 0.08, soilHealth: 0.0, affordability: -0.04, stressTolerance: 0.10, nitrogenUseEfficiency: 0.10, soilDepletionRisk: -0.04, waterDrawdownRisk: -0.08, supplyDependency: 0 },
        0.16, attrs(0.80, 0.75, 0.90, 0.75),
        { mitigations: { weather: 0.10, "sensor-drift": 0.25, "human-misuse": 0.10 } }),
      opt("s-calendar", "software", "Fixed calendar advisory only",
        { yieldStability: 0.02, soilHealth: 0.0, affordability: 0.04, stressTolerance: -0.02, nitrogenUseEfficiency: -0.04, soilDepletionRisk: 0.04, waterDrawdownRisk: 0.06, supplyDependency: 0 },
        0.03, attrs(0.90, 0.90, 0.95, 0.80), { mitigations: {} }),
      opt("s-community-forecast", "software", "Participatory rainfall + pest forecast",
        { yieldStability: 0.06, soilHealth: 0.0, affordability: 0.06, stressTolerance: 0.08, nitrogenUseEfficiency: 0.04, soilDepletionRisk: -0.02, waterDrawdownRisk: -0.06, supplyDependency: -0.06 },
        0.06, attrs(0.85, 0.80, 0.90, 0.80),
        { mitigations: { "sensor-drift": 0.15, weather: 0.15, "human-misuse": 0.15 } }),

      opt("p-planting-window", "protocol", "Climate-matched planting window + split nitrogen",
        { yieldStability: 0.12, soilHealth: 0.0, affordability: 0.04, stressTolerance: 0.10, nitrogenUseEfficiency: 0.16, soilDepletionRisk: -0.08, waterDrawdownRisk: -0.04, supplyDependency: 0 },
        0.10, attrs(0.90, 0.85, 0.80, 0.85),
        { mitigations: { weather: 0.30, "human-misuse": 0.10 } }),
      opt("p-max-yield", "protocol", "Maximum-input continuous cropping",
        { yieldStability: 0.08, soilHealth: -0.12, affordability: -0.10, stressTolerance: 0.04, nitrogenUseEfficiency: 0.02, soilDepletionRisk: 0.22, waterDrawdownRisk: 0.18, supplyDependency: 0.08 },
        0.28, attrs(0.75, 0.75, 0.40, 0.50),
        { mitigations: {}, note: "Short-term yield at the cost of soil and water; rejected on anti-metrics." }),
      opt("p-regenerative", "protocol", "Regenerative rotation + organic amendment + pest rotation",
        { yieldStability: 0.08, soilHealth: 0.20, affordability: 0.0, stressTolerance: 0.06, nitrogenUseEfficiency: 0.10, soilDepletionRisk: -0.16, waterDrawdownRisk: -0.06, supplyDependency: 0 },
        0.14, attrs(0.85, 0.85, 0.90, 0.80),
        { mitigations: { weather: 0.20, mutation: 0.15, "human-misuse": 0.15 } }),

      opt("d-coop-seed", "delivery", "Community seed bank + training",
        { yieldStability: 0.06, soilHealth: 0.04, affordability: 0.18, stressTolerance: 0.04, nitrogenUseEfficiency: 0.02, soilDepletionRisk: -0.02, waterDrawdownRisk: 0, supplyDependency: -0.20 },
        0.12, attrs(0.90, 0.90, 0.85, 0.85),
        { mitigations: { "human-misuse": 0.20, weather: 0.10 } }),
      opt("d-imported", "delivery", "Imported seed + proprietary package",
        { yieldStability: 0.10, soilHealth: 0.0, affordability: -0.16, stressTolerance: 0.06, nitrogenUseEfficiency: 0.04, soilDepletionRisk: 0.04, waterDrawdownRisk: 0.04, supplyDependency: 0.25 },
        0.34, attrs(0.60, 0.30, 0.40, 0.50), { mitigations: { mutation: 0.10 } }),
      opt("d-local-nursery", "delivery", "District nursery + extension service",
        { yieldStability: 0.05, soilHealth: 0.02, affordability: 0.08, stressTolerance: 0.06, nitrogenUseEfficiency: 0.04, soilDepletionRisk: 0, waterDrawdownRisk: -0.02, supplyDependency: -0.10 },
        0.14, attrs(0.90, 0.85, 0.80, 0.80),
        { mitigations: { weather: 0.15, "human-misuse": 0.20, mutation: 0.05 } }),
    ],
  },

  scenarios: [
    scenario("ag-weather", "weather", "Compound drought + heatwave + erratic rainfall", 0.75, 0.65,
      ["yieldStability", "stressTolerance", "waterDrawdownRisk"], "The same season delivers drought and heat at flowering."),
    scenario("ag-pest", "mutation", "New pest biotype / pathogen race", 0.65, 0.55,
      ["yieldStability", "stressTolerance"], "A virulent race overcomes the deployed resistance genes."),
    scenario("ag-sensor", "sensor-drift", "Forecast and remote-sensing drift", 0.50, 0.50,
      ["yieldStability", "nitrogenUseEfficiency"], "Cloud cover, calibration drift or stale advisories mis-time operations."),
    scenario("ag-inputs", "manufacturing-tolerance", "Seed and input quality variation", 0.50, 0.45,
      ["yieldStability", "nitrogenUseEfficiency"], "Poor germination or off-spec amendments at the low end of tolerance."),
    scenario("ag-misuse", "human-misuse", "Late planting and misapplied inputs", 0.60, 0.55,
      ["yieldStability", "soilHealth", "soilDepletionRisk"], "Advisory ignored or inputs applied at the wrong rate/time."),
    scenario("ag-soil", "soil-shock", "Soil degradation and nutrient mining", 0.60, 0.50,
      ["soilHealth", "soilDepletionRisk", "yieldStability"], "Repeated harvest removes nutrients faster than they are replaced."),
  ],

  killCriteria: [
    kill("ag-kill-yield", "yieldStability", "<", 0.52, "Stressed yield stability falls below 0.52: stop this branch."),
    kill("ag-kill-soil", "soilHealth", "<", 0.48, "Stressed soil health falls below 0.48: stop this branch."),
    kill("ag-kill-depletion", "soilDepletionRisk", ">", 0.65, "Stressed soil depletion exceeds 0.65: stop this branch."),
  ],

  oracle: {
    tier_1_fast_cheap: "Speed-breeding chamber + microfluidic root-zone phenotyping (days-weeks)",
    tier_2_mid_fidelity: "Controlled field plots with hyperspectral drone phenotyping and soil assays (one season)",
    tier_3_ground_truth: "Multi-season, multi-location smallholder field trials with yield and soil records (years)",
    batch_budget: 10,
    tierCostUnits: { 1: 1, 2: 5, 3: 30 },
    tierFidelity: { 1: 0.80, 2: 0.90, 3: 0.98 },
  },
  clock: {
    tier1Days: 14, tier2Days: 120, tier3Days: 730,
    accelerationTarget: "Cut one-season phenotyping to weeks in speed-breeding chambers; multi-season field truth stays slow.",
  },

  causalModel: {
    nodes: [
      { id: "genotype", label: "Genotype / trait stack", kind: "intervention", scale: "gene" },
      { id: "agronomy", label: "Agronomic practice", kind: "intervention", scale: "field" },
      { id: "root_flux", label: "Root-zone water & nutrient flux", kind: "hidden", scale: "root-zone" },
      { id: "microbiome", label: "Soil microbiome & nutrient cycling", kind: "hidden", scale: "root-zone" },
      { id: "pest_pressure", label: "Pest / pathogen pressure", kind: "mechanism", scale: "landscape" },
      { id: "crop_growth", label: "Crop growth & stress response", kind: "mechanism", scale: "plant" },
      { id: "yield", label: "Harvested yield", kind: "observable", scale: "field" },
      { id: "soil_state", label: "Soil carbon / nutrient stock", kind: "observable", scale: "field" },
      { id: "next_season", label: "Next-season initial state", kind: "outcome", scale: "season" },
    ],
    edges: [
      { from: "genotype", to: "crop_growth", sign: "+", delay: "one season", mechanism: "stress-tolerance traits" },
      { from: "agronomy", to: "root_flux", sign: "+", delay: "days", mechanism: "water/nitrogen timing and placement" },
      { from: "microbiome", to: "root_flux", sign: "+", delay: "weeks", mechanism: "nutrient mineralisation and fixation" },
      { from: "agronomy", to: "microbiome", sign: "+", delay: "months", mechanism: "residue, rotation and organic amendment" },
      { from: "root_flux", to: "crop_growth", sign: "+", delay: "days", mechanism: "uptake limited by the scarcest resource" },
      { from: "pest_pressure", to: "crop_growth", sign: "-", delay: "weeks", mechanism: "herbivory and disease loss" },
      { from: "crop_growth", to: "yield", sign: "+", delay: "one season", mechanism: "biomass accumulation" },
      { from: "crop_growth", to: "pest_pressure", sign: "+", delay: "weeks", mechanism: "more host biomass and pest reproduction" },
      { from: "yield", to: "soil_state", sign: "-", delay: "one season", mechanism: "nutrient export at harvest" },
      { from: "soil_state", to: "next_season", sign: "+", delay: "one season", mechanism: "carry-over of fertility and pest reservoirs" },
    ],
  },

  defaultProblem: {
    id: "agriculture-climate-resilient-cereal",
    title: "Climate-resilient smallholder cereal system",
    target: "Design a layered cereal system that stabilises yield under combined drought, heat and pest pressure while regenerating soil and remaining affordable without fragile supply chains.",
  },

  policy: COMMON_POLICY,
};
