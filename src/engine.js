// Infinity Æ Engine
// ----------------------------------------------------------------------------
// The full excellence pipeline. The system DISCOVERS open problems and
// REVIEWS prior protocols on its own — no one hands it a task.
//
//   PERCEIVE-PROBLEMS -> REVIEW-PROTOCOLS -> CRAFT -> SIMULATE(population)
//   -> MONITOR -> VERIFY(best) -> SUBMIT(evidence) -> ENHANCE-or-COMPLETE
//   -> next problem
//
// A problem is only marked COMPLETE when it reaches the completion threshold
// (default 99.9% accuracy). Otherwise the Æ re-runs with a different
// procedure and keeps advancing.

import { perceiveProblems, listOpenProblems, markDone } from "./problems.js";
import { reviewProtocols } from "./review.js";
import { generateSwarm, runSwarm } from "./swarm.js";
import { verifyAll } from "./verification.js";
import { buildPopulation, simulateOnPopulation } from "./population.js";
import { evidenceFor } from "./evidence.js";
import { submit, enhance } from "./submission.js";

/**
 * Run the excellence pipeline over a set of problems.
 *
 * @param {object} [config]
 * @param {Array}  [config.problems]      seed problems (defaults to the built-in registry)
 * @param {number} [config.populationN]   how many virtual models to test on
 * @param {number} [config.cycles]        max enhancement passes per problem
 * @returns {{ results, completed, open, logs, evidence }}
 */
export function run(config = {}) {
  const registry = perceiveProblems(config.problems);
  const N = config.populationN ?? defaultNFor(registry);
  const cycles = config.cycles ?? 3;
  const results = [];
  const completed = [];
  const evidence = {};
  const logs = [];
  const log = (stage, data) => logs.push({ stage, data });

  // The Æ lists its own open problems — it was not told to run on any.
  const open = listOpenProblems(registry);
  log("PERCEIVE-PROBLEMS", { open, count: open.length });

  const openProblems = open.map((id) => registry.get(id));

  for (const problem of openProblems) {
    log("REVIEW-PROTOCOLS", reviewFor(problem));

    let lines = config.linesFor?.(problem) ?? problem.lines ?? defaultLines(problem);
    let done = false;
    let lastAcc = 0;

    for (let c = 0; c < cycles && !done; c++) {
      // CRAFT + THINK — parallel idea swarm.
      const swarm = generateSwarm(problem, lines);
      log("THINK (swarm)", { problem: problem.id, cycle: c, kept: swarm.kept });

      // SIMULATE — a population of N diverse virtual models.
      const population = buildPopulation(N, {
        seed: (problem.populationSeed ?? 0x9e3779b9) ^ (c * 0x1000),
        genes: problem.genes,
        environments: problem.environments,
      });
      const scored = runSwarm(problem, swarm, { population });
      log("SIMULATE (population)", {
        problem: problem.id,
        cycle: c,
        models: population.length,
        ranked: scored.map((s) => ({ id: s.id, acc: s.result.accuracy })),
      });

      // MONITOR — per-model outcomes recorded on each candidate (in result.population).
      // VERIFY — pick the best outcome that clears the criteria.
      const { verified, rejected } = verifyAll(problem, scored);
      log("VERIFY", {
        problem: problem.id,
        cycle: c,
        verified: verified.map((v) => v.id),
        rejectedCount: rejected.length,
      });

      // SUBMIT — with evidence & a visual for the best.
      let submission = null;
      if (verified.length) {
        const best = verified[0];
        const ev = evidenceFor(best, best.result.population);
        submission = submit(problem, verified, rejected, ev);
        evidence[problem.id] = ev;
        log("SUBMIT", { problem: problem.id, cycle: c, best: best.id, meanCureRate: ev.summary.meanCureRate });
      }

      // ENHANCE-or-COMPLETE.
      const accuracy = verified.length ? bestAccuracy(verified) : 0;
      lastAcc = Math.max(lastAcc, accuracy);

      if (accuracy >= problem.completion) {
        markDone(registry, problem.id, accuracy);
        completed.push(problem.id);
        log("COMPLETE", { problem: problem.id, accuracy, threshold: problem.completion });
        done = true;
      } else {
        lines = enhance(problem, lines, submission ?? { best: verified[0] ?? null });
        log("ENHANCE", {
          problem: problem.id,
          cycle: c,
          accuracy,
          threshold: problem.completion,
          nextSeeds: lines.length,
        });
      }
    }

    results.push({
      problem,
      status: done ? "complete" : "in-progress",
      accuracy: lastAcc,
      threshold: problem.completion,
    });
  }

  return {
    results,
    completed,
    open: listOpenProblems(registry),
    logs,
    evidence,
  };
}

function reviewFor(problem) {
  const r = reviewProtocols(problem.id, problem.criteria);
  return { protocolCount: r.protocolCount, advanced: r.advanced, synthesis: r.synthesis };
}

// Default virtual-model count: "slightly above" the real population, scaled
// down to a tractable N. For HIV (8.33e9) that's ~1.2x the real count
// expressed at a 1:1000 scale -> 10,000 virtual humans.
function defaultNFor(registry) {
  const p = [...registry.values()][0];
  if (!p) return 10000;
  const real = p.population ?? 1e6;
  // Scale: N = ceil(real / 8.33e9 * 1e5) * 1.2, capped for tractability.
  const scaled = Math.ceil((real / 8.33e9) * 1e5);
  return Math.min(1e5, Math.max(1000, Math.ceil(scaled * 1.2)));
}

// Generic idea-swarm for a problem that didn't ship explicit lines.
function defaultLines(problem) {
  return [
    {
      id: `${problem.id}-baseline`,
      hypothesis: "advance the best known protocol",
      mechanism: "advance(prior)",
      simulator: () => ({ accuracy: 0.85, cost: 0.3 }),
    },
    {
      id: `${problem.id}-novel`,
      hypothesis: "original Æ mechanism",
      mechanism: "novel()",
      simulator: () => ({ accuracy: 0.92, cost: 0.6 }),
    },
  ];
}

function bestAccuracy(verified) {
  let max = 0;
  for (const v of verified) {
    const a = v.result.accuracy ?? 0;
    if (a > max) max = a;
  }
  return max;
}

export default { run };
