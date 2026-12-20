// Public API
export { run } from "./engine.js";                  // legacy tasking engine (demo problems)
export { runRound } from "./discovery-engine.js";    // the Ã†'s own discovery + work loop
export { curiosityProfile, curiosityPull, rankByCuriosity, AXES, DISPOSITIONS } from "./curiosity.js";
export { StubSourceAdapter, EmptySourceAdapter } from "./discovery.js";
export {
  LocalCompute, LocalStorage, LocalDiscovery, LocalVerify, defaultBackends,
} from "./backend.js";
export { generateSwarm, runSwarm } from "./swarm.js";
export { evaluate } from "./simulation.js";
export { buildWorldCopy, simulateOnWorld, simulateOnPopulation, WORLD_COPIES, MATTER_STATES_TESTED } from "./population.js";
export { invariants } from "./invariants.js";
export { verify, verifyAll } from "./verification.js";
export { submit, enhance } from "./submission.js";
export { evidenceFor, renderChart } from "./evidence.js";
export { reviewProtocols } from "./review.js";
export { perceiveProblems, listOpenProblems } from "./problems.js";
export { HIERARCHY, LIVING_THINGS, PROTOTYPES, buildHumanCharacter, buildOrganism, allBinomials } from "./life.js";

export { LivingTaxonomy, defaultTaxonomy, LEVELS } from "./taxonomy.js";
export { organismSvg, simulationSvg, organismThreeJs } from "./visuals.js";

// Craft phase
export {
  MALARIA, CRAFT_AXES, AXIS_ORDER, totalIdeas, totalIdeasLabel, totalIdeasString,
  ideaAt, measureIdea, explode, ideasFromBase, thinkDeeper, ingestThoughts,
  simulatorForIdea, targetStageValidity, modalityTargetValidity,
} from "./craft.js";
export { craftRound, enhanceIdea, monitorPopulation } from "./craft-engine.js";

// Infrastructure & resource model
export {
  DEFAULT_ENVELOPE, WORKLOAD, planInfrastructure, minimumNodes, referenceBudgets,
} from "./infrastructure.js";

// Physics & Chemistry knowledge (globally sourced)
export * as physics from "./physics_data.js";
export * as chemistry from "./chemistry_data.js";

// Simulation phase — target contract -> multi-modal ingest -> generative design
// & reaction checks -> docking -> MD -> ADMET -> PK/PD -> virtual clinical
// trials (7 world-copies) -> MPO/Pareto -> prospective ledger + active learning
// + wet-lab proposals (human-in-the-loop) -> calibrated next round.
export {
  DOMAIN_PACKS, getDomainPack, targetProfileFor, resolveLead, buildTargetContract,
} from "./sim/domains.js";
export {
  MODALITIES, modalityWeight, ingestMultiModal, summarizeIngest,
} from "./sim/ingest.js";
export {
  DESIGN_STRATEGIES, STRATEGY_LABELS, REACTION_ALERT_GROUPS, selectLibrary,
  referenceLibrary, generateMolecules, reactionChecks, retrosynthesisPlan,
  dockMolecule, runMolecularDynamics, MPO_WEIGHTS, multiParameterScore,
  paretoFrontier,
} from "./sim/chemistry.js";
export {
  predictADMET, buildRegimen, buildFreeCurve, runParasiteDynamics, simulatePKPD,
  modelCombination,
} from "./sim/admet-pkpd.js";
export {
  createPolicy, selectStrategy, updatePolicy, summarizePolicy, runVirtualTrial,
  createProgramState, normalizeState, createCalibration, makePredictionEntry,
  ingestWetLabResults, calibrationSummary, proposeWetLabExperiments,
} from "./sim/clinical.js";
export { simulateRound, simulateDomain, renderSimulationSvg } from "./sim/engine.js";
export {
  ACCURACY_LADDER, ACCURACY_CLAIM_RULE, ENGINE_CATALOG, BENCHMARK_PROTOCOL,
  getEngineDescriptor, engineReport, defineEngineAdapter, createEngineRegistry,
  invokeEngine, selectEnginesForStage, benchmarkProtocol,
} from "./sim/engines.js";
export {
  CORE_ADAPTERS, CORE_ADAPTER_IDS, createDefaultAdapterRegistry, probeAdapterRegistry,
  rdkitDescriptors, scipyOralPK, sympyVerifyPkAnalytic, z3ScheduleDosing,
  pyscfHartreeFock, runVinaDocking, openbabelConvert,
} from "./sim/adapters/index.js";
export { AdapterError } from "./sim/adapters/runner.js";
export {
  LOD_LEVELS, LOD_BY_LEVEL, EVIDENCE_TIERS, EVIDENCE_ORDER, FAIRNESS_RULES,
  TWIN_HARD_LIMIT, COMPONENT_LIBRARY, DIGITAL_TWIN_PACKS, listTwinPacks, getTwinPack,
  buildDigitalTwin, checkDigitalTwin, twinReport, reusePlan, compareTwins, renderTwinSvg,
} from "./sim/twin.js";

// Universal Operating Stack — one domain-agnostic discovery core + pluggable
// field adapters (medicine, engineering, agriculture, energy/materials,
// software/formal math). Six layers: triage -> world model -> isomorphism ->
// synthesis -> red team/calibration -> active-learning physical oracle.
export * from "./universal/index.js";

