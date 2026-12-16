// Layer 4 — Verification
// ----------------------------------------------------------------------------
// An Æ does not merely produce an answer; it *verifies and self-approves* it.
//
// A candidate is verified when:
//   - every HARD invariant passes, and
//   - a soft-confidence score (penalized by failing soft invariants) clears
//     the framework's approval threshold.
//
// Verification is a *second channel* to the simulation: it re-checks results
// through independent invariants so an idea that only looked good in
// simulation is rejected here.

import invariants from "./invariants.js";

export function verify(framework, candidate) {
  const checks = {};
  let confidence = 1.0;
  let hardFailed = false;

  for (const [name, fn] of Object.entries(invariants)) {
    const res = fn(candidate.result, framework);
    checks[name] = res;
    if (!res.passed) {
      if (res.severity === "hard") hardFailed = true;
      else confidence *= 0.5;
    }
  }

  const threshold = framework.approvalThreshold ?? 0.5;
  const passed = !hardFailed && confidence >= threshold;

  return {
    passed,
    confidence: Math.max(0, Math.min(1, confidence)),
    threshold,
    hardFailed,
    checks,
  };
}

/**
 * Verify a whole batch of candidates. Returns only those that passed,
 * in descending confidence, each annotated with its verification record.
 */
export function verifyAll(framework, candidates) {
  const results = candidates.map((c) => ({
    ...c,
    verification: verify(framework, c),
  }));

  const verified = results
    .filter((r) => r.verification.passed)
    .sort((a, b) => b.verification.confidence - a.verification.confidence);

  return {
    verified,
    rejected: results.filter((r) => !r.verification.passed),
    total: results.length,
  };
}

export default { verify, verifyAll };
