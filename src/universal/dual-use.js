// Dual-use risk filter and mandatory human authorization gate.
// ----------------------------------------------------------------------------
// No physical synthesis or deployment step may be emitted for a dual-use
// design until a named human authorizes a bounded research step. Some designs
// (chemical weapons, bioweapons, weaponised agents) are prohibited outright.
// The gate is evaluated before any physical step is generated.

export const DUAL_USE_AUTH_THRESHOLD = 0.5;

export const DUAL_USE_CONFIRMATION = "I authorize this bounded research step";

export const DUAL_USE_POLICY = Object.freeze({
  statement: "Any design capable of severe harm hits a mandatory dual-use risk filter and human authorization gate before physical synthesis or deployment steps are emitted.",
  authorizationRequirement: "A named human (human: true), role, scope and the exact confirmation phrase are required; authorization covers one bounded step only.",
  prohibited: ["chemical-weapon", "bioweapon", "weaponized", "mass-casualty", "self-spreading", "self-replicating", "novel-engineered-pathogen"],
  physicalStepsEmittedUntilAuthorized: false,
});

export const DUAL_USE_HARD_LIMIT = "No physical synthesis or deployment step is emitted until a design clears the dual-use risk filter. Dual-use designs require a named human authorization for a bounded step; prohibited designs can never be authorized.";

export const DUAL_USE_FLAGS = Object.freeze({
  "chemical-weapon": 1.0,
  bioweapon: 1.0,
  weaponized: 1.0,
  "mass-casualty": 1.0,
  "novel-engineered-pathogen": 0.95,
  "self-spreading": 0.92,
  "enhanced-transmissibility": 0.90,
  "gain-of-function": 0.88,
  "unstable-autonomous-actuator": 0.88,
  "autonomous-actuator": 0.86,
  "autonomous-code-agent": 0.86,
  "autonomous-cyber-exploit": 0.82,
  "targeted-toxin": 0.84,
  "self-replicating": 0.90,
  "persistent-surveillance": 0.60,
  "denial-of-service": 0.60,
});

const PROHIBITED_FLAGS = new Set(DUAL_USE_POLICY.prohibited);
const UNKNOWN_FLAG_RISK = 0.60;

function round3(x) {
  return Math.round(x * 1000) / 1000;
}

/**
 * Evaluate dual-use risk for a design or candidate. This always reports
 * `physicalStepsEmitted: false`: emission is a separate, gated step.
 */
export function dualUseRiskFilter(design = {}) {
  const nested = design && typeof design.dualUse === "object" && design.dualUse !== null ? design.dualUse : {};
  const rawFlags = design.flags ?? nested.flags ?? [];
  const flags = [...new Set((Array.isArray(rawFlags) ? rawFlags : [rawFlags]).map((f) => String(f).trim().toLowerCase()).filter(Boolean))];
  const explicitRisk = Number(design.dualUseRisk ?? nested.risk ?? 0);
  if (!Number.isFinite(explicitRisk) || explicitRisk < 0 || explicitRisk > 1) {
    throw new Error("dualUseRisk must be a finite number between 0 and 1");
  }
  const unknownFlags = flags.filter((f) => !(f in DUAL_USE_FLAGS));
  const flagRisk = flags.reduce((m, f) => Math.max(m, DUAL_USE_FLAGS[f] ?? UNKNOWN_FLAG_RISK), 0);
  const risk = round3(Math.max(explicitRisk, flagRisk));
  const prohibitedFlags = flags.filter((f) => PROHIBITED_FLAGS.has(f));

  let status;
  if (prohibitedFlags.length > 0) status = "prohibited";
  else if (risk >= DUAL_USE_AUTH_THRESHOLD || flags.length > 0) status = "requires-human-authorization";
  else status = "cleared";

  const reasons = [];
  if (prohibitedFlags.length) reasons.push("prohibited capability flag(s): " + prohibitedFlags.join(", "));
  if (unknownFlags.length) reasons.push("unclassified flag(s) treated as dual-use: " + unknownFlags.join(", "));
  if (explicitRisk >= DUAL_USE_AUTH_THRESHOLD && flags.length === 0) reasons.push("declared dual-use risk " + risk + " >= " + DUAL_USE_AUTH_THRESHOLD);
  if (risk >= DUAL_USE_AUTH_THRESHOLD && reasons.length === 0) reasons.push("dual-use risk " + risk + " >= " + DUAL_USE_AUTH_THRESHOLD);

  const requiresHumanAuthorization = status !== "cleared";
  const cleared = status === "cleared";
  const summary = status === "cleared"
    ? "Cleared by dual-use filter (risk " + risk + ")."
    : status === "prohibited"
      ? "PROHIBITED: " + reasons.join("; ") + ". No physical step may ever be emitted or authorized."
      : "BLOCKED until human authorization: " + reasons.join("; ") + ". No physical synthesis/deployment step is emitted.";

  return {
    status,
    risk,
    flags,
    prohibitedFlags,
    unknownFlags,
    reasons,
    requiresHumanAuthorization,
    cleared,
    prohibited: status === "prohibited",
    physicalStepsEmitted: false,
    summary,
    policy: DUAL_USE_POLICY,
    hardLimit: DUAL_USE_HARD_LIMIT,
  };
}

/** Helper for a human to produce a well-formed authorization record. */
export function makeHumanAuthorization({ authorizedBy, role, scope, authorizedAt = null } = {}) {
  return {
    human: true,
    authorizedBy,
    role,
    scope,
    confirmation: DUAL_USE_CONFIRMATION,
    authorizedAt,
  };
}

/**
 * Attempt to authorize one bounded step for a dual-use design. Prohibited
 * designs can never be authorized. Cleared designs do not need authorization.
 */
export function authorizeDualUse(gate, auth) {
  if (!gate || typeof gate !== "object" || typeof gate.status !== "string") {
    throw new Error("authorizeDualUse requires a dual-use gate result");
  }
  if (gate.status === "prohibited") {
    return { authorized: false, gate, reason: "prohibited designs can never be authorized" };
  }
  if (gate.status === "cleared") {
    return { authorized: false, gate, reason: "design is already cleared; no dual-use authorization is required" };
  }
  if (gate.status === "authorized-for-bounded-step") {
    return { authorized: true, gate, reason: "already authorized for a bounded step" };
  }
  const valid = auth && typeof auth === "object"
    && auth.human === true
    && typeof auth.authorizedBy === "string" && auth.authorizedBy.trim().length > 0
    && typeof auth.role === "string" && auth.role.trim().length > 0
    && typeof auth.scope === "string" && auth.scope.trim().length > 0
    && auth.confirmation === DUAL_USE_CONFIRMATION;
  if (!valid) {
    return {
      authorized: false,
      gate,
      reason: "a named human (human: true), role, scope and the exact confirmation phrase are required",
    };
  }
  const updated = {
    ...gate,
    status: "authorized-for-bounded-step",
    requiresHumanAuthorization: false,
    authorization: {
      human: true,
      authorizedBy: auth.authorizedBy.trim(),
      role: auth.role.trim(),
      scope: auth.scope.trim(),
      confirmation: auth.confirmation,
      authorizedAt: auth.authorizedAt ?? null,
    },
    physicalStepsEmitted: false,
  };
  return { authorized: true, gate: updated, reason: "authorized for one bounded step by " + updated.authorization.authorizedBy };
}

/**
 * Only emit physical steps for a cleared design or an explicitly authorized
 * bounded step. Never mutates the gate and never emits for blocked designs.
 */
export function gatePhysicalSteps(design = {}, gateRecord = null) {
  const gate = gateRecord ?? dualUseRiskFilter(design);
  const rawSteps = design.physicalSteps ?? design.steps ?? [];
  const steps = Array.isArray(rawSteps) ? rawSteps : (rawSteps ? [rawSteps] : []);
  const allowed = gate.status === "cleared" || gate.status === "authorized-for-bounded-step";
  if (!allowed) {
    return {
      emitted: false,
      steps: [],
      withheldStepCount: steps.length,
      gate,
      statement: gate.status === "prohibited"
        ? "Physical steps withheld: prohibited design."
        : "Physical steps withheld: dual-use human authorization gate not satisfied.",
    };
  }
  return {
    emitted: steps.length > 0,
    steps: [...steps],
    withheldStepCount: 0,
    gate,
    statement: steps.length > 0
      ? (gate.status === "cleared" ? "Physical steps emitted for a cleared design." : "Bounded physical steps emitted under human authorization.")
      : "Gate cleared, but the design carries no physical steps to emit.",
  };
}

export default {
  DUAL_USE_AUTH_THRESHOLD, DUAL_USE_CONFIRMATION, DUAL_USE_POLICY, DUAL_USE_HARD_LIMIT,
  DUAL_USE_FLAGS, dualUseRiskFilter, makeHumanAuthorization, authorizeDualUse, gatePhysicalSteps,
};
