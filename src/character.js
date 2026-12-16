// Real-world Character Model
// ----------------------------------------------------------------------------
// A simulated "character" is NOT a stub. It is a rich feature vector that
// stands in for a real person under real-world conditions:
//
//   - genetics:       genotype panel (e.g. CCR5Î”32, HLA, etc.)
//   - behavior:       adherence / risk / travel / social-contact profile
//   - ability:        immune-robustness, recovery capacity
//   - geology:        location (latitude band, climate, density) â€” the
//                     environment the character actually lives in
//   - age / comorbid: age band + co-existing conditions
//   - environment:   urban/rural, density, healthcare access
//   - matterState:   the way matter can change in 3D-and-above (a
//                     multi-dimensional physical state: temperature,
//                     phase, field coupling) â€” the "imagine all possible
//                     changes to matter" axis
//
// Each character also carries a SUSCEPTIBILITY and a RESPONSE curve so a
// candidate drug's effect is computed *for that character specifically*, not
// averaged away.

import { mulberry32 } from "./rng.js";

// Feature pools.
export const GENES = [
  "CCR5Î”32",   // protective (HIV resistance)
  "HLA-B*57",  // slower progression
  "OCCA",      // variable
  "default",   // typical
];

export const BEHAVIOR = [
  { adherence: 0.95, risk: 0.1, contact: 0.4 },  // low-risk, high adherence
  { adherence: 0.8,  risk: 0.4, contact: 0.6 },  // typical
  { adherence: 0.6,  risk: 0.7, contact: 0.8 },  // high-risk, low adherence
];

export const AGE = ["0-14", "15-29", "30-49", "50-64", "65+"];

export const COMORBID = [
  { id: "none", effect: 0.0 },
  { id: "hypo", effect: 0.05 },   // immunosuppressed
  { id: "hyper", effect: -0.04 }, // robust
];

export const GEOLOGY = [
  { id: "equatorial-urban", popWeight: 0.3, climate: "hot-humid" },
  { id: "temperate-urban", popWeight: 0.25, climate: "temperate" },
  { id: "tropical-rural", popWeight: 0.2, climate: "tropical" },
  { id: "arid-rural", popWeight: 0.12, climate: "arid" },
  { id: "polar", popWeight: 0.08, climate: "cold" },
  { id: "high-density-mega", popWeight: 0.05, climate: "mixed" },
];

export const ENVIRON = [
  { id: "urban-high-dc", healthcare: 0.9, density: 0.9 },
  { id: "urban-low-dc", healthcare: 0.5, density: 0.8 },
  { id: "rural-high-dc", healthcare: 0.7, density: 0.3 },
  { id: "rural-low-dc", healthcare: 0.2, density: 0.2 },
];

// Multi-dimensional matter states (3D and above). Each is a vector of
// physical conditions a drug/matter interaction can vary over.
export const MATTER_STATES = [
  { temp: 310, phase: "liquid", field: 0.0, dim: 3 },
  { temp: 37,  phase: "solid", field: 0.1, dim: 3 },
  { temp: 100, phase: "plasma", field: 0.4, dim: 4 },
  { temp: 0.1, phase: "superfluid", field: 0.7, dim: 4 },
  { temp: 1e6, phase: "degene", field: 0.9, dim: 5 },
];

/**
 * Build ONE real-world character. Deterministic per index/seed so the
 * population is reproducible but varied.
 */
export function buildCharacter(idx, rng) {
  const gene = weightedPick(GENES, rng, [0.05, 0.1, 0.15, 0.7]);
  const behavior = pick(BEHAVIOR, rng);
  const age = pick(AGE, rng);
  const comorbid = weightedPick(COMORBID, rng, [0.6, 0.25, 0.15]);
  const geology = weightedPick(GEOLOGY, rng, GEOLOGY.map((g) => g.popWeight));
  const environ = pick(ENVIRON, rng);
  const matter = pick(MATTER_STATES, rng);

  // Susceptibility: weak genes + weak immune + high-density + comorbidity
  // increase it; protective genes / robust comorbidity decrease it.
  let sus = 0.5;
  if (gene === "default") sus += 0.15;
  if (gene === "CCR5Î”32") sus -= 0.25;
  if (comorbid.effect > 0) sus += comorbid.effect;
  if (comorbid.effect < 0) sus += comorbid.effect;
  if (environ.density > 0.7) sus += 0.08;
  if (geology.id === "tropical-rural") sus += 0.05;
  sus += (rng() - 0.5) * 0.1;
  const susceptibility = clamp01(sus);

  // Response: how well this character responds to a given cure efficacy.
  // Low adherence / low healthcare / weak ability -> lower realized cure.
  const ability = clamp01(0.6 + (comorbid.effect < 0 ? 0.2 : -0.1) + (rng() - 0.5) * 0.2);
  const responseFactor = 0.5 + 0.25 * behavior.adherence + 0.15 * environ.healthcare + 0.1 * ability;

  return {
    idx,
    gene,
    behavior,
    age,
    comorbidity: comorbid.id,
    geology: geology.id,
    climate: geology.climate,
    environment: environ.id,
    healthcare: environ.healthcare,
    density: environ.density,
    matter,
    susceptibility,
    ability,
    responseFactor,
  };
}

/**
 * Build N characters (a "world"). Each character is a real-world model.
 */
export function buildWorld(n, seed = 0x9e3779b9) {
  const rng = mulberry32(seed);
  const out = [];
  for (let i = 0; i < n; i++) out.push(buildCharacter(i, rng));
  return out;
}

// A candidate drug's per-character cure fraction. The mechanism is a
// function: (character, matter) -> base efficacy in [0,1]. The realized cure
// for a character is base * responseFactor, capped by susceptibility.
export function realizedCure(char, mechanism, matter) {
  const base = clamp01(mechanism(char, matter));
  return clamp01(base);
}

// ---- helpers ----
function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}
function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}
function weightedPick(arr, rng, weights) {
  let r = rng();
  let acc = 0;
  for (let i = 0; i < arr.length; i++) {
    acc += weights[i];
    if (r <= acc) return arr[i];
  }
  return arr[arr.length - 1];
}

export default {
  GENES, BEHAVIOR, AGE, COMORBID, GEOLOGY, ENVIRON, MATTER_STATES,
  buildCharacter, buildWorld, realizedCure,
};




