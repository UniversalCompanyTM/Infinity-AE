// Infrastructure & Resource Model for Infinity Æ
// ----------------------------------------------------------------------------
// Infinity Æ is NOT a neural network. A "thought" is a small, explicit
// symbolic computation: decode a mixed-radix design index, evaluate a few
// deterministic rules, and write a compact record. There are no model weights
// to train, no tokenizer, no self-attention matrix, and no next-token
// prediction. That is why ordinary hardware — host CPUs, ordinary DRAM/HBM,
// NVMe drives, standard high-speed interconnects and conventional power and
// cooling — can carry billions of thinking steps and whole-world simulation
// while staying comfortably inside power, thermal and electricity limits.
//
// This module turns that claim into arithmetic. Every number is an explicit,
// configurable planning assumption (conservative by default), so the planner
// can be re-run for any hardware envelope.
//
// Key engineering rules baked into the plan:
//   - LAZY SPACE: the idea space (quintillions+) is a BigInt, never stored;
//     only *examined* ideas are materialised (~512 B each).
//   - STREAMED POPULATION: world characters are generated batch-by-batch and
//     never all resident, so RAM stays small even for 8.33B-scale runs.
//   - UTILIZATION CAP (default 60%): work is scheduled under a hard cap so
//     cores and accelerators never sit at thermal/power limits; headroom is
//     reserved for cooling transients, ECC, and background always-active
//     re-surveys.
//   - POWER CAPPING: CPU package power (RAPL) and optional accelerator power
//     limits are set to the cap; the planner uses the resulting power, not
//     the nameplate TDP, for energy and heat.
//   - THERMAL MARGIN: junction temperature, coolant return temperature and
//     fan duty are checked against limits; if any check fails the plan says
//     how many extra nodes are needed.

export const DEFAULT_ENVELOPE = {
  node: {
    sockets: 2,
    coresPerSocket: 32,
    cpus: 64,
    cpuTdpW: 280,            // per socket
    memoryW: 120,            // 512 GB DDR5 RDIMM
    storageW: 25,            // 2 × NVMe
    nicW: 30,                // 200 Gb/s class NIC
    fansAndMiscW: 75,
    idleW: 250,
    peakW: 850,
    memoryGb: 512,
    storageTb: 15.36,
    nicGbps: 200,            // RDMA / InfiniBand-class
    hbmGb: 0,                // optional; rule engine fits in CPU cache/DRAM
  },
  // Optional accelerators. They are NOT required; when present they run the
  // same rule evaluations, capped well below TDP.
  accelerators: { perNode: 0, tdpW: 350, idleW: 50, hbmGb: 80, powerCapFraction: 0.5 },
  utilizationCap: 0.6,
  pue: 1.15,
  ambientC: 25,
  maxJunctionC: 85,
  // Junction temperature rises roughly linearly with capped utilization.
  junctionRisePerUtilC: 45,
  coolant: { supplyC: 32, returnRiseAtCapC: 8, maxReturnC: 55, fanDutyAtCap: 55 },
  electricityPricePerKwh: 0.12,
  carbonKgPerKwh: 0.4,
  network: { protocol: "RDMA (InfiniBand/200GbE class)", maxUtilization: 0.5 },
};

export const WORKLOAD = {
  thoughtStepsPerCoreSecond: 50_000,    // ~20 µs per structured thought step
  characterEvalsPerCoreSecond: 500_000, // one character × one matter state (~2 µs)
  matterStates: 5,                      // 3D and above states in character.js
  worldCopies: 7,
  bytesPerIdeaRecord: 512,
  bytesPerCharacterStream: 1200,
  batchCharacters: 100_000,
  stateBytesGb: 20,                     // knowledge base + checkpoints + evidence
  surveyShare: 0.05,
  explodeShare: 0.1,
  deepThinkShare: 0.6,
  verifyShare: 0.1,
  overheadShare: 0.15,
};

function mergeEnvelope(e = {}) {
  return {
    ...DEFAULT_ENVELOPE,
    ...e,
    node: { ...DEFAULT_ENVELOPE.node, ...(e.node ?? {}) },
    accelerators: { ...DEFAULT_ENVELOPE.accelerators, ...(e.accelerators ?? {}) },
    coolant: { ...DEFAULT_ENVELOPE.coolant, ...(e.coolant ?? {}) },
    network: { ...DEFAULT_ENVELOPE.network, ...(e.network ?? {}) },
  };
}

/**
 * Plan hardware for a workload.
 *
 * @param {object} opts
 * @param {number|bigint} [opts.thoughts=1e9]   structured thinking steps
 * @param {number} [opts.characters]             total character simulations
 *                                               (default: 7 world-copies × 1e8)
 * @param {number} [opts.nodes=1]                number of identical nodes
 * @param {object} [opts.envelope]               hardware envelope overrides
 * @param {object} [opts.workload]               workload assumptions overrides
 */
export function planInfrastructure(opts = {}) {
  const env = mergeEnvelope(opts.envelope);
  const wl = { ...WORKLOAD, ...(opts.workload ?? {}) };
  const nodes = Math.max(1, Math.floor(opts.nodes ?? 1));
  const thoughts = Number(opts.thoughts ?? 1e9);
  const worldCopies = opts.worldCopies ?? wl.worldCopies;
  const perCopy = opts.populationPerCopy ?? 1e8;
  const characters = Number(opts.characters ?? worldCopies * perCopy);

  // ---- per-node budget -----------------------------------------------------
  const n = env.node;
  const cappedUtil = env.utilizationCap;
  const activePowerW = n.idleW + (n.peakW - n.idleW) * cappedUtil;
  const accelPowerW = env.accelerators.perNode > 0
    ? env.accelerators.perNode * (env.accelerators.idleW + (env.accelerators.tdpW - env.accelerators.idleW) * env.accelerators.powerCapFraction)
    : 0;
  const nodePowerW = activePowerW + accelPowerW;

  // ---- throughput ----------------------------------------------------------
  const totalCores = nodes * n.cpus;
  const thoughtRateTotal = totalCores * wl.thoughtStepsPerCoreSecond * cappedUtil;
  const charEvalRateTotal = totalCores * wl.characterEvalsPerCoreSecond * cappedUtil;

  const thoughtSeconds = thoughts / thoughtRateTotal;
  const characterEvals = characters * wl.matterStates;
  const simSeconds = characterEvals / charEvalRateTotal;
  // Deep reasoning runs before simulation in a craft round; compute time is
  // reported per phase and the simulation is scheduled after thinking.
  const phases = [
    { phase: "survey-thoughts", shareOfThinkTime: wl.surveyShare },
    { phase: "explode-designs", shareOfThinkTime: wl.explodeShare },
    { phase: "think-deeper", shareOfThinkTime: wl.deepThinkShare },
    { phase: "verify", shareOfThinkTime: wl.verifyShare },
    { phase: "orchestration", shareOfThinkTime: wl.overheadShare },
  ].map((p) => ({
    phase: p.phase,
    thoughtSteps: thoughts * p.shareOfThinkTime,
    workSecondsOnCluster: thoughtSeconds * p.shareOfThinkTime,
  }));
  const elapsedSeconds = thoughtSeconds + simSeconds;

  // ---- energy --------------------------------------------------------------
  // Active power is held at the capped value for the duration of the work.
  const energyJoules = nodePowerW * nodes * elapsedSeconds * env.pue; // W × s = J
  const energyKwh = energyJoules / 3.6e6;
  const perThoughtJ = thoughts > 0 ? (nodePowerW * nodes * thoughtSeconds * env.pue) / thoughts : 0;
  const costUsd = energyKwh * env.electricityPricePerKwh;
  const co2Kg = energyKwh * env.carbonKgPerKwh;

  // ---- thermal -------------------------------------------------------------
  const heatNodeW = nodePowerW;
  const heatFacilityW = nodePowerW * nodes * env.pue;
  const heatBtuPerHour = heatFacilityW * 3.412142;
  const junctionEstC = env.ambientC + env.junctionRisePerUtilC * cappedUtil;
  const coolantReturnC = env.coolant.supplyC + env.coolant.returnRiseAtCapC * cappedUtil;
  const fanDutyPercent = Math.round(env.coolant.fanDutyAtCap * cappedUtil);

  // ---- memory / storage / interconnect ------------------------------------
  const workingSetPerNodeGb =
    (wl.batchCharacters * wl.bytesPerCharacterStream) / 1e9 + // streamed batch only
    0.5; // rule/index cache + runtime (optional HBM is not required)
  const examinedIdeas = opts.examinedIdeas ?? Math.min(1e6, Math.ceil(Math.sqrt(Math.max(thoughts, 1))));
  const ideaStoreGb = (examinedIdeas * wl.bytesPerIdeaRecord) / 1e9;
  const storageUsedGb = ideaStoreGb + wl.stateBytesGb;
  const storageCapacityGb = n.storageTb * 1000 * nodes;

  // Interconnect: with sharding, nodes exchange idea shards + checkpoint
  // deltas. Estimate bytes per node; compare with 50% of the NIC budget over
  // the active window.
  const shardBytes = opts.networkBytes ?? examinedIdeas * wl.bytesPerIdeaRecord * 2 + 128 * 1024 * 1024;
  const interconnectSeconds = shardBytes / ((n.nicGbps * 1e9 / 8) * env.network.maxUtilization);
  const interconnectLoadPercent = elapsedSeconds > 0
    ? +((shardBytes / (n.nicGbps * 1e9 / 8 * elapsedSeconds)) * 100).toFixed(3)
    : 0;

  // ---- checks --------------------------------------------------------------
  const checks = {
    utilizationWithinCap: cappedUtil <= 0.6 + 1e-9,
    junctionBelowLimit: junctionEstC <= env.maxJunctionC,
    coolantReturnBelowLimit: coolantReturnC <= env.coolant.maxReturnC,
    memoryFitsNode: workingSetPerNodeGb <= n.memoryGb,
    storageFits: storageUsedGb <= storageCapacityGb,
    interconnectBelowCap: interconnectLoadPercent <= env.network.maxUtilization * 100 + 1e-9,
    networkTimeNegligible: interconnectSeconds <= Math.max(1, elapsedSeconds * 0.05),
  };
  const withinLimits = Object.values(checks).every(Boolean);

  return {
    inputs: { thoughts, characters, worldCopies, populationPerCopy: perCopy, nodes, envelope: env, workload: wl },
    node: {
      cpus: n.cpus, sockets: n.sockets, coresPerSocket: n.coresPerSocket,
      peakW: n.peakW, idleW: n.idleW, activePowerW: +nodePowerW.toFixed(1),
      utilization: cappedUtil, memoryGb: n.memoryGb, storageTb: n.storageTb,
      nicGbps: n.nicGbps, hbmGb: n.hbmGb, acceleratorsPerNode: env.accelerators.perNode,
    },
    work: {
      clusterCores: totalCores,
      thoughtSteps: thoughts,
      thoughtStepsPerSecond: Math.round(thoughtRateTotal),
      thinkingSeconds: +thoughtSeconds.toFixed(3),
      characterSimulations: characters,
      characterMatterStateEvals: characterEvals,
      simulationSeconds: +simSeconds.toFixed(3),
      elapsedSeconds: +elapsedSeconds.toFixed(3),
      elapsedMinutes: +(elapsedSeconds / 60).toFixed(2),
      phases,
    },
    energy: {
      totalKwh: +energyKwh.toFixed(6),
      joulesPerThought: +perThoughtJ.toFixed(6),
      nanoJoulesPerThought: +(perThoughtJ * 1e9).toFixed(1),
      costUsd: +costUsd.toFixed(6),
      co2Kg: +co2Kg.toFixed(6),
      pue: env.pue,
    },
    thermal: {
      heatPerNodeW: +heatNodeW.toFixed(1),
      facilityHeatW: +heatFacilityW.toFixed(1),
      heatBtuPerHour: Math.round(heatBtuPerHour),
      ambientC: env.ambientC,
      estimatedJunctionC: +junctionEstC.toFixed(1),
      junctionLimitC: env.maxJunctionC,
      junctionHeadroomC: +(env.maxJunctionC - junctionEstC).toFixed(1),
      coolantSupplyC: env.coolant.supplyC,
      coolantReturnC: +coolantReturnC.toFixed(1),
      fanDutyPercent,
    },
    storage: {
      ideaRecordBytes: wl.bytesPerIdeaRecord,
      examinedIdeas,
      ideaStoreGb: +ideaStoreGb.toFixed(4),
      stateGb: wl.stateBytesGb,
      storageUsedGb: +storageUsedGb.toFixed(3),
      storageCapacityGb,
      workingSetPerNodeGb: +workingSetPerNodeGb.toFixed(3),
    },
    interconnect: {
      protocol: env.network.protocol,
      bytesPerNode: shardBytes,
      loadPercent: interconnectLoadPercent,
      transferSeconds: +interconnectSeconds.toFixed(3),
      nicGbps: n.nicGbps,
    },
    checks,
    withinLimits,
    stressed: !withinLimits,
    verdict: withinLimits
      ? `Within limits: ${thoughts.toLocaleString("en-US")} thought steps + ${characters.toLocaleString("en-US")} character simulations on ${nodes} node(s) take ${(elapsedSeconds).toFixed(1)} s, ${energyKwh.toFixed(3)} kWh, ${heatFacilityW.toFixed(0)} W heat at ${(cappedUtil * 100).toFixed(0)}% utilization; junction ${junctionEstC.toFixed(1)}°C vs ${env.maxJunctionC}°C limit — no component is stressed.`
      : "Plan exceeds one or more limits; add nodes or lower the workload.",
  };
}

/**
 * Find the smallest number of identical nodes that satisfies every limit for
 * a workload (bounded search).
 */
export function minimumNodes(opts = {}, maxNodes = 4096) {
  let plan = null;
  for (let n = 1; n <= maxNodes; n *= 2) {
    plan = planInfrastructure({ ...opts, nodes: n });
    if (plan.withinLimits) return plan;
  }
  return plan;
}

/** Named reference budgets showcasing the architecture's headroom. */
export function referenceBudgets() {
  return {
    billionThoughts: planInfrastructure({ thoughts: 1e9, characters: 7 * 1e6, nodes: 1 }),
    trillionThoughts: planInfrastructure({ thoughts: 1e12, characters: 7 * 1e7, nodes: 8 }),
    sevenWorlds: planInfrastructure({ thoughts: 1e9, characters: 7 * 8.33e9, nodes: 16 }),
    quintillionLazy: {
      ideaSpace: "1.41e18 designs (BigInt, not materialised)",
      plan: planInfrastructure({ thoughts: 1e9, characters: 7 * 8.33e9, nodes: 16, examinedIdeas: 1e6 }),
      note: "Only examined designs are stored; the quintillion-design space costs one BigInt + O(axes) decode per design.",
    },
  };
}

export default { DEFAULT_ENVELOPE, WORKLOAD, planInfrastructure, minimumNodes, referenceBudgets };
