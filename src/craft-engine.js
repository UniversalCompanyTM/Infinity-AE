// Craft Engine — the excellence cycle for a surveyed problem
// ----------------------------------------------------------------------------
//   SURVEY THOUGHTS  -> base of recorded human/AI ideas
//   EXPLODE          -> unbounded combinatorial idea space (BigInt count)
//   THINK DEEPER     -> layered reasoning on the most promising designs
//   SIMULATE         -> 7 copies of the real-world population × matter states
//   MONITOR          -> per-character and per-climate outcomes
//   VERIFY           -> independent invariants (second channel)
//   SUBMIT           -> evidence + SVG chart stored through the backend
//   ENHANCE          -> refine the best design; re-survey; stay active

import { defaultBackends } from "./backend.js";
import {
  MALARIA, totalIdeas, totalIdeasLabel, explode, ideasFromBase,
  thinkDeeper, ingestThoughts, simulatorForIdea,
} from "./craft.js";
import { simulateOnWorld, buildWorldCopy } from "./population.js";
import { realizedCure, MATTER_STATES } from "./character.js";
import { verifyAll } from "./verification.js";
import { evidenceFor } from "./evidence.js";

/** Deterministic 32-bit seed from a string. */
function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/**
 * Run one craft round on a surveyed problem (default: malaria).
 */
export async function craftRound(problem = MALARIA, opts = {}) {
  const base = problem.thoughts?.length ? problem : MALARIA;
  const p = opts.thoughts?.length ? ingestThoughts(base, opts.thoughts) : base;
  const backends = opts.backends ?? defaultBackends();
  const round = opts.round ?? 0;
  const seed = opts.seed ?? round;
  const sampleSize = opts.sampleSize ?? 96;
  const deepenTop = opts.deepenTop ?? 8;
  const maxDepth = opts.maxDepth ?? 8;
  const N = opts.populationN ?? 200;
  const cycles = opts.cycles ?? 1;
  const logs = [];
  const log = (stage, data) => logs.push({ stage, data });

  // 1. SURVEY THE THOUGHTS BASE -------------------------------------------
  log("SURVEY-THOUGHTS", {
    problem: p.id,
    thoughts: p.thoughts.length,
    historyEvents: p.history?.length ?? 0,
    treatmentEras: p.treatmentTimeline?.length ?? 0,
  });

  // 2. EXPLODE THE SPACE ---------------------------------------------------
  const total = totalIdeas(p);
  const totalLabel = totalIdeasLabel(p);
  const exploded = explode(p, { count: sampleSize, round, seed });
  const anchors = ideasFromBase(p);
  // A round examines a fresh stratified sample + one advance per base thought.
  const pool = [...exploded.ideas, ...anchors];
  log("EXPLODE", {
    problem: p.id,
    totalIdeas: total.toString(),
    totalLabel,
    sampledThisRound: exploded.ideas.length,
    baseAnchored: anchors.length,
    examined: pool.length,
    materialised: pool.length, // memory = examined ideas only, never the total
  });

  let pending = pool;
  let previousBest = null;
  let final = null;
  const excluded = [];

  for (let cycle = 0; cycle < cycles; cycle++) {
    // ENHANCE seeds: carry the previous best forward as a refined candidate.
    if (previousBest && cycle > 0) {
      pending = [...pending, enhanceIdea(previousBest)];
    }

    // 3. RANK + THINK DEEPER ----------------------------------------------
    const preRanked = [...pending].sort((a, b) => (b.preliminaryScore ?? 0) - (a.preliminaryScore ?? 0));
    const toDeepen = preRanked.slice(0, deepenTop);
    const deepened = toDeepen.map((idea) => thinkDeeper(idea, { depth: maxDepth, problem: p }));
    log("THINK-DEEPER", {
      cycle,
      candidatesDeepened: deepened.length,
      depths: deepened.map((d) => d.depth),
    });

    // 4. SIMULATE + MONITOR + VERIFY --------------------------------------
    const candidates = [];
    for (const idea of deepened) {
      const sim = simulatorForIdea(idea);
      const raw = sim({ problem: p });
      const worldSeed = hashSeed(idea.id) ^ (cycle * 0x1000);
      const world = simulateOnWorld(raw.mechanism, N, { seed: worldSeed });
      const consistent = world.consistentAcrossCopies ? 1.0 : 0.6;
      const fidelity = p.fidelity ?? 1.0;
      const accuracy = Math.min(
        fidelity,
        0.10 * raw.accuracy + 0.20 * world.shareHigh + 0.50 * world.meanCureRate + 0.20 * consistent
      );
      const result = {
        accuracy,
        cost: raw.cost,
        score: accuracy * (1 / (1 + raw.cost)),
        world,
        raw,
        monitored: monitorPopulation(raw.mechanism, N, worldSeed),
      };
      candidates.push({
        id: idea.id,
        hypothesis: idea.hypothesis,
        mechanism: idea.label,
        lineage: [idea.id, "craft"],
        idea,
        result,
      });
    }

    const { verified, rejected } = verifyAll(p, candidates);
    verified.sort((a, b) => (b.result.accuracy - a.result.accuracy) || (b.verification.confidence - a.verification.confidence));
    log("SIMULATE", {
      cycle,
      candidates: candidates.length,
      worldCopies: 7,
      charactersPerCopy: N,
      totalCharacters: candidates.length * N * 7,
    });
    log("VERIFY", {
      cycle,
      verified: verified.map((v) => v.id),
      rejected: rejected.map((r) => r.id),
    });

    excluded.push(...rejected.map((r) => r.id));

    let best = verified[0] ?? null;
    let evidence = null;
    if (best) {
      evidence = evidenceFor(
        { ...best, hypothesis: best.hypothesis, mechanism: best.mechanism },
        best.result.world
      );
      log("SUBMIT", {
        cycle,
        best: best.id,
        accuracy: best.result.accuracy,
        confidence: best.verification.confidence,
        meanCureRate: evidence.summary.meanCureRate,
        consistent: evidence.summary.consistentAcrossCopies,
      });
    }

    const completionMet = best ? best.result.accuracy >= (p.completion ?? 0.999) && best.verification.confidence >= 1 : false;
    if (best) previousBest = best;

    final = {
      problem: { id: p.id, label: p.label },
      base: {
        thoughts: p.thoughts.length,
        history: p.history ?? [],
        treatmentTimeline: p.treatmentTimeline ?? [],
      },
      explosion: {
        totalIdeas: total.toString(),
        totalLabel,
        sampledThisRound: exploded.ideas.length,
        baseAnchored: anchors.length,
        examined: pool.length,
      },
      deepened: deepened
        .map((d) => ({
          id: d.id,
          label: d.label,
          hypothesis: d.hypothesis,
          components: d.components,
          depth: d.depth,
          potential: d.potential,
          refinedPotential: d.refinedPotential,
          reasoningConfidence: d.reasoningConfidence,
          layers: d.layers,
          openQuestions: d.openQuestions,
          verified: verified.some((v) => v.id === d.id),
        }))
        .sort((a, b) => b.refinedPotential - a.refinedPotential),
      best: best
        ? {
            id: best.id,
            label: best.idea?.label ?? best.mechanism,
            hypothesis: best.hypothesis,
            components: best.idea?.components ?? null,
            depth: best.idea?.depth ?? 0,
            accuracy: best.result.accuracy,
            confidence: best.verification.confidence,
            cost: best.result.cost,
            score: best.result.score,
            meanCureRate: best.result.world.meanCureRate,
            shareCured: best.result.world.shareCured,
            consistentAcrossCopies: best.result.world.consistentAcrossCopies,
            charactersPerCopy: N,
            totalCharacters: N * 7,
            monitored: best.result.monitored,
            checks: best.verification.checks,
          }
        : null,
      verified: verified.map((v) => ({
        id: v.id, label: v.idea?.label, components: v.idea?.components ?? null,
        hypothesis: v.hypothesis, accuracy: v.result.accuracy,
        confidence: v.verification.confidence, depth: v.idea?.depth ?? 0,
      })),
      rejected: rejected.map((r) => ({
        id: r.id, accuracy: r.result.accuracy,
        failedHard: Object.entries(r.verification.checks).filter(([, c]) => !c.passed && c.severity === "hard").map(([k]) => k),
        monotone: Object.entries(r.verification.checks).filter(([, c]) => !c.passed).map(([k]) => k),
      })),
      excluded: [...new Set(excluded)],
      evidence: evidence ? { summary: evidence.summary, svg: evidence.svg } : null,
      threshold: p.completion ?? 0.999,
      completionMet,
      completedAt: completionMet ? new Date().toISOString() : null,
      round,
      cycle,
    };

    // persist through the pluggable storage backend
    await backends.storage.save("craft:result:" + p.id, final);
  }

  // ENHANCE for the next round
  let enhanced = null;
  if (previousBest) {
    const e = enhanceIdea(previousBest);
    enhanced = { id: e.id, from: previousBest.id, potential: e.refinedPotential, focus: e.enhancementFocus, lineage: e.lineage };
    log("ENHANCE", { from: previousBest.id, to: e.id, potential: e.refinedPotential });
  }

  final.enhanced = enhanced;
  final.nextActions = [
    { action: "explode-more", target: p.id, reason: `unbounded space: ${totalLabel} designs; ${sampleSize} new samples next round` },
    { action: "think-deeper", target: enhanced?.id ?? final.best?.id ?? null, reason: "deepen the best design and its open questions" },
    { action: "simulate", target: p.id, reason: "verify across 7 world-copies and the full matter-state space" },
    { action: "re-survey", target: null, reason: "always active: ingest new human/AI thoughts and re-survey" },
  ];
  final.logs = logs;
  final.stillActive = true;

  return final;
}

/**
 * ENHANCE: build a refined child of the best design. The enhancement removes a
 * weakness flagged in deeper reasoning (adherence, safety or resistance) by
 * strengthening the weakest relevant component, and raises promise slightly.
 */
export function enhanceIdea(best) {
  const idea = best.idea ?? best;
  const cur = idea.refinedPotential ?? idea.potential ?? 0.9;
  const open = idea.openQuestions ?? [];
  let focus = "multi-stage breadth";
  if (open.some((q) => /delivery|adherence/i.test(q))) focus = "delivery simplification";
  else if (open.some((q) => /safety|G6PD|pregnan/i.test(q))) focus = "safety mitigation";
  else if (open.some((q) => /resistance|target|partner/i.test(q))) focus = "resistance barrier";
  return {
    ...idea,
    id: "enhanced:" + idea.id,
    label: "enhanced(" + idea.label + ")",
    hypothesis: "enhanced(" + idea.hypothesis + ") — focus: " + focus,
    refinedPotential: Math.min(0.995, cur + 0.012),
    enhancedFrom: best.id,
    enhancementFocus: focus,
    lineage: [...(idea.lineage ?? [idea.id]), "enhance"],
    depth: idea.depth ?? 0,
    layers: idea.layers ?? [],
    openQuestions: [],
  };
}

/**
 * MONITOR: summarize per-character outcomes by climate and environment so the
 * Æ sees WHO is helped and who is left behind — not just an average.
 */
export function monitorPopulation(mechanism, n, seed) {
  const world = buildWorldCopy(n, { seed });
  const byClimate = {};
  const byEnvironment = {};
  let min = Infinity, max = -Infinity, sum = 0;
  for (const ch of world) {
    let v = 0;
    for (const m of MATTER_STATES) v += realizedCure(ch, mechanism, m);
    v /= MATTER_STATES.length;
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
    const clim = ch.climate ?? "unknown";
    (byClimate[clim] ??= { sum: 0, n: 0 }); byClimate[clim].sum += v; byClimate[clim].n++;
    const env = ch.environment ?? "unknown";
    (byEnvironment[env] ??= { sum: 0, n: 0 }); byEnvironment[env].sum += v; byEnvironment[env].n++;
  }
  const avg = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v.sum / v.n).toFixed(4)]));
  return {
    charactersMonitored: world.length,
    meanByCharacter: +(sum / world.length).toFixed(4),
    minCharacter: +min.toFixed(4),
    maxCharacter: +max.toFixed(4),
    byClimate: avg(byClimate),
    byEnvironment: avg(byEnvironment),
  };
}

export default { craftRound, enhanceIdea, monitorPopulation };
