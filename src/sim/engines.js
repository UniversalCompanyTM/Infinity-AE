// Simulation Phase — external engine adapter registry, fidelity ladder and
// accuracy benchmark protocol.
// ----------------------------------------------------------------------------
// The in-repo models in chemistry.js / admet-pkpd.js / clinical.js are fast,
// deterministic, inspectable SURROGATES. They are not replacements for
// specialised engines (RDKit, AutoDock Vina, OpenMM/GROMACS, ORCA, OpenFOAM,
// Lean, ...). This module declares the external tools the program knows how to
// bind, which simulation stage each one can inform or replace, and the
// benchmark a tool must pass before any accuracy claim is made.
//
// Honesty rules enforced here:
//   - catalog entries are DECLARATIONS, not integrations (`connected: false`);
//   - registering an adapter is explicit; no adapter is silently substituted
//     for a surrogate;
//   - "more accurate than X" is only a claim after a pre-registered benchmark
//     against X on held-out data, followed by prospective wet-lab / field /
//     experimental validation.

export const ACCURACY_LADDER = Object.freeze([
  Object.freeze({
    level: "L0",
    id: "in-repo-surrogate",
    label: "In-repo deterministic surrogate",
    status: "active",
    detail: "Fast, explicit, inspectable rule/physics-shaped models in src/sim/. Used to rank and triage, never to claim biological truth.",
  }),
  Object.freeze({
    level: "L1",
    id: "external-classical",
    label: "External classical engines / libraries / data",
    status: "adapter-interface",
    detail: "RDKit, Open Babel, AutoDock/Vina, OpenMM/GROMACS, SciPy, ChEMBL/ZINC/PDB, ASKCOS/AiZynthFinder, PyMOL/ChimeraX via explicit adapters.",
  }),
  Object.freeze({
    level: "L2",
    id: "high-fidelity",
    label: "High-fidelity quantum / continuum / particle engines",
    status: "adapter-interface",
    detail: "ORCA, Gaussian, Psi4, PySCF, OpenFOAM, FEniCS, CalculiX, Meep, LAMMPS, Geant4, QuTiP, Qiskit/Cirq, Modulus/DeepXDE.",
  }),
  Object.freeze({
    level: "L3",
    id: "experimental-truth",
    label: "Wet-lab / field / cell / cycled-device truth",
    status: "required",
    detail: "Prospective ledger scoring and human-approved active learning. Simulation never replaces this step; it chooses which experiment to run next.",
  }),
]);

function entry(id, label, category, opts = {}) {
  return Object.freeze({
    id,
    label,
    category,
    role: opts.role ?? "",
    stages: Object.freeze([...(opts.stages ?? [])]),
    overlaps: Object.freeze([...(opts.overlaps ?? [])]),
    binding: opts.binding ?? "cli-adapter",
    fidelity: opts.fidelity ?? category,
    tier: opts.tier ?? 1,
    requires: Object.freeze([...(opts.requires ?? [])]),
    connected: false,
    status: "declared-not-connected",
  });
}

// ---------------------------------------------------------------------------
// Catalog of the external toolchains Infinity Æ is designed to orchestrate.
// Every entry is deliberately declared as not connected until a real adapter
// (see defineEngineAdapter) is registered and benchmarked.
// ---------------------------------------------------------------------------
export const ENGINE_CATALOG = Object.freeze([
  // ---- cheminformatics / molecular manipulation ---------------------------
  entry("rdkit", "RDKit", "cheminformatics", {
    role: "structure sanitisation, descriptors, conformers, reaction enumeration",
    stages: ["generate", "reaction", "docking", "admet"],
    overlaps: ["reactionChecks", "generateMolecules"],
    binding: "python-adapter",
  }),
  entry("openbabel", "Open Babel", "cheminformatics", {
    role: "file formats, 3D coordinate generation, molecular manipulation",
    stages: ["ingest", "generate"],
    overlaps: ["generateMolecules"],
  }),
  entry("deepchem", "DeepChem", "cheminformatics", {
    role: "learned molecular property / toxicity / ADMET models with dataset loaders",
    stages: ["admet"],
    overlaps: ["predictADMET"],
    binding: "python-adapter",
  }),
  entry("torchdrug", "TorchDrug", "cheminformatics", {
    role: "graph-based molecular generation and property models",
    stages: ["generate", "admet"],
    overlaps: ["generateMolecules", "predictADMET"],
    binding: "python-adapter",
  }),
  entry("pytorch-geometric", "PyTorch Geometric", "ml-frameworks", {
    role: "graph neural network primitives for molecular / relational models",
    stages: ["admet"],
    overlaps: ["predictADMET"],
    binding: "python-adapter",
  }),
  entry("torch", "PyTorch", "ml-frameworks", {
    role: "tensor / autodiff backend for external adapters (not used by the explicit core loop)",
    stages: ["numerics", "admet"],
    binding: "python-adapter",
    requires: ["python"],
  }),
  entry("zinc", "ZINC", "data-sources", {
    role: "purchasable compound library for real-molecule substitution of de novo designs",
    stages: ["generate"],
    overlaps: ["generateMolecules", "selectLibrary"],
    binding: "data-adapter",
  }),
  entry("chembl", "ChEMBL Web Services Client", "data-sources", {
    role: "bioactivity / assay / compound records with provenance",
    stages: ["ingest"],
    overlaps: ["ingestMultiModal"],
    binding: "web-adapter",
  }),
  entry("pdb", "Protein Data Bank", "data-sources", {
    role: "experimental structural models for target pockets and docking validation",
    stages: ["target", "docking"],
    overlaps: ["targetProfileFor", "dockMolecule"],
    binding: "data-adapter",
  }),
  entry("askcos", "ASKCOS", "synthesis-planning", {
    role: "computer-aided synthesis planning / reaction prediction",
    stages: ["reaction"],
    overlaps: ["reactionChecks", "retrosynthesisPlan"],
  }),
  entry("aizynthfinder", "AiZynthFinder", "synthesis-planning", {
    role: "retrosynthesis tree search with feasibility scoring",
    stages: ["reaction"],
    overlaps: ["reactionChecks", "retrosynthesisPlan"],
    binding: "python-adapter",
  }),

  // ---- docking, molecular dynamics, structure visualization ---------------
  entry("autodock", "AutoDock", "docking-md", {
    role: "molecular docking search and binding-energy scoring",
    stages: ["docking"],
    overlaps: ["dockMolecule"],
    fidelity: "docking",
  }),
  entry("autodock-vina", "AutoDock Vina", "docking-md", {
    role: "fast docking poses and affinity scoring",
    stages: ["docking"],
    overlaps: ["dockMolecule"],
    fidelity: "docking",
  }),
  entry("gromacs", "GROMACS", "docking-md", {
    role: "atomistic molecular dynamics and free-energy workflows",
    stages: ["md"],
    overlaps: ["runMolecularDynamics"],
    fidelity: "atomistic-md",
    tier: 2,
  }),
  entry("openmm", "OpenMM", "docking-md", {
    role: "GPU/CPU atomistic molecular dynamics",
    stages: ["md"],
    overlaps: ["runMolecularDynamics"],
    binding: "python-adapter",
    fidelity: "atomistic-md",
    tier: 2,
  }),
  entry("pymol", "PyMOL", "molecular-visualization", {
    role: "structure, pocket and trajectory rendering",
    stages: ["visualization"],
    fidelity: "visualization",
  }),
  entry("chimerax", "UCSF ChimeraX", "molecular-visualization", {
    role: "structure, density and trajectory visualization",
    stages: ["visualization"],
    fidelity: "visualization",
  }),

  // ---- quantum chemistry & electronic structure ---------------------------
  entry("orca", "ORCA", "quantum-chemistry", {
    role: "DFT / ab initio geometry, interaction energies and spectra",
    stages: ["docking", "md", "admet"],
    overlaps: ["dockMolecule", "predictADMET"],
    fidelity: "quantum",
    tier: 2,
  }),
  entry("gaussian", "Gaussian", "quantum-chemistry", {
    role: "electronic-structure and thermochemistry calculations",
    stages: ["docking", "md", "admet"],
    overlaps: ["dockMolecule", "predictADMET"],
    fidelity: "quantum",
    tier: 2,
  }),
  entry("psi4", "Psi4", "quantum-chemistry", {
    role: "open-source electronic-structure calculations",
    stages: ["docking", "md", "admet"],
    overlaps: ["dockMolecule", "predictADMET"],
    fidelity: "quantum",
    tier: 2,
  }),
  entry("pyscf", "PySCF", "quantum-chemistry", {
    role: "Python electronic-structure / quantum-chemistry platform",
    stages: ["docking", "md", "admet"],
    overlaps: ["dockMolecule", "predictADMET"],
    binding: "python-adapter",
    fidelity: "quantum",
    tier: 2,
  }),

  // ---- numerical computing, CAS, optimization, symbolic regression ---------
  entry("numpy", "NumPy", "numerical", {
    role: "dense arrays, linear algebra and numerical kernels",
    stages: ["numerics"],
    binding: "python-adapter",
  }),
  entry("scipy", "SciPy", "numerical", {
    role: "ODE/PDE solvers, optimization, interpolation and statistics",
    stages: ["numerics", "pkpd"],
    overlaps: ["buildFreeCurve", "runParasiteDynamics"],
    binding: "python-adapter",
  }),
  entry("sympy", "SymPy", "cas", {
    role: "symbolic algebra, calculus, equation derivation and code generation",
    stages: ["symbolic"],
    binding: "python-adapter",
  }),
  entry("jax", "JAX", "numerical", {
    role: "autodiff and accelerated numerical simulation",
    stages: ["numerics", "admet"],
    binding: "python-adapter",
  }),
  entry("julia", "Julia", "numerical", {
    role: "high-performance numerical computing",
    stages: ["numerics"],
  }),
  entry("cvxpy", "CVXPY", "numerical", {
    role: "convex optimization for regimen and multi-objective trade-offs",
    stages: ["mpo", "pkpd"],
    overlaps: ["multiParameterScore"],
    binding: "python-adapter",
  }),
  entry("mpmath", "mpmath", "numerical", {
    role: "arbitrary-precision arithmetic for stiff / ill-conditioned checks",
    stages: ["numerics"],
    binding: "python-adapter",
  }),
  entry("pysr", "PySR", "symbolic-regression", {
    role: "symbolic regression to explicit interpretable equations (never an opaque policy)",
    stages: ["surrogate", "admet", "pkpd"],
    overlaps: ["predictADMET"],
    binding: "python-adapter",
  }),
  entry("sagemath", "SageMath", "cas", {
    role: "computer algebra, number theory and exact linear algebra",
    stages: ["symbolic"],
  }),
  entry("mathematica", "Wolfram Mathematica", "cas", {
    role: "symbolic and numeric computation",
    stages: ["symbolic", "numerics"],
  }),
  entry("matlab", "MATLAB", "numerical", {
    role: "matrix numerics, control and prototype solvers",
    stages: ["numerics"],
  }),

  // ---- automated theorem provers & proof assistants ------------------------
  entry("lean4", "Lean 4", "theorem-prover", {
    role: "machine-checked proofs of invariants, algebra and schedule constraints",
    stages: ["proof"],
    fidelity: "formal-proof",
  }),
  entry("coq", "Coq", "theorem-prover", {
    role: "formal proofs and certified decision procedures",
    stages: ["proof"],
    fidelity: "formal-proof",
  }),
  entry("isabelle", "Isabelle", "theorem-prover", {
    role: "interactive theorem proving and proof automation",
    stages: ["proof"],
    fidelity: "formal-proof",
  }),
  entry("z3", "Z3 Theorem Prover", "smt-solver", {
    role: "SMT / constraint checks for schedules, dose timing and invariants",
    stages: ["proof", "mpo"],
    binding: "python-adapter",
    fidelity: "formal-proof",
  }),

  // ---- mathematical visualization -----------------------------------------
  entry("geogebra", "GeoGebra", "visualization", {
    role: "interactive geometry construction",
    stages: ["visualization"],
    fidelity: "visualization",
  }),
  entry("manim", "Manim", "visualization", {
    role: "programmatic mathematical animation",
    stages: ["visualization"],
    binding: "python-adapter",
    fidelity: "visualization",
  }),
  entry("matplotlib", "Matplotlib", "visualization", {
    role: "static publication-quality plots",
    stages: ["visualization"],
    binding: "python-adapter",
    fidelity: "visualization",
  }),
  entry("plotly", "Plotly", "visualization", {
    role: "interactive plots and dashboards",
    stages: ["visualization"],
    binding: "python-adapter",
    fidelity: "visualization",
  }),

  // ---- continuum mechanics, fluids, FEA/CFD, electromagnetics --------------
  entry("openfoam", "OpenFOAM", "continuum", {
    role: "computational fluid dynamics",
    stages: ["continuum"],
    fidelity: "continuum",
    tier: 2,
  }),
  entry("fenics", "FEniCS", "continuum", {
    role: "finite-element PDE solving",
    stages: ["continuum"],
    binding: "python-adapter",
    fidelity: "continuum",
    tier: 2,
  }),
  entry("calculix", "CalculiX", "continuum", {
    role: "finite-element solid mechanics",
    stages: ["continuum"],
    fidelity: "continuum",
    tier: 2,
  }),
  entry("meep", "Meep", "continuum", {
    role: "FDTD electromagnetics and photonics",
    stages: ["continuum"],
    binding: "python-adapter",
    fidelity: "continuum",
    tier: 2,
  }),

  // ---- particle, astrophysics, rigid-body, radiation -----------------------
  entry("lammps", "LAMMPS", "particle-simulation", {
    role: "classical molecular / materials dynamics",
    stages: ["md", "particle"],
    overlaps: ["runMolecularDynamics"],
    fidelity: "atomistic-md",
    tier: 2,
  }),
  entry("rebound", "REBOUND", "particle-simulation", {
    role: "N-body astrophysical integration",
    stages: ["particle"],
    binding: "python-adapter",
    fidelity: "n-body",
    tier: 2,
  }),
  entry("mujoco", "MuJoCo", "rigid-body", {
    role: "rigid-body / multibody dynamics and control",
    stages: ["rigid-body"],
    binding: "python-adapter",
    fidelity: "rigid-body",
  }),
  entry("pybullet", "PyBullet", "rigid-body", {
    role: "physics simulation for robots and rigid bodies",
    stages: ["rigid-body"],
    binding: "python-adapter",
    fidelity: "rigid-body",
  }),
  entry("geant4", "Geant4", "particle-simulation", {
    role: "particle transport and radiation interaction",
    stages: ["particle"],
    fidelity: "particle-transport",
    tier: 2,
  }),

  // ---- quantum physics / quantum computing ---------------------------------
  entry("qutip", "QuTiP", "quantum-simulation", {
    role: "open quantum systems and master-equation dynamics",
    stages: ["quantum"],
    binding: "python-adapter",
    fidelity: "quantum-dynamics",
    tier: 2,
  }),
  entry("qiskit", "Qiskit", "quantum-computing", {
    role: "quantum circuits and simulators",
    stages: ["quantum"],
    binding: "python-adapter",
    fidelity: "quantum-circuit",
    tier: 2,
  }),
  entry("cirq", "Cirq", "quantum-computing", {
    role: "quantum circuit construction and simulation",
    stages: ["quantum"],
    binding: "python-adapter",
    fidelity: "quantum-circuit",
    tier: 2,
  }),

  // ---- physics-informed scientific ML --------------------------------------
  entry("modulus", "NVIDIA Modulus", "scientific-ml", {
    role: "physics-informed neural surrogates for PDE/field problems",
    stages: ["scientific-ml", "continuum"],
    binding: "python-adapter",
    fidelity: "physics-informed-ml",
    tier: 2,
  }),
  entry("deepxde", "DeepXDE", "scientific-ml", {
    role: "physics-informed neural networks for ODE/PDE problems",
    stages: ["scientific-ml", "continuum"],
    binding: "python-adapter",
    fidelity: "physics-informed-ml",
    tier: 2,
  }),
]);

const CATALOG_BY_ID = new Map(ENGINE_CATALOG.map((e) => [e.id, e]));

export function getEngineDescriptor(engineId) {
  const e = CATALOG_BY_ID.get(engineId);
  if (!e) throw new Error("unknown engine id: " + engineId);
  return e;
}

/**
 * Summarize the catalog. Pass `{ adapters: [...] }` with the engine ids that
 * have a real local adapter implementation; runtime availability is a separate
 * question answered by probing (see src/sim/adapters/index.js).
 */
export function engineReport(catalog = ENGINE_CATALOG, opts = {}) {
  const implemented = new Set(opts.adapters ?? []);
  const byCategory = {};
  const byTier = {};
  for (const e of catalog) {
    byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
    byTier[e.tier] = (byTier[e.tier] ?? 0) + 1;
  }
  const implementedKnown = catalog.filter((e) => implemented.has(e.id) || e.connected);
  const connected = catalog.filter((e) => e.connected);
  return {
    total: catalog.length,
    connected: implementedKnown.length || connected.length,
    declaredOnly: catalog.length - (implementedKnown.length || connected.length),
    implemented: implementedKnown.length,
    byCategory,
    byTier,
    statement: implementedKnown.length
      ? `${implementedKnown.length} local adapter(s) are implemented (${implementedKnown.map((e) => e.id).join(", ")}); probe them for runtime availability. All other tools remain declared-only, and the labelled in-repo surrogates stay the default instruments.`
      : "No external engine adapter is registered: every catalog entry is a declared adapter target and the labelled in-repo surrogates are the active instruments.",
  };
}

// ---------------------------------------------------------------------------
// Explicit adapter contract + in-memory registry.
// ---------------------------------------------------------------------------
export function defineEngineAdapter(spec = {}) {
  const engineId = spec.engineId;
  if (!engineId || typeof engineId !== "string") {
    throw new Error("engine adapter requires an engineId");
  }
  const known = CATALOG_BY_ID.get(engineId);
  if (!known) {
    throw new Error("engine adapter for unlisted engine id: " + engineId + " (declare it in ENGINE_CATALOG first)");
  }
  if (typeof spec.call !== "function") {
    throw new Error("engine adapter " + engineId + " requires a call(payload, options) function");
  }
  const stages = spec.stages ?? known.stages;
  for (const s of stages) {
    if (!known.stages.includes(s)) {
      throw new Error("engine adapter " + engineId + " claims unsupported stage: " + s);
    }
  }
  const adapter = {
    engineId,
    label: spec.label ?? known.label,
    category: known.category,
    stages: Object.freeze([...stages]),
    tier: spec.tier ?? known.tier,
    fidelity: spec.fidelity ?? known.fidelity,
    call: spec.call,
    probe: typeof spec.probe === "function" ? spec.probe : null,
    invoke(payload, opts = {}) {
      return spec.call(payload, opts);
    },
    describe() {
      return {
        engineId, label: this.label, category: this.category,
        stages: [...this.stages], tier: this.tier, fidelity: this.fidelity,
        binding: spec.binding ?? known.binding,
        hasProbe: typeof this.probe === "function",
      };
    },
  };
  return Object.freeze(adapter);
}

export function createEngineRegistry(adapters = []) {
  const byId = new Map();
  const registry = {
    register(adapter) {
      if (!adapter || typeof adapter.engineId !== "string" || typeof adapter.invoke !== "function") {
        throw new Error("register() needs an adapter built with defineEngineAdapter()");
      }
      if (byId.has(adapter.engineId)) {
        throw new Error("engine adapter already registered: " + adapter.engineId);
      }
      byId.set(adapter.engineId, adapter);
      return registry;
    },
    unregister(engineId) {
      return byId.delete(engineId);
    },
    get(engineId) {
      return byId.get(engineId) ?? null;
    },
    has(engineId) {
      return byId.has(engineId);
    },
    list(filter = {}) {
      let out = [...byId.values()];
      if (filter.stage) out = out.filter((a) => a.stages.includes(filter.stage));
      if (filter.category) out = out.filter((a) => a.category === filter.category);
      if (filter.tier != null) out = out.filter((a) => a.tier === filter.tier);
      return out;
    },
    describe() {
      const byCategory = {};
      for (const a of byId.values()) (byCategory[a.category] ??= []).push(a.engineId);
      return {
        count: byId.size,
        engines: [...byId.keys()],
        byCategory,
        probed: [...byId.values()].filter((a) => typeof a.probe === "function").length,
      };
    },
  };
  for (const a of adapters) registry.register(a);
  return registry;
}

/**
 * Invoke a registered external adapter. If none is registered this throws:
 * there is NO silent fallback to the surrogate. The caller explicitly decides
 * whether to use the in-repo surrogate or an external engine.
 */
export async function invokeEngine(registry, engineId, payload, opts = {}) {
  const adapter = registry?.get?.(engineId);
  if (!adapter) {
    throw new Error("no connected adapter for engine " + engineId + "; caller must choose the in-repo surrogate explicitly");
  }
  const result = await adapter.invoke(payload, opts);
  return {
    engineId: adapter.engineId,
    tier: adapter.tier,
    stages: [...adapter.stages],
    result,
  };
}

/** Report which instruments are connected for a pipeline stage. */
export function selectEnginesForStage(registry, stage) {
  const connected = registry?.list?.({ stage }) ?? [];
  return {
    stage,
    connected: connected.map((a) => a.engineId),
    fallback: "in-repo deterministic surrogate (explicitly labelled)",
    note: connected.length
      ? "connected adapters available; the caller chooses surrogate or adapter, never an implicit swap"
      : "no connected external adapter for this stage — the explicitly labelled in-repo surrogate is the only active instrument",
  };
}

// ---------------------------------------------------------------------------
// Accuracy benchmark protocol. Nothing here claims accuracy; it defines what
// must be measured before a claim is allowed.
// ---------------------------------------------------------------------------
export const ACCURACY_CLAIM_RULE =
  "No accuracy claim is made against an external tool until (1) a pre-registered benchmark on a held-out dataset is run, (2) uncertainty and failure modes are reported, and (3) prospective wet-lab / field / experimental validation agrees. Simulation is never biology itself.";

export const BENCHMARK_PROTOCOL = Object.freeze([
  Object.freeze({
    stage: "reaction",
    surrogate: "retrosynthesisPlan / reactionChecks",
    referenceEngines: ["ASKCOS", "AiZynthFinder", "RDKit"],
    metric: "top-k route validity, step-count calibration and expert route agreement on held-out routes",
    data: "held-out public reaction / route benchmark (e.g. USPTO-style split)",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "docking",
    surrogate: "dockMolecule",
    referenceEngines: ["AutoDock Vina", "AutoDock"],
    metric: "pose RMSD <= 2 Å, enrichment factor and affinity rank correlation on held-out complexes",
    data: "held-out PDB / PDBbind-style complexes",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "md",
    surrogate: "runMolecularDynamics",
    referenceEngines: ["GROMACS", "OpenMM", "LAMMPS"],
    metric: "RMSD / H-bond occupancy trajectories, stability classification agreement and binding free-energy error",
    data: "reproducible benchmark systems with published reference trajectories",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "admet",
    surrogate: "predictADMET",
    referenceEngines: ["DeepChem", "TorchDrug", "RDKit"],
    metric: "AUROC / MAE per ADMET endpoint with calibration and applicability-domain coverage",
    data: "public held-out ADMET benchmark split (e.g. TDC-style)",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "pkpd",
    surrogate: "simulatePKPD / runParasiteDynamics",
    referenceEngines: ["SciPy", "OpenMM"],
    metric: "exposure and clearance curve error vs measured PK/PD time series; calibration slope after wet-lab feedback",
    data: "published / wet-lab measured concentration-time and burden-time datasets",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "trial",
    surrogate: "runVirtualTrial",
    referenceEngines: ["prospective validation ledger"],
    metric: "prospective calibration: predicted vs observed efficacy/AE on registered pre-wet-lab entries",
    data: "ledger entries scored after human-approved wet-lab / field results",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "quantum",
    surrogate: null,
    referenceEngines: ["ORCA", "Gaussian", "Psi4", "PySCF"],
    metric: "energy / geometry MAE against high-level reference or experiment",
    data: "public quantum-chemistry benchmark sets",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "continuum",
    surrogate: null,
    referenceEngines: ["OpenFOAM", "FEniCS", "CalculiX", "Meep"],
    metric: "field / stress / scattering error against analytic and experimental benchmark cases",
    data: "analytic verification cases and experimental validation sets",
    status: "not-yet-benchmarked",
  }),
  Object.freeze({
    stage: "proof",
    surrogate: null,
    referenceEngines: ["Lean 4", "Coq", "Isabelle", "Z3"],
    metric: "independent replay / checking of generated proof or SMT certificates",
    data: "certificate suite for invariants and scheduling constraints",
    status: "not-yet-benchmarked",
  }),
]);

export function benchmarkProtocol(stage) {
  if (stage == null) return [...BENCHMARK_PROTOCOL];
  const row = BENCHMARK_PROTOCOL.find((b) => b.stage === stage);
  if (!row) throw new Error("unknown benchmark stage: " + stage);
  return row;
}

export default {
  ACCURACY_LADDER, ACCURACY_CLAIM_RULE, ENGINE_CATALOG, BENCHMARK_PROTOCOL,
  getEngineDescriptor, engineReport, defineEngineAdapter, createEngineRegistry,
  invokeEngine, selectEnginesForStage, benchmarkProtocol,
};
