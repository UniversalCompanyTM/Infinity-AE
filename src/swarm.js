// Layer 2 â€” Idea Swarm (the think-tank)
// ----------------------------------------------------------------------------
// The core requirement of an Ã†'s brain: hold *numerous complex ideas at
// once* â€” not one by one, not stuck on a single idea.
//
// We spawn N independent "idea-lines". Each line is a candidate mechanism
// with:
//   - a hypothesis (the idea, in the problem's own terms),
//   - a mechanism (the concrete way it would work),
//   - a simulator (a function that scores it in a near-identical world).
//
// A simulator's output contract (population-aware):
//   simulator(input) -> {
//     accuracy: number,   // 0..1 how well it meets the primary criteria
//     cost: number,       // 0..1 complexity / feasibility penalty
//     population?: { ... } // when tested on a population: the aggregated
//                           // per-model outcomes (see population.js)
//   }

import { evaluate } from "./simulation.js";

/**
 * Generate the parallel idea-lines for a problem.
 * @param {object} problem    A perceived problem (from problems.js) or a framework.
 * @param {Array}  lines      Idea-lines supplied by the domain framework.
 */
export function generateSwarm(problem, lines) {
  const width = problem.swarmWidth ?? Math.max(4, lines.length);
  const pool = [];

  for (const line of lines) pool.push({ ...line, lineage: [line.id] });

  for (let a = 0; a < lines.length; a++) {
    for (let b = a + 1; b < lines.length; b++) {
      const x = lines[a];
      const y = lines[b];
      pool.push({
        id: `hybrid:${x.id}+${y.id}`,
        hypothesis: `${x.hypothesis} âˆ© ${y.hypothesis}`,
        mechanism: `combine(${x.mechanism}, ${y.mechanism})`,
        simulator: x.simulator,
        lineage: [x.id, y.id],
      });
    }
  }

  const unique = dedupe(pool).slice(0, width);
  return { lines: unique, totalGenerated: pool.length, kept: unique.length };
}

function dedupe(lines) {
  const seen = new Set();
  const out = [];
  for (const l of lines) {
    const key = l.mechanism;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(l);
  }
  return out;
}

/**
 * Run every surviving line through the simulator, in parallel (batched).
 * When a population is provided, each line is also tested across the whole
 * population and the per-model evidence is attached.
 *
 * @param {object} problem
 * @param {{lines: Array}} swarm
 * @param {{population?: Array, log?: Function}} [opts]
 */
export function runSwarm(problem, swarm, opts = {}) {
  const { population, worlds, log } = opts;
  const scored = swarm.lines.map((line) => {
    const result = evaluate(problem, line.simulator, line, population ?? worlds);
    return { ...line, result };
  });
  scored.sort((a, b) => (b.result.accuracy ?? b.result.score ?? -1) - (a.result.accuracy ?? a.result.score ?? -1));

  if (log) log("SWARM-RUN", scored.map((s) => s.id));
  return scored;
}

export default { generateSwarm, runSwarm };

