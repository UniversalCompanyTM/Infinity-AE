# infinity_ae - Python 3.10+ reference implementation of the 8-stage loop
# (Frame -> Survey -> Craft -> Simulate -> Falsify -> Verify -> Learn ->
# Report) plus the problem_spec, cycle_controller and role_contract schemas.
#
# Stdlib only - zero external frameworks. Three invariants are enforced in
# code, not documentation:
#
#   1. Immutable separation of powers - each stage receives only a narrow
#      frozen context (Craft cannot see Falsify or touch oracle adapters;
#      only the router promotes confidence_tier).
#   2. Hash-chained append-only negative archive - killed candidates and
#      boundary conditions cannot be deleted or overwritten; integrity is
#      verifiable via SHA-256 chaining.
#   3. Honest stub oracle boundary - stub adapters sign receipts with
#      `stub::` and set is_stub=True, preventing the router from ever
#      promoting a dry-run candidate to oracle_verified.

from .oracles import (
    AgriFieldOracleStub,
    EngineeringRigOracleStub,
    LeanProofOracleStub,
    MaterialsSynthOracleStub,
    MissingOracleError,
    OracleAdapter,
    OracleRegistry,
    WetLabBioAssayOracleStub,
)
from .router import AuthorityViolationError, InfinityAERouter
from .schemas import (
    ActionSpace,
    AppendOnlyNegativeArchive,
    AuthorityMatrix,
    BudgetAndStopRules,
    BudgetState,
    CandidateRecord,
    ConfidenceTier,
    CycleController,
    DefaultHardConstraints,
    Domain,
    EvidenceLedger,
    FalsificationSuite,
    FeasibilityClass,
    HardConstraints,
    HumanOverrides,
    MetricDirection,
    MetricThreshold,
    NegativeArchiveEntry,
    ObjectiveMetrics,
    OperatingTier,
    OracleRunRecord,
    OracleTier,
    PhysicalOracleSpec,
    PopulationScale,
    PortfolioSplit,
    ProblemSpec,
    ReportingFormat,
    RoleContract,
    RoutingRules,
    RunStatus,
    Stage,
    StateSpace,
    TelemetryFeedback,
    Verbosity,
    to_json,
    to_plain,
)
from .stages import (
    CraftStageStub,
    DualUseAuditResult,
    FalsifyStageStub,
    FrameStageDefault,
    LearnStageStub,
    ReportDossier,
    ReportStageDefault,
    SimulateStageStub,
    SurveyStageStub,
    VerifyStageDefault,
)

__all__ = [
    "ActionSpace",
    "AgriFieldOracleStub",
    "AppendOnlyNegativeArchive",
    "AuthorityMatrix",
    "AuthorityViolationError",
    "BudgetAndStopRules",
    "BudgetState",
    "CandidateRecord",
    "ConfidenceTier",
    "CraftStageStub",
    "CycleController",
    "DefaultHardConstraints",
    "Domain",
    "DualUseAuditResult",
    "EngineeringRigOracleStub",
    "EvidenceLedger",
    "FalsificationSuite",
    "FalsifyStageStub",
    "FeasibilityClass",
    "FrameStageDefault",
    "HardConstraints",
    "HumanOverrides",
    "InfinityAERouter",
    "LeanProofOracleStub",
    "LearnStageStub",
    "MaterialsSynthOracleStub",
    "MetricDirection",
    "MetricThreshold",
    "MissingOracleError",
    "NegativeArchiveEntry",
    "ObjectiveMetrics",
    "OperatingTier",
    "OracleAdapter",
    "OracleRegistry",
    "OracleRunRecord",
    "OracleTier",
    "PhysicalOracleSpec",
    "PopulationScale",
    "PortfolioSplit",
    "ProblemSpec",
    "ReportDossier",
    "ReportStageDefault",
    "ReportingFormat",
    "RoleContract",
    "RoutingRules",
    "RunStatus",
    "SimulateStageStub",
    "Stage",
    "StateSpace",
    "SurveyStageStub",
    "TelemetryFeedback",
    "Verbosity",
    "VerifyStageDefault",
    "WetLabBioAssayOracleStub",
    "to_json",
    "to_plain",
]
