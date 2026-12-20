// Shared builders for Universal Stack field adapters.
// Each adapter is declarative data; the universal core owns all algorithms.

export function attrs(manufacturability, supplyChain, biodegradability, maintainability) {
  return { manufacturability, supplyChain, biodegradability, maintainability };
}

export function opt(id, layer, label, deltas, costShare, a, extra = {}) {
  return {
    id, layer, label, deltas, costShare, attributes: a,
    dualUseRisk: extra.dualUseRisk ?? 0,
    flags: extra.flags ?? [],
    mitigations: extra.mitigations ?? {},
    note: extra.note ?? null,
  };
}

export function scenario(id, category, label, severity, likelihood, stresses, description) {
  return { id, category, label, severity, likelihood, stresses, description };
}

export function kill(id, metric, operator, threshold, statement) {
  return { id, metric, operator, threshold, statement };
}

export const COMMON_POLICY = "No in-silico, mechanistic or analogical claim is evidence of real-world effect. Physical oracle data is required, and dual-use designs require human authorization before any synthesis or deployment step.";
