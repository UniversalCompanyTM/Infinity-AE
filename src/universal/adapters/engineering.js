// Universal Stack field adapter: Engineering
// Core bottleneck: multi-physics coupling and rare catastrophic edge cases.
// Hidden state lives in micro-cracks, boundary layers and fatigue, not in test averages.

import { attrs, opt, scenario, kill, COMMON_POLICY } from "./_shared.js";

export const engineeringAdapter = {
  id: "engineering",
  label: "Engineering",
  domains: ["engineering"],
  bottleneck: "Multi-physics coupling and rare catastrophic edge cases",
  hiddenState: "Micro-crack initiation, turbulent boundary layers and radiation/thermal fatigue",
  fastOracle: "Coupled FEA/CFD + digital twins -> robotic stress and wind-tunnel rigs",
  hardRealityConstraint: "Material scarcity, reparability and lifespan under harsh dust, heat and vibration",
  impossibleTarget: "Zero-cobalt extreme-density batteries; ambient-pressure superconductors; scalable fusion walls",
  feasibilityClass: "physically_bounded",
  target: "A repairable, fatigue-tolerant structure that meets performance and safety floors under harsh operating conditions",
  tags: ["structure", "fatigue", "corrosion", "repairability", "multi-physics"],

  invariants: [
    "Conservation of mass, momentum and energy across every coupled domain.",
    "Second law of thermodynamics: no passive component or cycle reduces total entropy.",
    "Fatigue life: Miner's rule damage sum(n_i/N_i) must stay below 1 across the design life.",
    "Stress equilibrium and compatibility: internal forces balance and deformations stay continuous.",
    "No test average can certify a structure; worst-case tolerances and inspection limits must pass.",
  ],

  stateSpace: {
    scale_hierarchy: ["material", "component", "assembly", "subsystem", "asset", "environment"],
    observable_variables: [
      { id: "strain", label: "Surface strain", unit: "microstrain", measuredBy: "strain gauges / fiber optics" },
      { id: "vibration", label: "Vibration spectrum", unit: "g RMS", measuredBy: "accelerometers" },
      { id: "temperature", label: "Component temperature", unit: "degC", measuredBy: "thermocouples / IR" },
      { id: "inspection", label: "Inspection findings", unit: "defect size", measuredBy: "NDT / robotic crawler" },
    ],
    hidden_variables: [
      { id: "microcrack", label: "Micro-crack initiation", whyHidden: "Sub-resolution until crack growth", proxy: "acoustic emission / dye penetrant / periodic NDT" },
      { id: "boundary_layer", label: "Turbulent boundary-layer state", whyHidden: "Never fully resolved in field conditions", proxy: "wall shear and pressure-tap arrays" },
      { id: "residual_stress", label: "Residual stress field", whyHidden: "Locked inside the material after welding/forming", proxy: "X-ray/neutron diffraction or hole drilling" },
      { id: "corrosion_pit", label: "Localised corrosion pit", whyHidden: "Initiates under coatings and crevices", proxy: "electrochemical noise and coating surveys" },
    ],
  },

  constraints: {
    safety_floor: { label: "No credible single-point failure below the ultimate safety factor", metric: "safety", threshold: 0.72 },
    unit_cost_ceiling: { label: "Installed cost within the reference budget", value: 1.0, unit: "fraction of cost ceiling" },
    deployment_environment: { label: "Dust, heat, vibration and humidity extremes; limited maintenance windows" },
    equity_and_access: [
      "Repairable with locally available standard sections and tools",
      "No sole-source scarce material or unobtainable alloy",
      "Inspectable and maintainable by the local operator workforce",
    ],
  },

  synthesis: {
    baseline: {
      performance: 0.52, safety: 0.66, reparability: 0.48, lifecycle: 0.50, economics: 0.45,
      brittleFailureRisk: 0.42, materialScarcity: 0.38, embodiedCarbon: 0.52,
    },
    objectives: [
      { id: "performance", label: "Performance", weight: 0.25, floor: 0.70 },
      { id: "safety", label: "Safety factor", weight: 0.30, floor: 0.72 },
      { id: "reparability", label: "Reparability", weight: 0.15, floor: 0.62 },
      { id: "lifecycle", label: "Design life", weight: 0.15, floor: 0.60 },
      { id: "economics", label: "Lifecycle economics", weight: 0.15, floor: 0.55 },
    ],
    antiMetrics: [
      { id: "brittleFailureRisk", label: "Brittle failure risk", weight: 0.20, ceiling: 0.40 },
      { id: "materialScarcity", label: "Material scarcity risk", weight: 0.12, ceiling: 0.45 },
      { id: "embodiedCarbon", label: "Embodied carbon risk", weight: 0.08, ceiling: 0.48 },
    ],
    gates: { manufacturability: 0.60, supplyChain: 0.60, biodegradability: 0.40, maintainability: 0.60 },
    baseCostShare: 0.12,
    layerLabels: {
      hardware: "structure / material system", software: "model & control logic",
      protocol: "inspection & maintenance protocol", delivery: "supply & construction route",
    },
    options: [
      opt("h-modular-steel", "hardware", "Modular steel-composite frame",
        { performance: 0.12, safety: 0.06, reparability: 0.22, lifecycle: 0.08, economics: 0.10, brittleFailureRisk: -0.08, materialScarcity: -0.02, embodiedCarbon: 0.02 },
        0.20, attrs(0.95, 0.90, 0.65, 0.90),
        { mitigations: { weather: 0.30, corrosion: 0.25, "manufacturing-tolerance": 0.10 }, note: "Standard sections, bolted connections and recyclable steel." }),
      opt("h-uhpc", "hardware", "Ultra-high-performance concrete shell",
        { performance: 0.18, safety: 0.10, reparability: -0.18, lifecycle: 0.18, economics: -0.12, brittleFailureRisk: 0.02, materialScarcity: 0.04, embodiedCarbon: 0.20 },
        0.38, attrs(0.70, 0.85, 0.35, 0.45),
        { mitigations: { weather: 0.20, corrosion: 0.15 }, note: "High strength, but hard to repair and carbon-intensive." }),
      opt("h-exotic-alloy", "hardware", "Metastable exotic alloy (unobtainium)",
        { performance: 0.30, safety: 0.04, reparability: -0.05, lifecycle: 0.10, economics: -0.35, brittleFailureRisk: -0.01, materialScarcity: 0.30, embodiedCarbon: 0.10 },
        0.50, attrs(0.35, 0.15, 0.30, 0.50),
        { mitigations: { weather: 0.25, corrosion: 0.30 }, note: "Excellent paper performance; supply and fabrication fail prechecks." }),

      opt("s-digital-twin", "software", "Physics-informed digital twin",
        { performance: 0.08, safety: 0.10, reparability: 0.10, lifecycle: 0.14, economics: 0.08, brittleFailureRisk: -0.12, materialScarcity: 0, embodiedCarbon: 0 },
        0.12, attrs(0.95, 0.92, 0.90, 0.85),
        { mitigations: { "sensor-drift": 0.30, weather: 0.10, "human-misuse": 0.10, "manufacturing-tolerance": 0.05 } }),
      opt("s-regression", "software", "Historical regression only",
        { performance: 0.02, safety: 0.0, reparability: 0, lifecycle: -0.02, economics: 0.04, brittleFailureRisk: 0.04, materialScarcity: 0, embodiedCarbon: 0 },
        0.04, attrs(0.90, 0.90, 0.90, 0.80), { mitigations: {} }),
      opt("s-autonomous-actuator", "software", "Unstable self-directed actuator",
        { performance: 0.20, safety: 0.06, reparability: -0.08, lifecycle: 0.04, economics: 0.02, brittleFailureRisk: 0.02, materialScarcity: 0, embodiedCarbon: 0 },
        0.16, attrs(0.75, 0.70, 0.55, 0.55),
        { dualUseRisk: 0.88, flags: ["unstable-autonomous-actuator"], note: "Unstable autonomous actuation is dual-use; requires human authorization." }),

      opt("p-predictive-maintenance", "protocol", "Predictive inspection & maintenance",
        { performance: 0.02, safety: 0.10, reparability: 0.16, lifecycle: 0.18, economics: 0.12, brittleFailureRisk: -0.10, materialScarcity: 0, embodiedCarbon: -0.04 },
        0.16, attrs(0.80, 0.80, 0.65, 0.80),
        { mitigations: { corrosion: 0.25, "sensor-drift": 0.15, "human-misuse": 0.20, weather: 0.10 } }),
      opt("p-run-to-failure", "protocol", "Run-to-failure with reactive repair",
        { performance: 0.04, safety: -0.08, reparability: -0.08, lifecycle: -0.10, economics: 0.12, brittleFailureRisk: 0.10, materialScarcity: 0, embodiedCarbon: 0 },
        0.04, attrs(0.90, 0.90, 0.80, 0.70), { mitigations: {} }),
      opt("p-redundant-monitoring", "protocol", "Redundant monitoring & fail-safe interlocks",
        { performance: 0.0, safety: 0.08, reparability: 0.04, lifecycle: 0.06, economics: -0.04, brittleFailureRisk: -0.06, materialScarcity: 0, embodiedCarbon: 0 },
        0.14, attrs(0.85, 0.85, 0.70, 0.75),
        { mitigations: { "sensor-drift": 0.20, corrosion: 0.10, "human-misuse": 0.15, weather: 0.10 } }),

      opt("d-local-fab", "delivery", "Locally fabricated / standard sections",
        { performance: 0.0, safety: 0.02, reparability: 0.12, lifecycle: 0.04, economics: 0.12, brittleFailureRisk: -0.02, materialScarcity: -0.08, embodiedCarbon: -0.10 },
        0.10, attrs(0.95, 0.90, 0.70, 0.90),
        { mitigations: { weather: 0.20, "human-misuse": 0.15, "manufacturing-tolerance": 0.15 } }),
      opt("d-imported-bespoke", "delivery", "Imported bespoke components",
        { performance: 0.08, safety: 0.02, reparability: -0.08, lifecycle: 0.0, economics: -0.12, brittleFailureRisk: -0.04, materialScarcity: 0.08, embodiedCarbon: 0.08 },
        0.30, attrs(0.55, 0.35, 0.30, 0.50),
        { mitigations: { weather: 0.05 } }),
      opt("d-modular-kit", "delivery", "Modular kit with swap-in spares",
        { performance: 0.0, safety: 0.02, reparability: 0.16, lifecycle: 0.08, economics: 0.06, brittleFailureRisk: -0.04, materialScarcity: -0.02, embodiedCarbon: -0.06 },
        0.14, attrs(0.90, 0.88, 0.65, 0.88),
        { mitigations: { corrosion: 0.10, "human-misuse": 0.15, weather: 0.15, "manufacturing-tolerance": 0.10 } }),
    ],
  },

  scenarios: [
    scenario("eng-weather", "weather", "Extreme wind, thermal cycling and dust storm", 0.70, 0.55,
      ["performance", "safety", "lifecycle"], "Worst-case environmental loads act together with thermal expansion mismatch."),
    scenario("eng-corrosion", "corrosion", "Corrosive atmosphere and fatigue cycling", 0.65, 0.60,
      ["lifecycle", "reparability", "safety", "brittleFailureRisk"], "Pitting plus cyclic stress accelerates crack initiation."),
    scenario("eng-sensor", "sensor-drift", "Sensor drift and calibration loss", 0.55, 0.55,
      ["safety", "performance"], "Control and inspection decisions rely on drifted measurements."),
    scenario("eng-manufacturing", "manufacturing-tolerance", "Worst-case fabrication tolerance", 0.55, 0.50,
      ["safety", "performance", "lifecycle"], "Joint misalignment and wall-thickness variation at tolerance limits."),
    scenario("eng-misuse", "human-misuse", "Deferred maintenance and overload", 0.60, 0.50,
      ["safety", "reparability", "performance"], "Skipped inspections, operator workarounds and unplanned overload."),
  ],

  killCriteria: [
    kill("eng-kill-performance", "performance", "<", 0.52, "Stressed performance falls below 0.52: stop this branch."),
    kill("eng-kill-safety", "safety", "<", 0.55, "Stressed safety factor falls below 0.55: stop this branch."),
    kill("eng-kill-brittle", "brittleFailureRisk", ">", 0.65, "Stressed brittle-failure risk exceeds 0.65: stop this branch."),
  ],

  oracle: {
    tier_1_fast_cheap: "Coupled FEA/CFD plus digital-twin load cases and component rigs (hours-weeks)",
    tier_2_mid_fidelity: "Robotic stress / wind-tunnel / shake-table and environmental chamber tests (weeks-months)",
    tier_3_ground_truth: "Instrumented field deployment with inspection records over service life (months-years)",
    batch_budget: 10,
    tierCostUnits: { 1: 1, 2: 5, 3: 25 },
    tierFidelity: { 1: 0.82, 2: 0.92, 3: 0.99 },
  },
  clock: {
    tier1Days: 1, tier2Days: 30, tier3Days: 1825,
    accelerationTarget: "Shorten coupled multi-physics design cycles to days; field fatigue remains the slow clock.",
  },

  causalModel: {
    nodes: [
      { id: "design", label: "Design & material choice", kind: "intervention", scale: "component" },
      { id: "load", label: "Mechanical / thermal load", kind: "mechanism", scale: "subsystem" },
      { id: "stress", label: "Local stress field", kind: "mechanism", scale: "material" },
      { id: "microcrack", label: "Micro-crack initiation", kind: "hidden", scale: "material" },
      { id: "corrosion", label: "Pit / corrosion growth", kind: "mechanism", scale: "material" },
      { id: "crack_growth", label: "Crack propagation", kind: "mechanism", scale: "component" },
      { id: "maintenance", label: "Inspection & maintenance", kind: "intervention", scale: "asset" },
      { id: "deflection", label: "Observed deflection / vibration", kind: "observable", scale: "component" },
      { id: "failure", label: "Structural failure", kind: "failure", scale: "asset" },
    ],
    edges: [
      { from: "design", to: "stress", sign: "-", delay: "instant", mechanism: "section modulus / geometry" },
      { from: "load", to: "stress", sign: "+", delay: "instant", mechanism: "equilibrium" },
      { from: "stress", to: "microcrack", sign: "+", delay: "months", mechanism: "fatigue damage accumulation" },
      { from: "corrosion", to: "microcrack", sign: "+", delay: "months", mechanism: "pit-initiated cracking" },
      { from: "microcrack", to: "crack_growth", sign: "+", delay: "months", mechanism: "fracture mechanics" },
      { from: "crack_growth", to: "failure", sign: "+", delay: "days", mechanism: "residual ligament collapse" },
      { from: "crack_growth", to: "deflection", sign: "+", delay: "days", mechanism: "stiffness loss" },
      { from: "maintenance", to: "crack_growth", sign: "-", delay: "weeks", mechanism: "detection and repair before critical size" },
      { from: "deflection", to: "maintenance", sign: "+", delay: "inspection cycles", mechanism: "condition monitoring triggers inspection and repair" },
    ],
  },

  defaultProblem: {
    id: "engineering-repairable-structure",
    title: "Repairable fatigue-tolerant structure",
    target: "Synthesize a layered structural intervention that meets performance and safety floors while remaining repairable, low-scarcity and tolerant of harsh weather, corrosion and fabrication variance.",
  },

  policy: COMMON_POLICY,
};
