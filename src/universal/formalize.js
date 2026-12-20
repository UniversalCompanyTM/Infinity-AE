// Layer 1 - Feasibility Triage & Formalization
// ----------------------------------------------------------------------------
// Before any search, audit the target against hard limits. Truly impossible
// targets (energy conservation, superluminal, halting oracle, Shannon/Carnot/
// uncertainty ceilings) are left impossible: killed or reframed to the closest
// physically legal bound. Every accepted target becomes a complete Universal
// Problem Interface contract with non-negotiable constraints.

import { getFieldAdapter, FIELD_ADAPTERS, DOMAIN_ENUM } from "./adapters/index.js";

export const UNIVERSAL_HARD_LIMIT = "The Universal Stack is only as true as its field's fastest physical oracle. In-silico, mechanistic or analogical evidence is never proof; tier-3 ground truth and human authorization remain the hard limits.";

export const FEASIBILITY_CLASSES = Object.freeze([
  "physically_bounded", "search_hard", "observability_hard", "distribution_hard",
]);

export const IMPOSSIBLE_CLASS = "truly-impossible";

export const PROBLEM_SPEC_FIELDS = Object.freeze([
  "id", "domain", "feasibility_class", "invariants", "state_space", "action_space",
  "hard_constraints", "objective_metrics", "falsification_suite", "physical_oracle",
]);

export const HARD_CONSTRAINT_KEYS = Object.freeze([
  "safety_floor", "unit_cost_ceiling", "deployment_environment", "equity_and_access",
]);

export const FORMALIZATION_POLICY = "Vague ambitions are converted into explicit optimization contracts; hard constraints (cost, safety, materials, energy, local operating conditions) are non-negotiable from the start.";

// Each rule names a hard law and the closest physically legal reframe.
export const IMPOSSIBILITY_RULES = Object.freeze([
  Object.freeze({
    id: "conservation-of-energy",
    law: "First law of thermodynamics (energy conservation)",
    pattern: /\b(perpetual motion(?:\s+machine)?|over[\s-]?unity|free[\s-]energy (?:machine|device|generator)|energy from nothing|creates? (?:net )?energy|zero[\s-]point energy extraction)\b/i,
    reason: "Energy cannot be created from nothing; every output must be balanced by an accounted input or stored exergy.",
    legalBound: "Mass-energy conservation: energy out <= energy in for any closed system.",
    reframe: "Maximise useful conversion efficiency toward the thermodynamic limit from a physically accounted source (solar, wind, waste heat within exergy limits).",
  }),
  Object.freeze({
    id: "second-law",
    law: "Second law of thermodynamics (Carnot / entropy bound)",
    pattern: /\b(perpetual motion of the (?:first|second) kind|100% efficient (?:heat engine|engine|conversion|generator)|violates? the second law|carnot efficiency (?:of )?(?:1|100%)|zero[\s-]entropy engine|entropy[\s-]decreasing (?:engine|device)|maxwell'?s demon (?:that )?(?:beats?|defeats?) (?:the )?second law)\b/i,
    reason: "A cyclic engine cannot convert all heat to work at finite temperatures; total entropy of an isolated system cannot decrease.",
    legalBound: "Carnot bound: eta <= 1 - T_cold / T_hot for a heat engine between two reservoirs.",
    reframe: "Approach the Carnot / thermodynamic limit with realistic hot and cold reservoirs, exergy recovery and unavoidable loss accounting.",
  }),
  Object.freeze({
    id: "superluminal",
    law: "Special relativity (speed of light)",
    pattern: /\b(faster[\s-]than[\s-]light|superluminal|exceeds? the speed of light|instantaneous (?:interstellar|galactic) (?:travel|communication)|travel faster than light)\b/i,
    reason: "No signal, particle or causal influence can propagate faster than c in vacuum.",
    legalBound: "v < c = 299,792,458 m/s for anything carrying energy, matter or information.",
    reframe: "Design near-light-speed propulsion or light-speed communication within relativistic mass-energy, acceleration and shielding limits.",
  }),
  Object.freeze({
    id: "halting",
    law: "Computability (Turing halting problem)",
    pattern: /\b(?:solve|decide|beat|build (?:an? )?oracle for|break)\b.{0,35}\bhalting problem\b|\bhalting oracle\b|\balgorithm that decides (?:whether|if) (?:any|every) program halts\b/i,
    reason: "No general algorithm decides whether an arbitrary program halts on an arbitrary input.",
    legalBound: "Decidable fragments only: bounded model checking, ranking functions, type/termination systems or restricted languages.",
    reframe: "Deliver bounded verification, ranking-function termination proofs for a restricted class, or a probabilistic checker with explicit false-positive/negative rates.",
  }),
  Object.freeze({
    id: "shannon",
    law: "Information theory (Shannon capacity / entropy bound)",
    pattern: /\b(?:exceed|beat|violate|break)\b.{0,30}\b(?:shannon(?:'s)? (?:capacity|limit|entropy|bound)|channel capacity|information[\s-]theoretic limit)\b|\binfinite bandwidth (?:with )?no noise\b/i,
    reason: "Reliable information rate over a noisy channel is bounded by its capacity C = B log2(1 + SNR).",
    legalBound: "Rate R <= C for arbitrarily low error; lossless compression >= source entropy.",
    reframe: "Approach Shannon capacity with modern coding and better physical-layer SNR/B, and report the gap to capacity.",
  }),
  Object.freeze({
    id: "uncertainty-principle",
    law: "Quantum mechanics (Heisenberg uncertainty)",
    pattern: /\b(?:beat|violate|exceed)\b.{0,25}\b(?:heisenberg|uncertainty principle)\b|\bknow (?:both )?(?:the )?(?:exact )?position and momentum (?:simultaneously|exactly)\b/i,
    reason: "Conjugate variables cannot both be known with arbitrary precision: dx * dp >= hbar / 2.",
    legalBound: "Standard quantum limit; squeezed states can redistribute but not remove uncertainty.",
    reframe: "Use quantum-limited sensing, squeezed/entangled states or longer integration within the Heisenberg bound.",
  }),
]);

const CLASS_KEYWORDS = Object.freeze({
  distribution_hard: /\b(equit\w*|access\w*|smallholder|afford\w*|supply[\s-]chains?|manufactur\w*|deploy\w*|logistic\w*|distribution\w*|population-wide|scale-up|public health)\b/i,
  observability_hard: /\b(hidden|latent|unobserv\w*|reservoir|black[\s-]?box|deep tissue|microbiome|epigenetic|inside the)\b/i,
  search_hard: /\b(search|screen\w*|combinatorial|design|discover\w*|optimi[sz]\w*|alloy|catalyst|molecule|sequence|proof|conformation|formulation)\b/i,
});

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function isPlainObject(x) {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function isNonEmptyString(x) {
  return typeof x === "string" && x.trim().length > 0;
}

function deepMerge(base, override) {
  if (override === undefined) return clone(base);
  if (!isPlainObject(base) || !isPlainObject(override)) return clone(override);
  const out = clone(base);
  for (const [k, v] of Object.entries(override)) {
    out[k] = isPlainObject(out[k]) && isPlainObject(v) ? deepMerge(out[k], v) : clone(v);
  }
  return out;
}

export function problemTemplate(adapterOrId) {
  const adapter = typeof adapterOrId === "string" ? getFieldAdapter(adapterOrId) : adapterOrId;
  if (!adapter || !adapter.id) throw new Error("problemTemplate requires an adapter id or adapter object");
  return {
    id: adapter.defaultProblem.id,
    title: adapter.defaultProblem.title,
    target: adapter.defaultProblem.target,
    tags: [...(adapter.tags ?? [])],
    domain: adapter.domains[0],
    feasibility_class: adapter.feasibilityClass,
    invariants: clone(adapter.invariants),
    state_space: clone(adapter.stateSpace),
    action_space: {
      interventions: adapter.synthesis.options.map((o) => ({ id: o.id, label: o.label, layer: o.layer })),
      hybrid_composability: true,
    },
    hard_constraints: clone(adapter.constraints),
    objective_metrics: {
      primary: adapter.synthesis.objectives.map((o) => ({
        id: o.id, label: o.label, threshold: o.floor, weight: o.weight,
      })),
      anti_metrics: adapter.synthesis.antiMetrics.map((a) => ({
        id: a.id, label: a.label, ceiling: a.ceiling, weight: a.weight,
      })),
    },
    falsification_suite: {
      adversarial_scenarios: clone(adapter.scenarios),
      stop_loss_kill_criteria: clone(adapter.killCriteria),
    },
    physical_oracle: {
      tier_1_fast_cheap: adapter.oracle.tier_1_fast_cheap,
      tier_2_mid_fidelity: adapter.oracle.tier_2_mid_fidelity,
      tier_3_ground_truth: adapter.oracle.tier_3_ground_truth,
      batch_budget: adapter.oracle.batch_budget,
      tierCostUnits: clone(adapter.oracle.tierCostUnits),
      tierFidelity: clone(adapter.oracle.tierFidelity),
      clock: clone(adapter.clock),
    },
  };
}

export function createProblemSpec(domainOrId, overrides = {}) {
  const adapter = getFieldAdapter(domainOrId);
  const base = problemTemplate(adapter);
  const spec = deepMerge(base, overrides ?? {});
  if (!DOMAIN_ENUM.includes(spec.domain)) {
    throw new Error("domain must be one of " + DOMAIN_ENUM.join(", ") + " (got " + spec.domain + ")");
  }
  return spec;
}

export function validateProblemSpec(spec) {
  const errors = [];
  const warnings = [];
  if (!isPlainObject(spec)) {
    return { ok: false, errors: ["problem spec must be an object"], warnings };
  }
  for (const f of PROBLEM_SPEC_FIELDS) {
    if (!(f in spec)) errors.push("missing required field: " + f);
  }
  if (!isNonEmptyString(spec.id)) errors.push("id must be a non-empty string");
  if (!DOMAIN_ENUM.includes(spec.domain)) errors.push("domain must be one of " + DOMAIN_ENUM.join(", "));
  if (!FEASIBILITY_CLASSES.includes(spec.feasibility_class)) {
    errors.push("feasibility_class must be one of " + FEASIBILITY_CLASSES.join(", "));
  }
  if (!Array.isArray(spec.invariants) || spec.invariants.length === 0) {
    errors.push("invariants must be a non-empty array of hard rules");
  } else if (spec.invariants.some((x) => !isNonEmptyString(x))) {
    errors.push("every invariant must be a non-empty string");
  }

  const ss = spec.state_space;
  if (!isPlainObject(ss)) {
    errors.push("state_space must be an object");
  } else {
    if (!Array.isArray(ss.observable_variables) || ss.observable_variables.length === 0) {
      errors.push("state_space.observable_variables must be a non-empty array");
    }
    if (!Array.isArray(ss.hidden_variables)) errors.push("state_space.hidden_variables must be an array");
    else if (ss.hidden_variables.length === 0) warnings.push("state_space.hidden_variables is empty; hidden state should be explicit");
    if (!Array.isArray(ss.scale_hierarchy) || ss.scale_hierarchy.length < 2) {
      errors.push("state_space.scale_hierarchy must list at least two scales");
    }
  }

  const as = spec.action_space;
  if (!isPlainObject(as)) {
    errors.push("action_space must be an object");
  } else {
    if (!Array.isArray(as.interventions) || as.interventions.length === 0) {
      errors.push("action_space.interventions must be a non-empty array");
    }
    if (typeof as.hybrid_composability !== "boolean") {
      errors.push("action_space.hybrid_composability must be boolean");
    }
  }

  const hc = spec.hard_constraints;
  if (!isPlainObject(hc)) {
    errors.push("hard_constraints must be an object");
  } else {
    for (const k of HARD_CONSTRAINT_KEYS) {
      if (hc[k] === undefined || hc[k] === null || hc[k] === "") errors.push("hard_constraints." + k + " is required");
      if (Array.isArray(hc[k]) && hc[k].length === 0) errors.push("hard_constraints." + k + " must not be empty");
    }
    if (!isPlainObject(hc.unit_cost_ceiling) || !Number.isFinite(hc.unit_cost_ceiling.value) || hc.unit_cost_ceiling.value <= 0) {
      errors.push("hard_constraints.unit_cost_ceiling.value must be a positive finite number");
    }
  }

  const om = spec.objective_metrics;
  if (!isPlainObject(om)) {
    errors.push("objective_metrics must be an object");
  } else {
    if (!Array.isArray(om.primary) || om.primary.length === 0) {
      errors.push("objective_metrics.primary must be a non-empty array");
    } else {
      for (const m of om.primary) {
        if (!m || !isNonEmptyString(m.id) || !isNonEmptyString(m.label) || !Number.isFinite(m.threshold)) {
          errors.push("each primary metric requires id, label and finite threshold");
        }
      }
    }
    if (!Array.isArray(om.anti_metrics)) {
      errors.push("objective_metrics.anti_metrics must be an array");
    } else {
      for (const m of om.anti_metrics) {
        if (!m || !isNonEmptyString(m.id) || !isNonEmptyString(m.label) || !Number.isFinite(m.ceiling)) {
          errors.push("each anti-metric requires id, label and finite ceiling");
        }
      }
    }
  }

  const fs = spec.falsification_suite;
  if (!isPlainObject(fs)) {
    errors.push("falsification_suite must be an object");
  } else {
    if (!Array.isArray(fs.adversarial_scenarios) || fs.adversarial_scenarios.length === 0) {
      errors.push("falsification_suite.adversarial_scenarios must be a non-empty array");
    } else {
      for (const s of fs.adversarial_scenarios) {
        if (!s || !isNonEmptyString(s.id) || !isNonEmptyString(s.label) || !Number.isFinite(s.severity)
          || !Number.isFinite(s.likelihood) || !Array.isArray(s.stresses)) {
          errors.push("each adversarial scenario requires id, label, severity, likelihood and stresses");
        }
      }
    }
    if (!Array.isArray(fs.stop_loss_kill_criteria) || fs.stop_loss_kill_criteria.length === 0) {
      errors.push("falsification_suite.stop_loss_kill_criteria must be a non-empty array");
    } else {
      for (const k of fs.stop_loss_kill_criteria) {
        if (!k || !isNonEmptyString(k.id) || !isNonEmptyString(k.metric) || !["<", ">"].includes(k.operator) || !Number.isFinite(k.threshold)) {
          errors.push("each kill criterion requires id, metric, operator (< or >) and numeric threshold");
        }
      }
    }
  }

  const po = spec.physical_oracle;
  if (!isPlainObject(po)) {
    errors.push("physical_oracle must be an object");
  } else {
    for (const t of ["tier_1_fast_cheap", "tier_2_mid_fidelity", "tier_3_ground_truth"]) {
      if (!isNonEmptyString(po[t])) errors.push("physical_oracle." + t + " must be a non-empty string");
    }
    if (!Number.isInteger(po.batch_budget) || po.batch_budget <= 0) {
      errors.push("physical_oracle.batch_budget must be a positive integer");
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function assertProblemSpec(spec) {
  const result = validateProblemSpec(spec);
  if (!result.ok) throw new Error("invalid problem spec: " + result.errors.join("; "));
  return result;
}

function textOf(input) {
  if (typeof input === "string") return input;
  if (!input || typeof input !== "object") return "";
  const parts = [];
  for (const key of ["target", "title", "objective", "claim", "desired_outcome"]) {
    if (typeof input[key] === "string") parts.push(input[key]);
  }
  if (Array.isArray(input.tags)) parts.push(input.tags.join(" "));
  // A passed-in spec has already been formalized; its target is the claim under test.
  if (parts.length === 0 && typeof input.problem_spec?.target === "string") parts.push(input.problem_spec.target);
  return parts.join(" \n ");
}

function inferFeasibilityClass(haystack) {
  for (const cls of ["distribution_hard", "observability_hard", "search_hard"]) {
    if (CLASS_KEYWORDS[cls].test(haystack)) return cls;
  }
  return "physically_bounded";
}

export function triageProblem(input, opts = {}) {
  const target = textOf(input).trim();
  const haystack = target;
  const violations = [];
  for (const rule of IMPOSSIBILITY_RULES) {
    if (rule.pattern.test(haystack)) {
      violations.push({
        ruleId: rule.id, law: rule.law, reason: rule.reason,
        legalBound: rule.legalBound, reframe: rule.reframe,
      });
    }
  }

  if (violations.length > 0) {
    const primary = violations[0];
    const canReframe = opts.reframe !== false && !!primary.reframe;
    const verdict = canReframe ? "reframe" : "leave-impossible";
    const reframedTarget = canReframe ? primary.reframe : null;
    return {
      target,
      feasibilityClass: IMPOSSIBLE_CLASS,
      verdict,
      originalAccepted: false,
      acceptedForWork: canReframe,
      killed: !canReframe,
      violations,
      violation: primary,
      reframe: primary.reframe,
      reframedTarget,
      requiredConstraints: [...HARD_CONSTRAINT_KEYS],
      statement: canReframe
        ? "The original target is truly impossible and is not brute-forced: it violates " + primary.law + ". Reframed to the closest physically legal bound: " + reframedTarget
        : "The original target is truly impossible and is left impossible: it violates " + primary.law + ". No compute is wasted brute-forcing it.",
    };
  }

  const explicit = isPlainObject(input) && FEASIBILITY_CLASSES.includes(input.feasibility_class)
    ? input.feasibility_class
    : null;
  const feasibilityClass = explicit ?? inferFeasibilityClass(haystack);
  return {
    target,
    feasibilityClass,
    verdict: "proceed",
    originalAccepted: true,
    acceptedForWork: true,
    killed: false,
    violations: [],
    violation: null,
    reframe: null,
    reframedTarget: null,
    requiredConstraints: [...HARD_CONSTRAINT_KEYS],
    statement: "Target passes hard-law triage and is formalized as " + feasibilityClass + " with non-negotiable constraints: " + HARD_CONSTRAINT_KEYS.join(", ") + ".",
  };
}

export function formalizeProblem(input, opts = {}) {
  if (!isPlainObject(input)) throw new Error("formalizeProblem requires a problem spec object (use createProblemSpec first)");
  const spec = clone(input);
  const validation = validateProblemSpec(spec);
  if (!validation.ok) throw new Error("invalid problem spec: " + validation.errors.join("; "));

  const triage = triageProblem(spec, opts);
  let workingSpec = spec;
  if (triage.violations.length > 0 && triage.reframedTarget) {
    workingSpec = clone(spec);
    workingSpec.original_target = spec.target;
    workingSpec.target = triage.reframedTarget;
    workingSpec.feasibility_class = "physically_bounded";
  }
  return {
    spec: workingSpec,
    triage,
    validation,
    ok: triage.acceptedForWork,
    hardConstraintsNonNegotiable: true,
    policy: FORMALIZATION_POLICY,
    statement: triage.statement,
  };
}

// Small YAML emitter for printing the Universal Problem Interface contract.
function yamlScalar(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  const s = String(v);
  if (s === "" || /[:#\-{}\[\],&*!|>'"%@`]/.test(s) || /^\s|\s$/.test(s) || /\n/.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

function emitYaml(value, indent, lines) {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(pad + "[]");
      return;
    }
    for (const item of value) {
      if (isPlainObject(item) || Array.isArray(item)) {
        lines.push(pad + "-");
        emitYaml(item, indent + 2, lines);
      } else {
        lines.push(pad + "- " + yamlScalar(item));
      }
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (isPlainObject(v) || Array.isArray(v)) {
        if ((Array.isArray(v) && v.length === 0)) {
          lines.push(pad + k + ": []");
        } else {
          lines.push(pad + k + ":");
          emitYaml(v, indent + 2, lines);
        }
      } else {
        lines.push(pad + k + ": " + yamlScalar(v));
      }
    }
    return;
  }
  lines.push(pad + yamlScalar(value));
}

export function specToYaml(spec) {
  const lines = ["problem_spec:"];
  emitYaml(spec, 2, lines);
  return lines.join("\n") + "\n";
}

export function listUniversalFields() {
  return Object.values(FIELD_ADAPTERS).map((a) => ({
    id: a.id, label: a.label, domains: [...a.domains],
    bottleneck: a.bottleneck, hiddenState: a.hiddenState,
    fastOracle: a.fastOracle, hardRealityConstraint: a.hardRealityConstraint,
    impossibleTarget: a.impossibleTarget,
  }));
}
