// Curiosity / Disposition model
// ----------------------------------------------------------------------------
// The user's rule: "Infinity Æ should be so curious... not negative wants,
// only positive correlations." The Æ does not chase problems that are merely
// hard or doomed. It is steered by a DISPOSITION PROFILE — a set of named
// dispositions (from the user's word list) that determine WHICH problems it
// finds and HOW it approaches them.
//
// This is a concrete, testable object, not a vibes prompt. Each disposition
// maps to a weight vector over named axes; a problem scores against the
// profile, and the positive-correlation rule means we only pursue problems
// that have a plausible *path of improvement* (advanceability) — not just
// difficulty. Merely-hard / exotic-but-dead-end problems are shelved.

// The disposition axes a problem is scored on (0..1 each).
export const AXES = [
  "curiosity",      // how open-ended / unexplored the problem is
  "rigor",          // how much it demands careful, verifiable work
  "originality",    // how far from prior art it is
  "advanceability", // KEY positive axis: is there a credible path to progress?
  "impact",         // value of a solution
  "feasibility",    // tractable within the framework?
];

// The user's word list, grouped into named DISPOSITIONS. Each disposition is
// a weight vector over the axes. The Æ's curiosity is the sum of the active
// dispositions. Negative-framing words are recorded but carry near-zero
// weight, so they never steer the system toward dead ends.
export const DISPOSITIONS = {
  rigorous: {
    words: [
      "astute", "diligent", "discerning", "meticulous", "scrupulous",
      "perspicacious", "sagacious", "trenchant", "lucid", "pragmatic",
      "judicious", "fastidious", "austere", "immaculate", "candid", "veracious",
    ],
    weights: { rigor: 0.9, advanceability: 0.6, feasibility: 0.7, curiosity: 0.3 },
  },
  original: {
    words: [
      "iconoclastic", "maverick", "idiosyncratic", "heretical", "quixotic",
      "esoteric", "enigmatic", "cryptic", "eclectic", "anomalous",
      "capricious", "whimsical", "ingenious",
    ],
    weights: { originality: 0.9, curiosity: 0.7, advanceability: 0.4, impact: 0.5 },
  },
  diligent: {
    words: [
      "prodigious", "prolific", "voracious", "indefatigable", "zealous",
      "sedulous", "tenacious", "obstinate", "arduous", "formidable",
      "dauntless", "intrepid", "fecund", "fervid", "vigilant",
    ],
    weights: { advanceability: 0.7, impact: 0.7, rigor: 0.5, feasibility: 0.5 },
  },
  positive: {
    // The positive-correlation rule: bias toward auspicious, optimistic,
    // beneficent framings — the Æ pursues problems with a credible path up.
    words: [
      "auspicious", "optimistic", "sanguine", "beneficent", "benign",
      "munificent", "laudable", "venerable", "genial", "ebullient", "vivacious",
    ],
    weights: { advanceability: 0.95, impact: 0.7, curiosity: 0.5, originality: 0.4, feasibility: 0.3 },
  },
  // Words that would pull toward negative framing. Recorded for audit;
  // near-zero weight so they never steer the system toward dead ends.
  caution: {
    words: [
      "wary", "clandestine", "furtive", "insidious", "fallacious",
      "gullible", "hubristic", "sycophantic",
    ],
    weights: { advanceability: 0.1, feasibility: 0.4 },
  },
};

/**
 * A Curiosity profile. It is the sum of active dispositions, weighted.
 * @param {Record<string, number>} [active] disposition-name -> weight
 */
export function curiosityProfile(active = {}) {
  const weights = {};
  for (const [name, w] of Object.entries(active)) {
    if (!(name in DISPOSITIONS)) throw new Error('unknown disposition "' + name + '"');
    weights[name] = w;
  }
  // Default: all five active, with the positive disposition dominating so the
  // positive-correlation rule always holds.
  const defaults = { positive: 1.0, original: 0.8, rigorous: 0.8, diligent: 0.7, caution: 0.1 };
  const used = { ...defaults, ...weights };

  const profile = {};
  for (const axis of AXES) profile[axis] = 0;
  let sumWeight = 0;
  for (const [disp, w] of Object.entries(used)) {
    if (w <= 0) continue;
    sumWeight += w;
    for (const [axis, a] of Object.entries(DISPOSITIONS[disp].weights)) {
      if (axis in profile) profile[axis] += w * a;
    }
  }
  if (sumWeight > 0) for (const axis of AXES) profile[axis] /= sumWeight;

  return { axes: profile, active: used, wordCount: wordCountFor(used) };
}

function wordCountFor(used) {
  let n = 0;
  for (const [disp, w] of Object.entries(used)) n += Math.round(w * DISPOSITIONS[disp].words.length);
  return n;
}

/**
 * Score a discovered problem against a curiosity profile -> "curiosity pull"
 * in 0..1. The positive-correlation rule: advanceability is a GATE. A
 * problem that is merely hard/exotic but has no credible path of improvement
 * is damped hard, no matter how alluring. The Æ pursues only problems it can
 * positively correlate with progress.
 *
 * @param {object} problem  a discovered problem with .scores (axis -> 0..1)
 * @param {object} profile   from curiosityProfile()
 */
export function curiosityPull(problem, profile) {
  const s = problem.scores ?? {};
  let pull = 0;
  for (const axis of AXES) pull += profile.axes[axis] * (s[axis] ?? 0.3);
  const advance = s.advanceability ?? 0.3;
  // Below 0.5 advanceability the problem is a dead end -> heavy damp.
  const advanceGate = Math.min(1, advance / 0.5);
  pull *= 0.5 + 0.5 * advanceGate;
  return Math.max(0, Math.min(1, pull));
}

/**
 * Rank discovered problems by curiosity pull. Only problems that are
 * (a) advanceable (advanceability >= minAdvance) AND
 * (b) above the curiosity floor (pull >= minPull)
 * become active work items. Everything else is shelved. This is the
 * "not negative wants, only positive correlations" rule.
 *
 * @returns {{ ranked, pursued, shelved }}
 */
export function rankByCuriosity(problems, profile, minPull = 0.55, minAdvance = 0.5) {
  const scored = problems.map((p) => ({ problem: p, pull: curiosityPull(p, profile) }));
  scored.sort((a, b) => b.pull - a.pull);
  const advanceable = scored.filter((s) => (s.problem.scores?.advanceability ?? 0) >= minAdvance);
  return {
    ranked: scored,
    pursued: advanceable.filter((s) => s.pull >= minPull).map((s) => s.problem),
    shelved: scored
      .filter((s) => (s.problem.scores?.advanceability ?? 0) < minAdvance || s.pull < minPull)
      .map((s) => s.problem),
  };
}

export default { AXES, DISPOSITIONS, curiosityProfile, curiosityPull, rankByCuriosity };
