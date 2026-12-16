// Layer 3 — Simulation (real-world characters, 7 world-copies, matter states)
// ----------------------------------------------------------------------------
// Each surviving idea-line is tested in virtual worlds that mirror real
// conditions. For a population problem the Æ tests the candidate across
// 7 COPIES of a real-world population, under EVERY possible matter state
// (3D and above), and for a DIVERSE set of real-world characters.
//
// A candidate's simulator contract:
//   simulator(input) -> {
//     accuracy,   // 0..1 how well it meets the primary criteria
//     cost,       // 0..1 feasibility penalty
//     mechanism, // (character, matterState) -> base efficacy 0..1
//   }
//
// When `worlds` (7 copies of a real-world population) is supplied, the Æ
// runs the mechanism across all copies and the matter-state space, and
// attaches the result to `result.world`.

import { simulateOnWorld } from "./population.js";

export function evaluate(problem, simulator, line, population) {
  const input = {
    problem,
    line,
    fidelity: problem.fidelity ?? 0.999,
    criteria: problem.criteria ?? [],
  };

  const base = simulator(input) ?? { accuracy: 0 };
  const accuracy = clamp01(base.accuracy ?? 0);
  const cost = base.cost ?? 0;

  const result = {
    accuracy,
    cost,
    score: promise(accuracy, cost),
    raw: base,
    rawAccuracy: accuracy,
  };

  // When the compute backend supplied 7 world-copies, run the mechanism
  // across all of them and the full matter-state space.
  const worlds = population?.worlds ?? (Array.isArray(population) ? [population] : null);
  if (worlds && worlds.length) {
    const mechanism = base.mechanism ?? defaultMechanism(result);
    const worldSim = simulateOnWorld(mechanism, worlds[0].length, {
      seed: population.seed,
    });
    result.world = worldSim;

    // A result's accuracy, verified across 7 world-copies and the full
    // matter-state space, is driven by the *consistent* mean cure. A
    // result that only works in one copy is damped.
    const meanCure = worldSim.meanCureRate;
    const consistent = worldSim.consistentAcrossCopies ? 1.0 : 0.6;
    result.accuracy = Math.min(
      problem.fidelity ?? 1.0,
      0.15 * accuracy + 0.15 * worldSim.shareCured + 0.5 * meanCure + 0.2 * consistent
    );
    result.score = promise(result.accuracy, cost);
    // Attach for the evidence layer.
    result.population = worldSim;
  }

  return result;
}

// Fallback mechanism: the candidate's own accuracy, scaled by the
// character's susceptibility (weaker characters respond less).
function defaultMechanism(result) {
  const a = result.rawAccuracy;
  return (char) => a * (1.05 - char.susceptibility);
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function costPenalty(cost) {
  return 1 / (1 + cost);
}

function promise(accuracy, cost) {
  return accuracy * costPenalty(cost);
}

export default { evaluate };
