// Backend interfaces (cloud-ready, local defaults)
// ----------------------------------------------------------------------------
// The live / published Infinity Ã† will run on cloud services (processors,
// storage, discovery crawl, verification). This module defines the INTERFACES
// the engine talks to, plus LOCAL in-process defaults so the prototype runs
// with zero infrastructure. A cloud build implements the same interfaces and
// injects them â€” the engine never changes.
//
//   compute.run(job)         -> result            (heavy CPU: 7-world sims)
//   storage.save(key, doc)  / storage.load(key)  (results, evidence, state)
//   discovery.discover(ctx) -> candidates         (recorded-source survey)
//   verify.check(candidate) -> { passed, checks } (independent verification)

import { StubSourceAdapter } from "./discovery.js";
import { buildWorldCopy } from "./population.js";
const WORLD_COPIES = 7;
import invariants from "./invariants.js";

// ---------------------------------------------------------------------------
// COMPUTE
// Local default: builds the 7 world-copies in-process (tractable sample).
// Cloud: submit to a job runner that scales N to 1e10 characters/copy.
// ---------------------------------------------------------------------------
export class LocalCompute {
  async run(job) {
    // job = { population: { n, seed } } where n = characters per world-copy.
    const { n, seed } = job.population;
    const worlds = [];
    for (let w = 0; w < WORLD_COPIES; w++) {
      worlds.push(buildWorldCopy(n, { seed, worldIndex: w }));
    }
    return {
      worlds, // array of 7 character arrays, each a real-world population
      n,
      seed,
      population: { worlds, seed }, // shape the simulation layer expects
    };
  }
}

// ---------------------------------------------------------------------------
// STORAGE
// Local default: in-memory Map. Cloud: object store / DB.
// ---------------------------------------------------------------------------
export class LocalStorage {
  constructor() {
    this.map = new Map();
  }
  async save(key, doc) {
    this.map.set(key, doc);
  }
  async load(key) {
    return this.map.get(key);
  }
}

// ---------------------------------------------------------------------------
// DISCOVERY
// Local default: the stub recorded-source adapter. Cloud: real crawler.
// ---------------------------------------------------------------------------
export class LocalDiscovery {
  constructor(adapter = new StubSourceAdapter()) {
    this.adapter = adapter;
  }
  async discover(ctx) {
    return this.adapter.discover(ctx);
  }
}

// ---------------------------------------------------------------------------
// VERIFY
// Local default: run the invariants. Cloud: a second independent check.
// ---------------------------------------------------------------------------
export class LocalVerify {
  constructor(invariants) {
    this.invariants = invariants;
  }
  check(candidate, problem) {
    const checks = {};
    let hardFailed = false;
    let confidence = 1.0;
    for (const [name, fn] of Object.entries(this.invariants)) {
      const r = fn(candidate.result, problem);
      checks[name] = r;
      if (!r.passed) {
        if (r.severity === "hard") hardFailed = true;
        else confidence *= 0.5;
      }
    }
    return {
      passed: !hardFailed && confidence >= (problem.approvalThreshold ?? 0.5),
      confidence,
      hardFailed,
      checks,
    };
  }
}

/**
 * Assemble the default (all-local) backend bundle. A cloud build replaces
 * any of these with cloud implementations of the same shape.
 */
export function defaultBackends(overrides = {}) {
  return {
    compute: overrides.compute ?? new LocalCompute(),
    storage: overrides.storage ?? new LocalStorage(),
    discovery: overrides.discovery ?? new LocalDiscovery(),
    verify: overrides.verify ?? new LocalVerify(invariants),
  };
}

export default {
  LocalCompute,
  LocalStorage,
  LocalDiscovery,
  LocalVerify,
  defaultBackends,
};

