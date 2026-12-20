// Universal Stack field adapter: Energy & Materials
// Core bottleneck: combinatorial alloy / catalyst space and slow degradation tests.
// Hard truth: 10,000+ cycle durability and earth-abundant supply, not a champion first cycle.

import { attrs, opt, scenario, kill, COMMON_POLICY } from "./_shared.js";

export const energyMaterialsAdapter = {
  id: "energy-materials",
  label: "Energy & Materials",
  domains: ["energy", "materials"],
  bottleneck: "Combinatorial space of alloys and catalysts with slow degradation feedback",
  hiddenState: "Catalyst surface reconstruction, ion-transport bottlenecks and cycle aging over 10,000+ cycles",
  fastOracle: "Autonomous robotic synthesis and electrochemistry test lines (parallel coin cells / micro-reactors)",
  hardRealityConstraint: "Earth-abundant elements, recyclability and capital payback over real operating life",
  impossibleTarget: "Cheap green-hydrogen catalysts with precious-metal performance; ultra-long-duration seasonal grid storage at near-zero cost",
  feasibilityClass: "search_hard",
  target: "Discover a durable, earth-abundant electrochemical stack that converts intermittent renewables into low-cost hydrogen or long-duration storage",
  tags: ["catalyst", "electrolyte", "hydrogen", "battery", "cycle life", "earth-abundant"],

  invariants: [
    "Conservation of charge and mass: electrons and atoms balance across every half-reaction.",
    "Faraday's law: charge passed sets the stoichiometric product rate; efficiency cannot exceed 100%.",
    "Nernst / thermodynamic potential sets the minimum voltage; overpotential is the only room to engineer.",
    "Second law: cycle efficiency plus waste heat cannot exceed unity.",
    "Materials inventory is conserved: a closed loop balances catalyst and electrolyte losses.",
  ],

  stateSpace: {
    scale_hierarchy: ["atom", "catalytic site", "electrode", "cell", "stack", "plant", "grid"],
    observable_variables: [
      { id: "current_density", label: "Current density", unit: "A/cm2", measuredBy: "potentiostat / cycler" },
      { id: "cell_voltage", label: "Cell voltage", unit: "V", measuredBy: "potentiostat / cycler" },
      { id: "faradaic_efficiency", label: "Faradaic efficiency", unit: "%", measuredBy: "gas chromatography / coulometry" },
      { id: "capacity_fade", label: "Capacity / voltage fade", unit: "% per 1000 cycles", measuredBy: "long-duration cycling" },
    ],
    hidden_variables: [
      { id: "surface_reconstruction", label: "Catalyst surface reconstruction", whyHidden: "Operando and nanoscale; changes with potential", proxy: "operando XAS / Raman + post-mortem STEM" },
      { id: "ion_transport", label: "Ion-transport bottleneck", whyHidden: "Tortuous pore network and concentration gradients", proxy: "EIS + micro-electrode mapping" },
      { id: "interphase_growth", label: "SEI / passivation layer growth", whyHidden: "Thin, evolving and unstable in air", proxy: "cryo-EM, XPS and coulombic efficiency tracking" },
      { id: "impurity_poisoning", label: "Trace-metal / impurity poisoning", whyHidden: "Feedstock-dependent at ppm levels", proxy: "ICP-MS feed analysis + controlled dosing" },
    ],
  },

  constraints: {
    safety_floor: { label: "No flammable/toxic failure pathway or thermal runaway above the safety floor", metric: "durability", threshold: 0.64 },
    unit_cost_ceiling: { label: "Installed stack cost within the capital ceiling for the target market", value: 1.0, unit: "fraction of cost ceiling" },
    deployment_environment: { label: "Humid or variable-temperature field conditions; intermittent renewable input" },
    equity_and_access: [
      "Earth-abundant elements with diversified, non-coercive supply chains",
      "Recyclable / recoverable catalyst and electrolyte at end of life",
      "Capital payback within the operating life of the asset",
    ],
  },

  synthesis: {
    baseline: {
      efficiency: 0.50, durability: 0.42, earthAbundance: 0.55, recyclability: 0.46, capex: 0.40,
      preciousMetalLoading: 0.42, degradationRisk: 0.48, embodiedCarbon: 0.50,
    },
    objectives: [
      { id: "efficiency", label: "Energy efficiency", weight: 0.28, floor: 0.68 },
      { id: "durability", label: "Cycle durability", weight: 0.25, floor: 0.64 },
      { id: "earthAbundance", label: "Earth abundance", weight: 0.18, floor: 0.65 },
      { id: "recyclability", label: "Recyclability", weight: 0.14, floor: 0.60 },
      { id: "capex", label: "Capital efficiency", weight: 0.15, floor: 0.58 },
    ],
    antiMetrics: [
      { id: "preciousMetalLoading", label: "Precious-metal loading", weight: 0.16, ceiling: 0.32 },
      { id: "degradationRisk", label: "Degradation risk", weight: 0.16, ceiling: 0.38 },
      { id: "embodiedCarbon", label: "Embodied carbon", weight: 0.12, ceiling: 0.48 },
    ],
    gates: { manufacturability: 0.60, supplyChain: 0.60, biodegradability: 0.35, maintainability: 0.55 },
    baseCostShare: 0.15,
    layerLabels: {
      hardware: "active materials & stack", software: "discovery & control loop",
      protocol: "operating protocol", delivery: "supply & end-of-life route",
    },
    options: [
      opt("h-earth-abundant", "hardware", "Earth-abundant catalyst + stack (Ni/Fe/Co)",
        { efficiency: 0.16, durability: 0.06, earthAbundance: 0.18, recyclability: 0.06, capex: 0.10, preciousMetalLoading: -0.28, degradationRisk: -0.06, embodiedCarbon: -0.04 },
        0.20, attrs(0.85, 0.85, 0.50, 0.70),
        { mitigations: { corrosion: 0.20, weather: 0.10, "manufacturing-tolerance": 0.10 }, note: "No Ir/Pt needed; activity depends on surface and electrode engineering." }),
      opt("h-precious", "hardware", "Precious-metal PEM stack (Ir/Pt)",
        { efficiency: 0.26, durability: 0.12, earthAbundance: -0.28, recyclability: 0.08, capex: -0.22, preciousMetalLoading: 0.42, degradationRisk: -0.04, embodiedCarbon: 0.02 },
        0.48, attrs(0.60, 0.35, 0.40, 0.50),
        { mitigations: { corrosion: 0.15 }, note: "Best first-cycle efficiency; rejected on supply, cost and precious-metal ceilings." }),
      opt("h-flow-stack", "hardware", "Long-duration flow stack (earth-abundant redox couples)",
        { efficiency: 0.08, durability: 0.22, earthAbundance: 0.12, recyclability: 0.06, capex: -0.10, preciousMetalLoading: -0.18, degradationRisk: -0.10, embodiedCarbon: 0.0 },
        0.30, attrs(0.75, 0.80, 0.45, 0.65),
        { mitigations: { weather: 0.10, corrosion: 0.15, "human-misuse": 0.10 }, note: "Decouples power and energy for seasonal storage." }),

      opt("s-autonomous-lab", "software", "Autonomous robotic synthesis + electrochemistry loop",
        { efficiency: 0.10, durability: 0.10, earthAbundance: 0.02, recyclability: 0.0, capex: 0.02, preciousMetalLoading: -0.04, degradationRisk: -0.08, embodiedCarbon: -0.02 },
        0.12, attrs(0.90, 0.85, 0.90, 0.80),
        { mitigations: { "manufacturing-tolerance": 0.15, "sensor-drift": 0.20, "human-misuse": 0.10 } }),
      opt("s-static-dft", "software", "Static DFT screening only",
        { efficiency: 0.06, durability: 0.02, earthAbundance: 0.04, recyclability: 0.0, capex: 0.0, preciousMetalLoading: -0.02, degradationRisk: 0.0, embodiedCarbon: 0.0 },
        0.04, attrs(0.90, 0.90, 0.90, 0.80), { mitigations: {} }),
      opt("s-multiscale-twin", "software", "Multiscale degradation + transport digital twin",
        { efficiency: 0.06, durability: 0.10, earthAbundance: 0.0, recyclability: 0.0, capex: 0.0, preciousMetalLoading: 0.0, degradationRisk: -0.10, embodiedCarbon: 0.0 },
        0.10, attrs(0.90, 0.85, 0.90, 0.80),
        { mitigations: { "sensor-drift": 0.20, corrosion: 0.15, weather: 0.10 } }),

      opt("p-cycling", "protocol", "Pulsed operating protocol matched to renewables",
        { efficiency: 0.08, durability: 0.16, earthAbundance: 0.0, recyclability: 0.0, capex: 0.06, preciousMetalLoading: 0.0, degradationRisk: -0.14, embodiedCarbon: -0.02 },
        0.10, attrs(0.85, 0.85, 0.70, 0.80),
        { mitigations: { corrosion: 0.20, "sensor-drift": 0.10, "human-misuse": 0.10, weather: 0.15 } }),
      opt("p-continuous", "protocol", "Nameplate continuous operation",
        { efficiency: 0.10, durability: -0.06, earthAbundance: 0.0, recyclability: 0.0, capex: 0.08, preciousMetalLoading: 0.0, degradationRisk: 0.12, embodiedCarbon: 0.0 },
        0.06, attrs(0.90, 0.90, 0.70, 0.80), { mitigations: {} }),
      opt("p-recovery", "protocol", "Design-for-disassembly + catalyst recovery protocol",
        { efficiency: 0.0, durability: 0.04, earthAbundance: 0.02, recyclability: 0.28, capex: -0.02, preciousMetalLoading: -0.10, degradationRisk: -0.02, embodiedCarbon: -0.06 },
        0.14, attrs(0.75, 0.80, 0.80, 0.75),
        { mitigations: { "human-misuse": 0.10, "manufacturing-tolerance": 0.05 } }),

      opt("d-recycled-supply", "delivery", "Regional recycled-materials supply chain",
        { efficiency: 0.0, durability: 0.0, earthAbundance: 0.14, recyclability: 0.08, capex: 0.08, preciousMetalLoading: -0.04, degradationRisk: 0.0, embodiedCarbon: -0.10 },
        0.10, attrs(0.90, 0.88, 0.75, 0.85),
        { mitigations: { weather: 0.15, "human-misuse": 0.10 } }),
      opt("d-imported-critical", "delivery", "Imported critical-mineral supply chain",
        { efficiency: 0.04, durability: 0.0, earthAbundance: -0.08, recyclability: -0.04, capex: -0.08, preciousMetalLoading: 0.08, degradationRisk: 0.0, embodiedCarbon: 0.10 },
        0.28, attrs(0.50, 0.30, 0.30, 0.45), { mitigations: {} }),
      opt("d-local-remfg", "delivery", "Local remanufacturing and take-back network",
        { efficiency: 0.0, durability: 0.06, earthAbundance: 0.04, recyclability: 0.16, capex: 0.04, preciousMetalLoading: -0.06, degradationRisk: -0.02, embodiedCarbon: -0.08 },
        0.14, attrs(0.80, 0.80, 0.75, 0.80),
        { mitigations: { corrosion: 0.10, "human-misuse": 0.15 } }),
    ],
  },

  scenarios: [
    scenario("en-weather", "weather", "Intermittent renewables with heat and humidity", 0.70, 0.65,
      ["efficiency", "durability", "degradationRisk"], "Variable input and ambient extremes accelerate degradation and cut efficiency."),
    scenario("en-corrosion", "corrosion", "10,000-cycle degradation and impurity poisoning", 0.70, 0.60,
      ["durability", "efficiency", "degradationRisk"], "Surface reconstruction, passivation and trace impurities accumulate over cycles."),
    scenario("en-sensor", "sensor-drift", "Electrochemistry sensor / MEA drift", 0.50, 0.50,
      ["efficiency", "durability", "degradationRisk"], "Biased efficiency or impedance readings mis-time operating decisions."),
    scenario("en-manufacturing", "manufacturing-tolerance", "Electrode lot and coating variation", 0.50, 0.45,
      ["efficiency", "durability", "degradationRisk"], "Worst-case loading and thickness variation at the factory limits."),
    scenario("en-misuse", "human-misuse", "Overcharge, contaminated feed, skipped service", 0.60, 0.50,
      ["durability", "efficiency", "degradationRisk"], "Operator error drives the stack outside its safe operating window."),
    scenario("en-supply", "supply-shock", "Critical-mineral supply disruption", 0.60, 0.40,
      ["earthAbundance", "capex", "preciousMetalLoading"], "Export restriction or price spike hits scarce input dependence."),
  ],

  killCriteria: [
    kill("en-kill-efficiency", "efficiency", "<", 0.52, "Stressed efficiency falls below 0.52: stop this branch."),
    kill("en-kill-durability", "durability", "<", 0.50, "Stressed cycle durability falls below 0.50: stop this branch."),
    kill("en-kill-degradation", "degradationRisk", ">", 0.68, "Stressed degradation risk exceeds 0.68: stop this branch."),
  ],

  oracle: {
    tier_1_fast_cheap: "Autonomous robotic synthesis + parallel coin-cell / micro-reactor screening (hours-days)",
    tier_2_mid_fidelity: "Stack-level cycling and accelerated stress tests with operando diagnostics (weeks-months)",
    tier_3_ground_truth: "Pilot plant / field deployment over 10,000+ cycles and multi-season operation (months-years)",
    batch_budget: 24,
    tierCostUnits: { 1: 1, 2: 4, 3: 25 },
    tierFidelity: { 1: 0.84, 2: 0.93, 3: 0.99 },
  },
  clock: {
    tier1Days: 0.5, tier2Days: 14, tier3Days: 730,
    accelerationTarget: "Close the synthesis-electrochemistry loop in days; 10,000-cycle and field durability remain the slow clock.",
  },

  causalModel: {
    nodes: [
      { id: "composition", label: "Composition & architecture", kind: "intervention", scale: "atom" },
      { id: "surface", label: "Active-site / surface state", kind: "hidden", scale: "catalytic site" },
      { id: "transport", label: "Ion / electron transport", kind: "hidden", scale: "electrode" },
      { id: "overpotential", label: "Overpotential & faradaic losses", kind: "mechanism", scale: "cell" },
      { id: "degradation", label: "Degradation & poisoning", kind: "mechanism", scale: "cell" },
      { id: "efficiency", label: "Measured efficiency", kind: "observable", scale: "stack" },
      { id: "cycle_life", label: "Cycle life / fade", kind: "observable", scale: "stack" },
      { id: "cost", label: "Levelised cost", kind: "outcome", scale: "plant" },
    ],
    edges: [
      { from: "composition", to: "surface", sign: "+", delay: "hours", mechanism: "precursor synthesis and activation" },
      { from: "composition", to: "transport", sign: "+", delay: "hours", mechanism: "porosity and electrode thickness" },
      { from: "surface", to: "overpotential", sign: "-", delay: "seconds", mechanism: "exchange current density" },
      { from: "transport", to: "overpotential", sign: "+", delay: "seconds", mechanism: "ohmic and concentration loss" },
      { from: "overpotential", to: "efficiency", sign: "-", delay: "seconds", mechanism: "voltage efficiency" },
      { from: "surface", to: "degradation", sign: "+", delay: "cycles", mechanism: "dissolution / reconstruction" },
      { from: "degradation", to: "surface", sign: "-", delay: "cycles", mechanism: "active-site loss and passivation reduce accessible surface" },
      { from: "degradation", to: "overpotential", sign: "+", delay: "cycles", mechanism: "loss of active area" },
      { from: "degradation", to: "cycle_life", sign: "-", delay: "cycles", mechanism: "end of useful life" },
      { from: "efficiency", to: "cost", sign: "-", delay: "months", mechanism: "energy consumption" },
      { from: "cycle_life", to: "cost", sign: "-", delay: "years", mechanism: "capital amortisation" },
    ],
  },

  defaultProblem: {
    id: "energy-earth-abundant-stack",
    title: "Durable earth-abundant electrochemical stack",
    target: "Synthesize a layered electrochemical stack that reaches high efficiency and multi-thousand-cycle durability using earth-abundant, recyclable materials with viable capital payback.",
  },

  policy: COMMON_POLICY,
};
