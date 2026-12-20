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

// Orchestrator (6-layer Universal Operating Stack engine)
export { runUniversalCycle, renderUniversalSvg, universalCycleSummary } from "./engine.js";

// 8-stage closed-loop Excellence Cycle modules
export {
  SURVEY_HARD_LIMIT, surveyProblem,
} from "./survey.js";
export {
  CRAFT_HARD_LIMIT, craftCandidates, testablePredictions,
} from "./craft.js";
export {
  SIMULATION_TIERS, SIMULATION_HARD_LIMIT, DEFAULT_SIMULATION_SEED,
  selectDiverseCandidates, simulateCandidates, simulationSummary,
} from "./simulate.js";
export {
  CRITIC_ROLE, FALSIFY_HARD_LIMIT, DEFAULT_FALSIFY_SEED,
  falsifyCandidates, evaluateKillCriteria, ablationTest,
} from "./falsify.js";
export {
  VERIFY_PROTOCOL_VERSION, VERIFY_HARD_LIMIT, VERIFICATION_STATUSES, verifyCandidates,
} from "./verify.js";
export {
  LEARN_HARD_LIMIT, ROUTING_RULES, learnFromCycle,
} from "./learn.js";
export {
  DOSSIER_VERSION, DOSSIER_SECTIONS, CONFIDENCE_TIERS, CONFIDENCE_TIER_RULE,
  REPORT_HARD_LIMIT, candidateConfidenceTier, buildDossier, dossierIsComplete,
  renderDossierMarkdown,
} from "./report.js";
export {
  STAGE_ORDER, CYCLE_CONFIDENCE_TIERS, DEFAULT_CYCLE_BUDGETS, CYCLE_HARD_LIMIT,
  createCycleController, lockFrameContract, runExcellenceCycle, excellenceCycleSummary,
  telemetryReopen, renderCycleReport,
} from "./cycle.js";

// Auditable Role Contract (engine/human mandate stamped at top of every run)
export {
  ROLE_CONTRACT_VERSION, ROLE_ENGINE_NAME, OPERATING_TIERS, REPORTING_VERBOSITIES,
  ROLE_REQUIRED_ARTIFACTS, ROLE_EDITABLE_FIELDS, ROLE_IMMUTABLE_RED_LINES,
  ROLE_EXCLUDED_TARGETS, ROLE_HARD_LIMIT, ROLE_CONTRACT_RULE, CONFIRMED_ROLE_DECISIONS,
  AUTHORITY_MATRIX_DEFAULT, HARD_CONSTRAINTS_DEFAULT, BUDGET_AND_STOP_RULES_DEFAULT,
  REPORTING_FORMAT_DEFAULT, HUMAN_OVERRIDES_DEFAULT,
  roleContractHash, validateRoleContract, createRoleContract, resolveRoleContract,
  stampRoleContract, executionAuthorityForTier, applyMidRunOverrides, cycleFocusFor,
  rolePortfolioPlan, assessRequiredArtifacts, designOracleProbe,
  renderRoleContractSummary, renderRoleContractYaml,
} from "./role-contract.js";
