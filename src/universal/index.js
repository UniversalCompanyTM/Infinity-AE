// Universal Operating Stack — public API surface.
// One domain-agnostic discovery core + pluggable field adapters.

export {
  FIELD_ADAPTERS, DOMAIN_ENUM, getFieldAdapter, listFieldAdapters,
  medicineAdapter, engineeringAdapter, agricultureAdapter,
  energyMaterialsAdapter, softwareFormalMathAdapter,
} from "./adapters/index.js";

// L1 — Feasibility triage & formalization
export {
  UNIVERSAL_HARD_LIMIT, FEASIBILITY_CLASSES, IMPOSSIBLE_CLASS, PROBLEM_SPEC_FIELDS,
  HARD_CONSTRAINT_KEYS, FORMALIZATION_POLICY, IMPOSSIBILITY_RULES,
  problemTemplate, createProblemSpec, validateProblemSpec, assertProblemSpec,
  triageProblem, formalizeProblem, specToYaml, listUniversalFields,
} from "./formalize.js";

// L2 — Physics-anchored world modeling
export { buildWorldModel, causalSummary } from "./world-model.js";

// L3 — Cross-domain isomorphism engine
export {
  ISOMORPHISM_LIBRARY, extractStructure, findIsomorphisms, isomorphismReport,
  isomorphismSignature,
} from "./isomorphism.js";

// L4 — Constraint-satisfying synthesis
export {
  LAYER_ORDER, scoreMetrics, synthesizeCandidates, synthesisSummary,
} from "./synthesis.js";

// L5 — Adversarial red-teaming & uncertainty calibration
export {
  EPISTEMIC_CLASSES, EVIDENCE_CLASS_RULE, EVIDENCE_SOURCES, adversarialRedTeam,
  redTeamPortfolio, calibrateUncertainty, calibrateClaims, claimSummary,
} from "./redteam.js";

// L6 — Active-learning physical oracle loop
export {
  NegativeDataLedger, createNegativeLedger, appendNegativeFinding, queryNegativeData,
  verifyNegativeLedger, binaryEntropy, informationGainBreakdown, expectedInformationGain,
  designOracleExperiments, selectOracleExperiments, createOracleProgram,
  ingestOracleOutcome, oracleProgramSummary,
} from "./oracle.js";

// Dual-use filter and human authorization gate
export {
  DUAL_USE_AUTH_THRESHOLD, DUAL_USE_CONFIRMATION, DUAL_USE_POLICY, DUAL_USE_HARD_LIMIT,
  DUAL_USE_FLAGS, dualUseRiskFilter, makeHumanAuthorization, authorizeDualUse,
  gatePhysicalSteps,
} from "./dual-use.js";

// Cross-field leverage rules
export {
  PORTFOLIO_TIERS, PORTFOLIO_RULE, fieldClockRanking, prioritizeByClock,
  classifyPortfolioItem, portfolioPlan,
} from "./portfolio.js";

// Orchestrator
export { runUniversalCycle, renderUniversalSvg, universalCycleSummary } from "./engine.js";
