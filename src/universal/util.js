// Small deterministic helpers shared by the 8-stage loop modules.
// No randomness from the host: every "stochastic" sweep is seeded from the
// candidate and problem identifiers so a dossier can be reproduced exactly.

export function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

export function round(x, n = 4) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

export function fnv1a(str) {
  let h = 0x811c9dc5;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function fnv1aHex(str) {
  return "fnv1a:" + fnv1a(str).toString(16).padStart(8, "0");
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
