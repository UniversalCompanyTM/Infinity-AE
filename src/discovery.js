// Discovery source adapter interface
// ----------------------------------------------------------------------------
// The Æ discovers problems BY ITSELF. It does not receive a task list. It
// surveys "recorded sources" — past -> present -> future data — through a
// pluggable SOURCE ADAPTER.
//
//   adapter.discover(ctx) -> [{ label, domain, axisScores, source, ts, ... }]
//
// Each returned candidate is a *raw discovered problem* with an axis-scores
// map (curiosity, rigor, originality, advanceability, impact, feasibility).
// The curiosity model (curiosity.js) then ranks them; only positive-
// correlation candidates become active work items.
//
// In this PROTOTYPE we ship a STUB adapter that simulates a survey of
// recorded sources. In the LIVE / cloud version, `CloudSourceAdapter`
// (or any implementation) ingests real data: open-problem lists, research
// gaps, patents, physics constraints, historical records, and forward-
// looking (prediction) data. The engine is source-agnostic.

import { AXES } from "./curiosity.js";

/**
 * A deterministic stub source. It "surveys recorded sources" by drawing from
 * a corpus of candidate problem descriptions and assigning plausible axis
 * scores. It is reproducible (seeded) so tests can assert on discovery.
 */
export class StubSourceAdapter {
  constructor({ seed = 0x1234, corpus } = {}) {
    this.seed = seed;
    // Default corpus: a spread of real unsolved/impossible-flavored problems,
    // some advanceable (positive correlation) and some that look hard but are
    // low-advanceability (should be shelved by the curiosity model).
    this.corpus = corpus ?? defaultCorpus();
  }

  /**
   * @returns {Array} discovered problem candidates (raw, unranked).
   */
  discover(ctx = {}) {
    // A real adapter would crawl/fetch here. The stub "re-survey" by cycling
    // the corpus on each call so the Æ keeps discovering new things — it
    // never stops finding problems (always active).
    const offset = ctx.round ?? 0;
    const n = this.corpus.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const c = this.corpus[(i + offset) % n];
      out.push({
        ...c,
        id: `${c.id}-r${offset}`,
        source: "stub-recorded-sources",
        round: offset,
        ts: ctx.now ?? Date.now(),
        // axisScores: each 0..1. The stub pre-scores so the curiosity model
        // has something real to rank.
      });
    }
    return out;
  }
}

// Default survey corpus. Each has .scores over the curiosity axes.
// - Strong "advanceability" -> the Æ will pursue (positive correlation).
// - Low "advanceability" (merely hard / open with no clear path) -> shelved.
function defaultCorpus() {
  const base = (id, label, domain, scores) => ({
    id,
    label,
    domain,
    scores: {
      curiosity: scores.curiosity ?? 0.5,
      rigor: scores.rigor ?? 0.5,
      originality: scores.originality ?? 0.5,
      advanceability: scores.advanceability ?? 0.5,
      impact: scores.impact ?? 0.5,
      feasibility: scores.feasibility ?? 0.5,
    },
  });
  return [
    base("cure-hiv", "Sterilizing cure for HIV/AIDS", "virology", {
      curiosity: 0.9, rigor: 0.85, originality: 0.5, advanceability: 0.8, impact: 0.95, feasibility: 0.6,
    }),
    base("aetheric-compute", "Aetheric computing substrate (post-quantum)", "impossible tech", {
      curiosity: 0.95, rigor: 0.7, originality: 0.95, advanceability: 0.55, impact: 0.9, feasibility: 0.35,
    }),
    base("spacetime-data", "Data storage in the fabric of space", "impossible tech", {
      curiosity: 0.9, rigor: 0.75, originality: 0.9, advanceability: 0.5, impact: 0.85, feasibility: 0.3,
    }),
    base("proteome-fold", "Solve remaining protein folding edge-cases", "biology", {
      curiosity: 0.7, rigor: 0.8, originality: 0.4, advanceability: 0.75, impact: 0.8, feasibility: 0.7,
    }),
    base("roomtemp-superconductor", "Room-temperature superconductor", "materials", {
      curiosity: 0.85, rigor: 0.9, originality: 0.6, advanceability: 0.35, impact: 0.95, feasibility: 0.25,
    }),
    base("pvs-np", "Prove or disprove P vs NP", "math", {
      curiosity: 0.8, rigor: 0.95, originality: 0.7, advanceability: 0.25, impact: 0.9, feasibility: 0.15,
    }),
    base("quantum-error", "Fault-tolerant quantum error correction at scale", "cs", {
      curiosity: 0.7, rigor: 0.85, originality: 0.5, advanceability: 0.85, impact: 0.85, feasibility: 0.55,
    }),
    base("antivac", "General broad-spectrum antiviral platform", "medicine", {
      curiosity: 0.75, rigor: 0.8, originality: 0.6, advanceability: 0.8, impact: 0.9, feasibility: 0.6,
    }),
    // Low-advanceability: the curiosity model should SHELF these (hard, no
    // clear path) despite high impact — that's the "not negative wants" rule.
    base("twin-primes", "Prove the twin-primes conjecture", "math", {
      curiosity: 0.8, rigor: 0.95, originality: 0.8, advanceability: 0.2, impact: 0.7, feasibility: 0.1,
    }),
  ];
}

/**
 * A no-op adapter that returns nothing — represents "no recorded sources
 * reachable yet". The Æ stays active (keeps polling) but finds no new work.
 */
export class EmptySourceAdapter {
  discover() {
    return [];
  }
}

export default { StubSourceAdapter, EmptySourceAdapter, defaultCorpus };
