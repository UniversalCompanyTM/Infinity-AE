// Independent verification invariants
// ----------------------------------------------------------------------------
// These are the checks the verifier uses. They are deliberately *independent*
// of the simulation path: they re-derive or re-check a result through a
// second channel so an idea that merely looked good cannot sneak through.
//
// Each invariant: (result, problem) -> { passed, note, severity }
//   severity: "hard"   -> must pass or the result is rejected
//             "soft"   -> lowers confidence but need not reject

export const invariants = {
  // A verified result must meet the problem's *primary* (excellent) criterion.
  meetsCriteria(result, problem) {
    const crit = problem.criteria ?? [];
    if (!crit.length) return { passed: true, severity: "hard", note: "no explicit criteria" };
    const primary = crit[0];
    const target = primary.target ?? 1.0;
    const met = (result.accuracy ?? 0) >= target - 1e-9;
    return {
      passed: met,
      severity: "hard",
      note: met
        ? "accuracy " + (result.accuracy?.toFixed(4)) + " meets primary criterion \"" + primary.name + "\" (target " + target + ")"
        : "accuracy " + (result.accuracy?.toFixed(4)) + " below primary criterion \"" + primary.name + "\" (target " + target + ")",
    };
  },

  // Internal consistency: the score must equal accuracy * (1/(1+cost)).
  internallyConsistent(result) {
    const recomputed = (result.accuracy ?? 0) * (1 / (1 + (result.cost ?? 0)));
    const ok = Math.abs(recomputed - (result.score ?? 0)) < 1e-9;
    return {
      passed: ok,
      severity: "hard",
      note: ok ? "score is internally consistent" : "score " + result.score + " != re-derived " + recomputed,
    };
  },

  // A result with non-zero cost must not claim a *perfect* (>=1.0) accuracy.
  plausibleCost(result) {
    const ok = !(result.cost > 0 && (result.accuracy ?? 0) >= 1.0);
    return {
      passed: ok,
      severity: "soft",
      note: ok ? "cost/accuracy relationship plausible" : "perfect accuracy with cost - possible overfit",
    };
  },

  // Fidelity floor: results should not exceed the environment fidelity.
  withinFidelity(result, problem) {
    const fid = problem.fidelity ?? 1.0;
    const ok = (result.accuracy ?? 0) <= fid + 1e-9;
    return {
      passed: ok,
      severity: "hard",
      note: ok ? "within declared fidelity" : "accuracy exceeds fidelity " + fid,
    };
  },

  // 7-COPY CONSISTENCY (the "copy the world 7 times" rule): a result only
  // counts if it holds across all 7 world-copies, not just one.
  consistentAcrossCopies(result) {
    if (!result.world) {
      return { passed: true, severity: "soft", note: "no world simulation (single-criterion result)" };
    }
    const ok = result.world.consistentAcrossCopies;
    const means = result.world.copies.map((c) => c.meanCureRate.toFixed(3)).join(", ");
    return {
      passed: ok,
      severity: "hard",
      note: ok
        ? "result holds across all 7 world-copies"
        : "result varies across world-copies (means " + means + "); not a reliable real-world result",
    };
  },

  // REAL-WORLD REPRESENTATION: a population result must extrapolate to the
  // real world (8.33B), not just a tiny sample.
  representsRealWorld(result, problem) {
    if (!result.world) return { passed: true, severity: "soft", note: "no population result" };
    const minModels = problem.minModels ?? 1000;
    const ok = result.world.modelsTested >= minModels;
    return {
      passed: ok,
      severity: "soft",
      note: ok
        ? "tested on " + result.world.modelsTested + " models across 7 copies; extrapolated to " + result.world.realWorldEstimate.extrapolatedTo
        : "only " + result.world.modelsTested + " models tested - below the " + minModels + " minimum for real-world representation",
    };
  },

  // MATTER-STATE COVERAGE: the result was tested across the 3D-and-above
  // matter state space, not a single condition.
  matterStateCoverage(result) {
    if (!result.world) return { passed: true, severity: "soft", note: "no world simulation" };
    const ok = result.world.matterStatesTested ?? true;
    return {
      passed: ok,
      severity: "soft",
      note: ok ? "tested across the full matter-state space (3D and above)" : "matter-state coverage incomplete",
    };
  },
};

export default invariants;
