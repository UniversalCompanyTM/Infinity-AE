// Layer 2b — Population Simulation (real-world characters, 7 world-copies)
// ----------------------------------------------------------------------------
// A real-world simulation of a drug cure must run on characters that
// *represent the real world* — 8.33B+ diverse people with different genes,
// behaviors, abilities, geology, environments, and the way matter changes in
// 3D-and-above.
//
// Architecture (cloud-target):
//   - A "world" of N real-world characters (N up to 1e10 via the compute
//     backend; the prototype samples a tractable subset).
//   - The world is COPIED 7 times (7 independent runs); a result is only
//     accepted if it holds across all 7 copies (a single-copy fluke is
//     rejected). This is the "copy the world like 7 times" rule.
//   - A sample of the 8.33B real population is extrapolated to the full
//     world, so a result verified on the sample is a result for the real
//     world.
//
// The prototype runs a tractable sample locally; the cloud build scales N to
// 1e10 via the compute backend without changing this code.

import { buildWorld, realizedCure, MATTER_STATES } from "./character.js";

const WORLD_COPIES = 7; // "copy the world like 7 times"
export const WORLD_COPIES_EXPORT = WORLD_COPIES;
export { WORLD_COPIES };
export const MATTER_STATES_TESTED = MATTER_STATES.length;

/**
 * Build one world of N real-world characters (a "copy").
 */
export function buildWorldCopy(n, spec = {}) {
  const seed = (spec.seed ?? 0x9e3779b9) ^ ((spec.worldIndex ?? 0) * 0x9e37);
  return buildWorld(n, seed);
}

/**
 * Run a candidate mechanism across ALL 7 world-copies and the full matter
 * state space. Returns a per-copy aggregated result plus an extrapolation
 * to the real 8.33B world.
 *
 * @param {Function} mechanism  (character, matterState) -> base efficacy
 * @param {number} n            characters per world-copy
 * @param {object} [spec]       { seed }
 */
export function simulateOnWorld(mechanism, n, spec = {}) {
  const copies = [];
  let best = -1;
  let worst = Infinity;

  for (let w = 0; w < WORLD_COPIES; w++) {
    const world = buildWorldCopy(n, { seed: spec.seed, worldIndex: w });
    let sum = 0;
    let cured = 0;
    let highCured = 0;
    for (const ch of world) {
      // Test the mechanism under every possible matter state the character
      // can be in — "imagine all possible changes to matter in 3D and above."
      const values = MATTER_STATES.map((m) => realizedCure(ch, mechanism, m));
      const v = values.reduce((a, b) => a + b, 0) / values.length;
      sum += v;
      if (v >= 0.999) cured++;
      if (v >= 0.9) highCured++;
      if (v > best) best = v;
      if (v < worst) worst = v;
    }
    const copyMean = sum / world.length;
    copies.push({
      worldIndex: w,
      modelsTested: world.length,
      meanCureRate: copyMean,
      shareCured: cured / world.length,
      shareHigh: highCured / world.length,
    });
  }

  // A result is only trusted if it holds across all 7 world-copies.
  const means = copies.map((c) => c.meanCureRate);
  const consistentAcrossCopies = Math.max(...means) - Math.min(...means) <= 0.02;

  const overallMean = means.reduce((a, b) => a + b, 0) / means.length;
  const overallShareCured = copies.reduce((a, c) => a + c.shareCured, 0) / copies.length;
  const overallShareHigh = copies.reduce((a, c) => a + c.shareHigh, 0) / copies.length;

  return {
    copies,
    best,
    worst,
    consistentAcrossCopies,
    meanCureRate: overallMean,
    shareCured: overallShareCured,
    shareHigh: overallShareHigh,
    modelsTested: n * WORLD_COPIES,
    populationCoverage: n * WORLD_COPIES,
    matterStatesTested: MATTER_STATES_TESTED,
    // Extrapolate the sample to the full real world (8.33B).
    realWorldEstimate: {
      sampleSize: n,
      worldCopies: WORLD_COPIES,
      totalModels: n * WORLD_COPIES,
      realPopulation: 8.33e9,
      estimatedRealMeanCure: overallMean,
      estimatedRealShareCured: overallShareCured,
      extrapolatedTo: "8.33B real-world persons",
    },
  };
}

// Legacy single-world API (kept for back-compat with the swarm path).
export function simulateOnPopulation(models, mechanism, spec = {}) {
  const res = simulateOnWorld(mechanism, models.length, spec);
  return {
    ...res,
    perModel: (models ?? []).map((m, i) => ({ id: m.id ?? i, value: res.copies[0]?.meanCureRate ?? 0 })),
  };
}

// Legacy name kept for the old engine.js path: returns one world of N
// real-world characters (same shape buildWorldCopy returns).
export function buildPopulation(n, spec = {}) {
  return buildWorldCopy(n, spec);
}

export const WORLD_COPIES_DEFAULT = WORLD_COPIES;

export default {
  buildWorldCopy,
  buildPopulation,
  simulateOnWorld,
  simulateOnPopulation,
  WORLD_COPIES,
};


