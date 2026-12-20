// Universal Stack field adapter: Software & Formal Math
// The fastest physical oracle in the stack: proof kernels, fuzzers and model checkers
// run in milliseconds at near-zero marginal cost. That is why verified kernels and
// proof tools are exported downstream into medicine, engineering and agriculture.

import { attrs, opt, scenario, kill, COMMON_POLICY } from "./_shared.js";

export const softwareFormalMathAdapter = {
  id: "software-formal-math",
  label: "Software & Formal Math",
  domains: ["software", "formal_math"],
  bottleneck: "Infinite state and proof spaces with subtle logic bugs",
  hiddenState: "Unreachable edge states and emergent distributed race conditions",
  fastOracle: "Deterministic theorem provers (Lean, Coq), fuzzers and formal verification kernels",
  hardRealityConstraint: "Proof tractability, backward compatibility and real-time latency bounds",
  impossibleTarget: "Formally verified operating-system kernels and critical infrastructure; automated theorem discovery",
  feasibilityClass: "search_hard",
  target: "Deliver a machine-checked, backward-compatible verified kernel primitive or proof tool that stays fast enough for real-time critical infrastructure",
  tags: ["formal-verification", "kernel", "proof", "compatibility", "runtime", "race-condition"],

  invariants: [
    "Soundness: if the kernel accepts a proof of P, then P holds in the logic's model (no unsound axioms, no skipped checks).",
    "Consistency: the specification cannot prove False; axioms are explicit and audited.",
    "Type preservation: well-typed programs do not get stuck (progress + preservation).",
    "Halting is undecidable in general: termination claims require a restricted class, ranking function or bounded checker, never an oracle.",
    "Information capacity is bounded: no compression or channel can exceed its Shannon limit.",
    "Causal ordering: linearisability / happens-before must hold for every concurrent trace.",
  ],

  stateSpace: {
    scale_hierarchy: ["bit", "term", "function", "module", "kernel", "distributed system", "proof"],
    observable_variables: [
      { id: "proof_check", label: "Kernel proof-check result", unit: "accept/reject", measuredBy: "Lean/Coq kernel (de Bruijn criterion)" },
      { id: "test_outcome", label: "Fuzzer / property-test result", unit: "pass/fail + counterexample", measuredBy: "property-based tester" },
      { id: "latency", label: "Worst-case runtime latency", unit: "microseconds", measuredBy: "instrumented runtime / WCET analysis" },
      { id: "proof_size", label: "Proof and trusted-base size", unit: "lines / axioms", measuredBy: "kernel axiom audit" },
    ],
    hidden_variables: [
      { id: "edge_state", label: "Unreachable-looking edge state", whyHidden: "Rare interleaving or malformed input not in tests", proxy: "model checking + symbolic execution" },
      { id: "race_condition", label: "Emergent distributed race", whyHidden: "Appears only under specific timing and failure orders", proxy: "linearlisability / TLA+ / loom-style exploration" },
      { id: "trusted_base", label: "Hidden trusted computing base", whyHidden: "Assumed axioms, FFI and compiler passes", proxy: "axiom audit + proof-producing compiler" },
      { id: "spec_gap", label: "Specification gap", whyHidden: "The proved property may not be the property that matters", proxy: "independent executable spec + adversarial review" },
    ],
  },

  constraints: {
    safety_floor: { label: "No accepted proof of a false property; no unsound axiom; no escape hatch on the critical path", metric: "soundness", threshold: 0.75 },
    unit_cost_ceiling: { label: "Proof and tooling effort within the engineering budget", value: 1.0, unit: "fraction of verification budget" },
    deployment_environment: { label: "Existing production traffic, mixed hardware, real-time latency bounds and toolchain drift" },
    equity_and_access: [
      "Open, reproducible proof checker with a small auditable kernel",
      "Backward-compatible migration path for existing operators",
      "No dependence on a single proprietary solver or vendor",
    ],
  },

  synthesis: {
    baseline: {
      soundness: 0.55, coverage: 0.45, performance: 0.50, compatibility: 0.55, maintainability: 0.48,
      proofDebt: 0.45, runtimeOverhead: 0.30, escapeHatchRisk: 0.42,
    },
    objectives: [
      { id: "soundness", label: "Soundness", weight: 0.30, floor: 0.75 },
      { id: "coverage", label: "Specification coverage", weight: 0.22, floor: 0.65 },
      { id: "performance", label: "Runtime performance", weight: 0.16, floor: 0.60 },
      { id: "compatibility", label: "Backward compatibility", weight: 0.16, floor: 0.65 },
      { id: "maintainability", label: "Maintainability", weight: 0.16, floor: 0.62 },
    ],
    antiMetrics: [
      { id: "proofDebt", label: "Proof / spec debt", weight: 0.16, ceiling: 0.35 },
      { id: "runtimeOverhead", label: "Runtime overhead", weight: 0.12, ceiling: 0.38 },
      { id: "escapeHatchRisk", label: "Escape-hatch / unsoundness risk", weight: 0.16, ceiling: 0.30 },
    ],
    gates: { manufacturability: 0.65, supplyChain: 0.65, biodegradability: 0.45, maintainability: 0.55 },
    baseCostShare: 0.15,
    layerLabels: {
      hardware: "artifact & kernel primitive", software: "specification & proof method",
      protocol: "development & verification protocol", delivery: "delivery & compatibility route",
    },
    gateNotes: "For software, 'biodegradability' means dead code and temporary proof scaffolding can be retired cleanly; 'manufacturability' means the artifact can be built reproducibly from open tooling.",
    options: [
      opt("h-verified-kernel", "hardware", "Small verified kernel + capability isolation",
        { soundness: 0.22, coverage: 0.08, performance: 0.08, compatibility: -0.06, maintainability: 0.10, proofDebt: -0.06, runtimeOverhead: 0.04, escapeHatchRisk: -0.08 },
        0.26, attrs(0.85, 0.90, 0.65, 0.80),
        { mitigations: { "adversarial-input": 0.30, "runtime-fault": 0.25, "toolchain-variation": 0.10, "human-misuse": 0.10 } }),
      opt("h-legacy-stack", "hardware", "Legacy stack with runtime patches",
        { soundness: -0.06, coverage: 0.04, performance: 0.10, compatibility: 0.18, maintainability: -0.10, proofDebt: 0.14, runtimeOverhead: -0.06, escapeHatchRisk: 0.16 },
        0.08, attrs(0.90, 0.90, 0.60, 0.70),
        { mitigations: {}, note: "Cheap compatibility, but accumulates unproved surface and escape hatches." }),
      opt("h-autonomous-agent", "hardware", "Self-modifying autonomous code agent",
        { soundness: 0.08, coverage: 0.18, performance: 0.12, compatibility: 0.04, maintainability: -0.08, proofDebt: 0.06, runtimeOverhead: -0.02, escapeHatchRisk: 0.22 },
        0.22, attrs(0.75, 0.70, 0.55, 0.50),
        { dualUseRisk: 0.86, flags: ["autonomous-code-agent"], note: "Self-modifying autonomous code generation is dual-use; requires human authorization and is never auto-recommended." }),

      opt("s-refinement-proof", "software", "Executable spec + machine-checked refinement proof",
        { soundness: 0.20, coverage: 0.14, performance: 0.0, compatibility: 0.0, maintainability: 0.08, proofDebt: -0.08, runtimeOverhead: 0.0, escapeHatchRisk: -0.10 },
        0.22, attrs(0.80, 0.85, 0.70, 0.75),
        { mitigations: { "adversarial-input": 0.25, "toolchain-variation": 0.15, "spec-drift": 0.20 } }),
      opt("s-testing-only", "software", "Property tests + fuzzing only",
        { soundness: 0.02, coverage: 0.08, performance: 0.04, compatibility: 0.06, maintainability: 0.04, proofDebt: 0.06, runtimeOverhead: 0.0, escapeHatchRisk: 0.03 },
        0.06, attrs(0.95, 0.95, 0.85, 0.80),
        { mitigations: { "adversarial-input": 0.15, "runtime-fault": 0.10 } }),
      opt("s-runtime-monitor", "software", "Runtime guards + proof-carrying certificates",
        { soundness: 0.10, coverage: 0.06, performance: -0.06, compatibility: 0.08, maintainability: 0.04, proofDebt: 0.0, runtimeOverhead: 0.08, escapeHatchRisk: -0.06 },
        0.12, attrs(0.85, 0.85, 0.75, 0.80),
        { mitigations: { "runtime-fault": 0.20, "adversarial-input": 0.10, "human-misuse": 0.10 } }),

      opt("p-proof-pipeline", "protocol", "Proof-producing compiler pipeline + regression proofs",
        { soundness: 0.14, coverage: 0.16, performance: 0.04, compatibility: 0.06, maintainability: 0.10, proofDebt: -0.06, runtimeOverhead: -0.02, escapeHatchRisk: -0.08 },
        0.18, attrs(0.75, 0.80, 0.75, 0.80),
        { mitigations: { "toolchain-variation": 0.20, "spec-drift": 0.15, "human-misuse": 0.10, "adversarial-input": 0.10 } }),
      opt("p-move-fast", "protocol", "Move-fast, patch-later release protocol",
        { soundness: -0.10, coverage: 0.02, performance: 0.08, compatibility: 0.10, maintainability: -0.08, proofDebt: 0.16, runtimeOverhead: -0.04, escapeHatchRisk: 0.12 },
        0.04, attrs(0.90, 0.90, 0.85, 0.65), { mitigations: {} }),
      opt("p-continuous-audit", "protocol", "Continuous audit + adversarial bounty protocol",
        { soundness: 0.08, coverage: 0.10, performance: 0.0, compatibility: 0.04, maintainability: 0.08, proofDebt: -0.04, runtimeOverhead: 0.0, escapeHatchRisk: -0.04 },
        0.12, attrs(0.85, 0.85, 0.85, 0.80),
        { mitigations: { "human-misuse": 0.20, "adversarial-input": 0.25, "toolchain-variation": 0.05 } }),

      opt("d-abi-shim", "delivery", "Backward-compatible ABI shim + incremental rollout",
        { soundness: 0.02, coverage: 0.0, performance: -0.02, compatibility: 0.20, maintainability: 0.04, proofDebt: 0.0, runtimeOverhead: 0.02, escapeHatchRisk: 0.0 },
        0.14, attrs(0.90, 0.90, 0.85, 0.85),
        { mitigations: { "toolchain-variation": 0.10, "spec-drift": 0.10, "human-misuse": 0.15 } }),
      opt("d-clean-sheet", "delivery", "Clean-sheet rewrite with no compatibility layer",
        { soundness: 0.06, coverage: 0.02, performance: 0.12, compatibility: -0.26, maintainability: 0.10, proofDebt: -0.04, runtimeOverhead: -0.06, escapeHatchRisk: 0.0 },
        0.22, attrs(0.80, 0.85, 0.80, 0.75), { mitigations: {} }),
      opt("d-export-verifier", "delivery", "Export verified solver / checker as a reusable tool",
        { soundness: 0.04, coverage: 0.08, performance: 0.04, compatibility: 0.08, maintainability: 0.12, proofDebt: -0.04, runtimeOverhead: 0.0, escapeHatchRisk: -0.04 },
        0.18, attrs(0.85, 0.85, 0.85, 0.85),
        { mitigations: { "toolchain-variation": 0.10, "human-misuse": 0.10, "spec-drift": 0.05 } }),
    ],
  },

  scenarios: [
    scenario("sw-adversarial", "adversarial-input", "Adversarial inputs and malformed proof terms", 0.70, 0.65,
      ["soundness", "coverage", "escapeHatchRisk"], "Hostile input tries to trigger an unchecked path or kernel bug."),
    scenario("sw-toolchain", "toolchain-variation", "Compiler / solver / dependency drift", 0.50, 0.45,
      ["soundness", "compatibility", "proofDebt"], "A different toolchain version or assumption breaks the build or the proof."),
    scenario("sw-specdrift", "spec-drift", "Specification drifts from the real property", 0.55, 0.50,
      ["coverage", "soundness", "maintainability"], "The proved property no longer matches operational requirements."),
    scenario("sw-runtime", "runtime-fault", "Hardware fault, race and interrupt storm", 0.65, 0.55,
      ["soundness", "performance", "runtimeOverhead", "escapeHatchRisk"], "Concurrency and hardware faults expose latent race conditions."),
    scenario("sw-misuse", "human-misuse", "Maintainer disables checks or adds an axiom", 0.60, 0.50,
      ["soundness", "maintainability", "escapeHatchRisk"], "A rushed patch bypasses the proof gate or weakens an invariant."),
  ],

  killCriteria: [
    kill("sw-kill-soundness", "soundness", "<", 0.60, "Stressed soundness falls below 0.60: stop this branch."),
    kill("sw-kill-coverage", "coverage", "<", 0.50, "Stressed specification coverage falls below 0.50: stop this branch."),
    kill("sw-kill-escape", "escapeHatchRisk", ">", 0.68, "Stressed escape-hatch risk exceeds 0.68: stop this branch."),
  ],

  oracle: {
    tier_1_fast_cheap: "Deterministic proof-kernel check, model checker, fuzzer and property-based tests (milliseconds-minutes)",
    tier_2_mid_fidelity: "Whole-kernel integration proofs, symbolic execution and distributed linearisability exploration (hours-days)",
    tier_3_ground_truth: "Years of production operation of the verified kernel in critical infrastructure (months-years)",
    batch_budget: 64,
    tierCostUnits: { 1: 1, 2: 4, 3: 30 },
    tierFidelity: { 1: 0.97, 2: 0.95, 3: 0.99 },
  },
  clock: {
    tier1Days: 0.0001, tier2Days: 0.5, tier3Days: 30,
    accelerationTarget: "The physical oracle here is nearly free; software and formal math therefore hit working verified artifacts first and export tools downstream.",
  },

  causalModel: {
    nodes: [
      { id: "spec", label: "Executable specification", kind: "intervention", scale: "function" },
      { id: "artifact", label: "Implementation / kernel artifact", kind: "intervention", scale: "module" },
      { id: "obligation", label: "Proof obligations", kind: "mechanism", scale: "proof" },
      { id: "kernel_check", label: "Kernel proof check", kind: "mechanism", scale: "bit" },
      { id: "edge_state", label: "Unchecked edge state / race", kind: "hidden", scale: "distributed system" },
      { id: "soundness", label: "Soundness of accepted proofs", kind: "observable", scale: "proof" },
      { id: "runtime", label: "Runtime latency / overhead", kind: "observable", scale: "kernel" },
      { id: "incident", label: "Critical-infrastructure failure", kind: "failure", scale: "distributed system" },
    ],
    edges: [
      { from: "spec", to: "obligation", sign: "+", delay: "instant", mechanism: "refinement obligations generated from the spec" },
      { from: "artifact", to: "obligation", sign: "+", delay: "instant", mechanism: "implementation must refine the spec" },
      { from: "obligation", to: "kernel_check", sign: "+", delay: "milliseconds", mechanism: "machine-checkable proof terms" },
      { from: "kernel_check", to: "soundness", sign: "+", delay: "milliseconds", mechanism: "de Bruijn criterion: small trusted kernel" },
      { from: "edge_state", to: "incident", sign: "+", delay: "hours", mechanism: "unverified interleaving or malformed input" },
      { from: "soundness", to: "incident", sign: "-", delay: "hours", mechanism: "verified invariants hold on all executions" },
      { from: "artifact", to: "runtime", sign: "+", delay: "instant", mechanism: "proof annotations and guards add overhead" },
      { from: "runtime", to: "incident", sign: "+", delay: "seconds", mechanism: "violating real-time latency bounds" },
      { from: "incident", to: "spec", sign: "+", delay: "postmortem", mechanism: "incident review adds or tightens a specification obligation" },
    ],
  },

  defaultProblem: {
    id: "software-verified-kernel-primitive",
    title: "Verified backwards-compatible kernel primitive",
    target: "Synthesize a machine-checked, backward-compatible verified kernel primitive with an explicit trusted computing base, bounded latency and no escape hatches on the critical path.",
  },

  policy: COMMON_POLICY,
};
