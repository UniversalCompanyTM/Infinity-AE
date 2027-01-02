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
    utc_now_iso,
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
from .oracle_calibration import (
    OracleCalibrationRecord,
    OracleCalibrationRegistry,
    default_stub_calibration,
)
from .problem_discovery import (
    DiscoveredProblem,
    ProblemDiscoveryEngine,
    ProblemSource,
    RecordedSourceAdapter,
)
from .claim_graph import ClaimGraph, AssumptionEdge, ClaimNode
from .sandbox import SandboxConfig, SandboxResult, SandboxEnvironment
from .scheduler import ScheduledJob, Scheduler
from .before_frame import BeforeFrameContext, BeforeFrameOutcome, BeforeFrameTriage
from .actuation import ActuationRequest, ActuationResult, ActuationEngine
from .inventory import Resource, ResourceAllocation, ResourceInventory
from .invention_ledger import InventionRecord, InventionCharge, InventionLedger
from .discovery_portal import GapOpportunity, CrossFieldInsight, DiscoveryPortal
from .debate import JudgePosition, DebateRound, DebateVerdict, DebatePortal
from .interaction_portal import (
    HumanContribution,
    InfinityResponse,
    InteractionPortal,
)
from .data_store import DataRecord, DataStore, ACCESS_PUBLIC, ACCESS_RESTRICTED, ACCESS_TOP_SECRET
from .advanced_sim import (
    SimulationInterval,
    SensitivityResult,
    SimulationResult,
    AdvancedSimulator,
)
from .self_reflection import (
    AmendmentProposal,
    AmendmentRecord,
    SelfReflectionEngine,
)
from .report_presentation import (
    VisualElement,
    AudioNarration,
    PresentationStyle,
    ReportPresentation,
    ReportPresentationEngine,
)
from .real_oracles import (
    LeanProofOracle,
    Z3ProofOracle,
    CiTestOracle,
    WetLabAssayOracle,
    EngineeringRigOracle,
)
from .instruments import (
    CommandGrammar,
    DigitalInstrument,
    InstrumentCommand,
    InstrumentObservation,
    InstrumentAdapter,
    InstrumentFleet,
    SimulationInstrumentBridge,
    INSTRUMENT_CATALOG,
)
from .persistent_state import StateSnapshot, PersistentStateStore
from .calibration_tracker import CalibrationRecord, CalibrationTracker
from .ae_coordination import (
    CrossDomainLink,
    SharedNegativeLedger,
    ResourceArbiter,
    CrossDomainClaimGraph,
)
from .counterfactual import CounterfactualResult, CounterfactualEngine
from .dashboard import (
    PendingApproval,
    AnomalyAlert,
    StatusDashboard,
    build_dashboard,
)
from .partners import (
    DataAccessPolicy,
    PartnerInstitution,
    PartnerProposal,
    PartnerReviewDecision,
    ManufacturePathway,
    PartnerEngine,
)
from .domain_awareness import DomainProfile, DomainAwareness
from .quality_verifier import (
    QualityReport,
    QualityPolicy,
    QualityVerifier,
    Verifier,
    AuthenticityVerifier,
    EfficiencyVerifier,
    CalibrationVerifier,
    ConsistencyVerifier,
    NoveltyVerifier,
    GroundednessVerifier,
)
from .study_framework import (
    Perspective,
    ExtendedStudy,
    InformationReading,
    ResearchProject,
    AssessmentWorkshop,
    IndependentWork,
    LanguageStandards,
    StudyRubric,
    StudyFramework,
)
from .adaptation_policy import HardcodingRecord, AdaptationPolicy, HardcodingLedger
from .cognition import CognitiveAssessment, CognitionEngine
from .vision_sim import (
    SimulatedFuture,
    SimulationBatch,
    SimulationEngine,
    VisionSimulationEngine,
)
from .midframe import (
    MidframeAction,
    Midframe,
    Sentinel,
    Vigil,
    Oversight,
    Assist,
    Aide,
    MidframePool,
)
from .matter_bridge import (
    ManufacturingInstruction,
    BridgeRecord,
    MatterBridge,
    EXACT_PHRASE,
)
from .core import AERunResult, InfinityAECore
from .completeness import (
    SubsystemHealth,
    CompletenessReport,
    SystemCompletenessAudit,
)
from .live import AEvent, EventBus, json_lines_writer, terminal_printer
from .live_server import LiveServerState
from .adaptive_stages import (
    AdaptiveCraftStage,
    AdaptiveSimulateStage,
    AdaptiveFalsifyStage,
    AdaptiveLearnStage,
)
from .self_review import DIRECTIVE, SelfReviewOutput, SelfReviewProtocol, render_report

__all__ = [
    # schemas
    "ActionSpace",
    "AppendOnlyNegativeArchive",
    "AssumptionEdge",
    "AuthorityMatrix",
    "AuthorityViolationError",
    "BeforeFrameContext",
    "BeforeFrameOutcome",
    "BeforeFrameTriage",
    "BudgetAndStopRules",
    "BudgetState",
    "CandidateRecord",
    "ClaimGraph",
    "ClaimNode",
    "ConfidenceTier",
    "CraftStageStub",
    "CycleController",
    "DefaultHardConstraints",
    "DiscoveredProblem",
    "Domain",
    "DualUseAuditResult",
    "EngineeringRigOracleStub",
    "EvidenceLedger",
    "FalsificationSuite",
    "FalsifyStageStub",
    "FeasibilityClass",
    "FrameStageDefault",
    "HardConstraints",
    "HumanContribution",
    "HumanOverrides",
    "InfinityAERouter",
    "InfinityResponse",
    "InteractionPortal",
    "InventionCharge",
    "InventionLedger",
    "InventionRecord",
    "JudgePosition",
    "LeanProofOracleStub",
    "LearnStageStub",
    "MaterialsSynthOracleStub",
    "MetricDirection",
    "MetricThreshold",
    "MissingOracleError",
    "NegativeArchiveEntry",
    "ObjectiveMetrics",
    "OperatingTier",
    "OracleCalibrationRecord",
    "OracleCalibrationRegistry",
    "OracleAdapter",
    "OracleRegistry",
    "OracleRunRecord",
    "OracleTier",
    "PhysicalOracleSpec",
    "PopulationScale",
    "PortfolioSplit",
    "ProblemDiscoveryEngine",
    "ProblemSource",
    "ProblemSpec",
    "RecordedSourceAdapter",
    "ReportDossier",
    "ReportStageDefault",
    "ReportingFormat",
    "Resource",
    "ResourceAllocation",
    "ResourceInventory",
    "RoleContract",
    "RoutingRules",
    "RunStatus",
    "SandboxConfig",
    "SandboxEnvironment",
    "SandboxResult",
    "ScheduledJob",
    "Scheduler",
    "SimulateStageStub",
    "SensitivityResult",
    "SimulationInterval",
    "SimulationResult",
    "Stage",
    "StateSpace",
    "SurveyStageStub",
    "TelemetryFeedback",
    "Verbosity",
    "VerifyStageDefault",
    "WetLabBioAssayOracleStub",
    "default_stub_calibration",
    # new module classes
    "ActuationEngine",
    "ActuationRequest",
    "ActuationResult",
    "AdvancedSimulator",
    "AmendmentProposal",
    "AmendmentRecord",
    "SelfReflectionEngine",
    "VisualElement",
    "AudioNarration",
    "PresentationStyle",
    "ReportPresentation",
    "ReportPresentationEngine",
    "CrossFieldInsight",
    "DataRecord",
    "DataStore",
    "DebatePortal",
    "DebateRound",
    "DebateVerdict",
    "DiscoveryPortal",
    "GapOpportunity",
    # real oracles
    "LeanProofOracle",
    "Z3ProofOracle",
    "CiTestOracle",
    "WetLabAssayOracle",
    "EngineeringRigOracle",
    # persistent state
    "StateSnapshot",
    "PersistentStateStore",
    # calibration tracker
    "CalibrationRecord",
    "CalibrationTracker",
    # ae coordination
    "CrossDomainLink",
    "SharedNegativeLedger",
    "ResourceArbiter",
    "CrossDomainClaimGraph",
    # counterfactual
    "CounterfactualResult",
    "CounterfactualEngine",
    # instruments / I/O devices
    "CommandGrammar",
    "DigitalInstrument",
    "InstrumentCommand",
    "InstrumentObservation",
    "InstrumentAdapter",
    "InstrumentFleet",
    "SimulationInstrumentBridge",
    "INSTRUMENT_CATALOG",
    # dashboard
    "PendingApproval",
    "AnomalyAlert",
    "StatusDashboard",
    "build_dashboard",
    # partner institutions
    "DataAccessPolicy",
    "PartnerInstitution",
    "PartnerProposal",
    "PartnerReviewDecision",
    "ManufacturePathway",
    "PartnerEngine",
    # domain awareness
    "DomainProfile",
    "DomainAwareness",
    # quality verifier
    "QualityReport",
    "QualityPolicy",
    "QualityVerifier",
    "Verifier",
    "AuthenticityVerifier",
    "EfficiencyVerifier",
    "CalibrationVerifier",
    "ConsistencyVerifier",
    "NoveltyVerifier",
    "GroundednessVerifier",
    # study framework
    "Perspective",
    "ExtendedStudy",
    "InformationReading",
    "ResearchProject",
    "AssessmentWorkshop",
    "IndependentWork",
    "LanguageStandards",
    "StudyRubric",
    "StudyFramework",
    # adaptation policy
    "HardcodingRecord",
    "AdaptationPolicy",
    "HardcodingLedger",
    # Æ facade (the composed excellence engine)
    "AERunResult",
    "InfinityAECore",
    # completeness self-audit
    "SubsystemHealth",
    "CompletenessReport",
    "SystemCompletenessAudit",
    # cognition (White Vision-style analytical brain)
    "CognitiveAssessment",
    "CognitionEngine",
    # vision simulation (thousands of seeded sims, pick best)
    "SimulatedFuture",
    "SimulationBatch",
    "SimulationEngine",
    "VisionSimulationEngine",
    # midframe support systems (original, copyright-safe)
    "MidframeAction",
    "Midframe",
    "Sentinel",
    "Vigil",
    "Oversight",
    "Assist",
    "Aide",
    "MidframePool",
    # matter bridge (Tron: Ares-inspired digital-to-physical interface)
    "ManufacturingInstruction",
    "BridgeRecord",
    "MatterBridge",
    "EXACT_PHRASE",
    # real-time observability + adaptive stages
    "AEvent",
    "EventBus",
    "json_lines_writer",
    "terminal_printer",
    "LiveServerState",
    "AdaptiveCraftStage",
    "AdaptiveSimulateStage",
    "AdaptiveFalsifyStage",
    "AdaptiveLearnStage",
    # self-review protocol
    "DIRECTIVE",
    "SelfReviewOutput",
    "SelfReviewProtocol",
    "render_report",
    # access levels
    "ACCESS_PUBLIC",
    "ACCESS_RESTRICTED",
    "ACCESS_TOP_SECRET",
    # utilities
    "to_json",
    "to_plain",
    "utc_now_iso",
]
