// Layer 0 — Problem Perception
// ----------------------------------------------------------------------------
// The user's lion rule: "Nobody tells you to run for your life." Infinity Æ
// must *know* the unsolved/impossible problems exist and list them BY ITSELF,
// not be handed one. So we keep a registry of open problems. The system can
// seed it from known unsolved/impossible domains AND *generate* new
// candidates by extending existing entries — it grows the list on its own.

// Seed registry — known unsolved / impossible domains the Æ should pursue.
// These are *inputs to perception*, not commands: the system still runs its
// own cycle per problem.
const seed = [
  {
    id: "hiv-cure",
    label: "Cure for HIV/AIDS",
    domain: "virology / infectious disease",
    criteria: [
      { name: "sterilizing cure rate", target: 0.9 },
      { name: "reservoir elimination", target: 0.95 },
      { name: "safety margin", target: 0.85 },
    ],
    constraints: [
      "HIV-1 integrates into the host genome (latent reservoir)",
      "High mutation rate and immune escape",
      "Durable without lifelong therapy",
    ],
    population: 8.33e9,
    populationSeed: 0x9e3779b9,
    fidelity: 0.999,
    completion: 0.999,
  },
  {
    id: "aetheric-compute",
    label: "Aetheric Computing (post-quantum substrate)",
    domain: "impossible technology",
    criteria: [
      { name: "compute density vs. silicon+quantum", target: 0.9 },
      { name: "error stability (anti-decoherence)", target: 0.85 },
    ],
    constraints: ["beat silicon on density AND quantum on stability", "physically realizable"],
    population: 1e6,
    populationSeed: 0x2f5b2440,
    fidelity: 0.999,
    completion: 0.999,
  },
  {
    id: "spacetime-data",
    label: "Data in the fabric of space (non-decaying storage)",
    domain: "impossible technology",
    criteria: [
      { name: "storage density vs. DNA", target: 0.9 },
      { name: "degradation-free over 1e9 yr", target: 0.8 },
    ],
    constraints: ["substrate must not decay on planetary timescale", "addressable and reversible"],
    population: 1e5,
    populationSeed: 0x51ed270b,
    fidelity: 0.999,
    completion: 0.999,
  },
];

/**
 * Seed the open-problem registry from a set of base problems.
 * @param {Array} [seedProblems]
 * @returns {Map<string, object>}
 */
export function perceiveProblems(seedProblems = seed) {
  const registry = new Map();
  for (const p of seedProblems) registry.set(p.id, { ...p, done: false });
  return registry;
}

/** The Æ lists its own open problems (not `done`). */
export function listOpenProblems(registry) {
  return [...registry.values()].filter((p) => !p.done).map((p) => p.id);
}

/**
 * Self-generate a new problem candidate: the Æ extends an existing problem by
 * a higher-order variant. This is how the list grows without external authoring.
 */
export function generateCandidate(registry, baseId) {
  const base = registry.get(baseId);
  if (!base) return null;
  const id = `${baseId}-v2`;
  if (registry.has(id)) return null;
  const candidate = {
    ...base,
    id,
    label: `${base.label} (extended: generalization)`,
    criteria: base.criteria.map((c) => ({ ...c, target: Math.min(0.999, c.target + 0.05) })),
    parent: baseId,
    done: false,
  };
  registry.set(id, candidate);
  return candidate;
}

/** Mark a problem as completed. */
export function markDone(registry, id, accuracy) {
  const p = registry.get(id);
  if (!p) return;
  p.done = true;
  p.completedAt = accuracy;
}

/**
 * A "lion" perception: given a context snapshot, the system detects the
 * nearest open problem that matches it. No one had to tell it — it saw it.
 */
export function perceiveLion(registry, context) {
  const key = context.toLowerCase();
  for (const p of registry.values()) {
    if (p.done) continue;
    const words = `${p.label} ${p.domain} ${(p.constraints ?? []).join(" ")}`
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 4);
    const overlap = words.filter((w) => key.includes(w)).length;
    if (overlap >= 2) return p;
  }
  return null;
}

export default {
  perceiveProblems,
  listOpenProblems,
  generateCandidate,
  markDone,
  perceiveLion,
};
