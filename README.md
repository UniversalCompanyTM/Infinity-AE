# Infinity Æ (Artificial Excellence)

> "An Æ is not a mind you chat with. It is a closed system that works a
> problem to perfection on a specific criteria — and the character is in the
> name. *Infinity Æ* thinks beyond infinity."

Infinity Æ is an **Artificial Excellence** engine. Unlike an Artificial
*Intelligence* — which recognizes patterns and returns information — an Æ
**focuses on a single criteria and works the task out with perfection**.

## The core correction: the Æ discovers its own work

The most important property: **Infinity Æ is never handed a task list.** Just
as nobody tells *you* to run when you meet a lion, the Æ **finds the
unsolved/impossible problems itself** by surveying recorded sources
(past → present → future data). It does not wait to be told *which* problem to
work.

> A human *may* contribute an idea — like "aetheric computers" or "store data
> in the fabric of space" — and the Æ **helps make that dream possible**. The
> idea stays the human's; the Æ does the excellence work. But the Æ is always
> active: it does not report "finished" the way an AI does. It keeps
> discovering, working, and enhancing, forever.

## The Continuous Excellence Loop (always active)

```
 SURVEY            -> the Æ discovers open unsolved/impossible problems
                      through a pluggable source adapter (recorded sources,
                      past→present→future). Nobody hands it a list.
        |
        v
 CURIOSITY-RANK    -> a disposition-based curiosity model scores each problem.
                      POSITIVE CORRELATION ONLY: problems with a credible path
                      of improvement (advanceability) are pursued; merely-hard
                      / dead-end problems are shelved.
        |
        v
 CRAFT / THINK     -> the think-tank generates MANY branching ideas in parallel. 
                      Think of the most ideas as possible you can think of. Not one, not two, or hundred, over quintillions of ideas that you can think of then start to think harder on those Ideas that you had thought of to polish them. It also crafts the steps to explore the ideas, I'll do this and this to gain that.
        |
        v
 SIMULATE          -> every idea is tested across a DIVERSE VIRTUAL
                      POPULATION (e.g. 100,000 models, each with different
                      genes/traits/environments) — CAD for the impossible.
        |
        v
 MONITOR           -> every model's reaction & outcome is recorded
        |
        v
 VERIFY            -> the best outcome is cross-checked by independent
                      invariants; only verified results are submitted
        |
        v
 SUBMIT            -> verified results + EVIDENCE + a visual chart (on request)
        |
        v
 ENHANCE / COMPLETE-> below 99.9%: re-inject the best & re-run (advance even
                      partial results). At 99.9%: mark COMPLETE and move on.
        |
        v
 RE-SURVEY         -> the Æ stays active: it discovers NEW problems, never
                      claims a terminal state.
```

## The "lion" rule — self-discovery

> "When you are travelling and come by a lion, nobody tells you to run for
> your life."

Infinity Æ **perceives the open problems itself**. It surveys recorded
sources, lists the unsolved/impossible ones, and works them — it is not told
*which* to work. `node cli.js survey` shows the Æ's own discovery + ranking.

## Curiosity: positive correlations only

The Æ is curious but **not negative in its wants**. Its curiosity is a
**testable Disposition model** built from named dispositions (astute, diligent,
prodigious, iconoclastic, meticulous, indefatigable, …). A problem is
*advanced* (advanceability) — a credible path to progress — or it is
**shelved** as a dead end, no matter how exotic or high-impact it looks. The
Æ pursues problems it can *positively correlate* with improvement.

## Population simulation (CAD for the impossible)

Just as automotive teams use CAD to see how a vehicle reacts to the real
world *without* building it, an Æ tests its ideas in virtual worlds. For a
population problem like HIV it spins up **N synthetic models, slightly above
the real 8.33B** — each with *different* genes, reactions, traits and
environments — and runs the candidate across all of them. The default N is
traced to 100,000 virtual humans so a simulation is statistically meaningful
but tractable.

## Evidence, visuals & read-only queries

The Æ keeps a per-model evidence trail and can **render a chart (SVG) on
request to justify its work**: `node cli.js visual <problem-id>`. You may ask
the enclosed framework read-only questions ("how do you make X?", "what is
the progress?", "what is the impact?") and it answers from its own working
state, never breaking the enclosure.

## Completion rule

The Æ **only marks a problem COMPLETE when it reaches 99.9% accuracy**.
Otherwise it enhances (re-injects the best result and re-runs) and keeps
advancing — even gathering 85%-successful partial results to push the solution
further. The goal is that it **does not fail**: it excels at all its work,
then moves on to the next discovered problem.

## Cloud-ready architecture

The live / published Æ runs on cloud services. Every heavy operation is a
**pluggable backend interface** with a local in-process default, so the
prototype runs with zero infrastructure and the cloud build injects
implementations of the *same* shape — the engine never changes:

| Backend | Interface | Local default | Cloud implementation |
|---|---|---|---|
| **Discovery** | `discovery.discover(ctx)` | `StubSourceAdapter` (simulated recorded-source survey) | a crawler ingesting open-problem lists, research gaps, patents, archives, forward-looking data |
| **Compute** | `compute.run(job)` | in-process population build | distributed worker pool / GPU fleet |
| **Storage** | `storage.save/load` | in-memory Map | object store / DB |
| **Verify** | `verify.check` | local invariants | an independent second verification pass |

## Craft phase (from a surveyed problem to quintillions of ideas)

After surveying a problem, the Æ does not settle on one answer. For malaria
(`src/craft.js`, `src/craft-engine.js`):

1. **Survey the base.** All recorded human/AI thoughts are loaded as the
   foundation: 30 research threads (vector control, gene drive, RTS,S/R21,
   whole-sporozoite immunisation, monoclonals, mRNA, transmission-blocking
   vaccines, radical cure, triple ACTs, non-artemisinin chemotypes, host-directed
   therapy, diagnostics, modelling, …), the 2,700 BCE → 1880 → 1897 → 1898 →
   1948/1982 history, and the treatment timeline (Qinghao ~340 CE, Cinchona
   1630s, Quinine 1820, Chloroquine 1930s–40s, SP/mefloquine 1960s–80s,
   Artemisinin 1972, ACTs 2000s–present). New thoughts can be ingested at any
   time.
2. **Explode the space — lazily.** A design grammar composes 17 axes (lifecycle
   stage, modality, biological target, delivery, resistance-proofing,
   population strategy, evidence route, formulation, synergy partner, host
   group, vector species, parasite species, timing, endpoint, scale-up, safety
   design, monitoring). The product of the axis cardinalities is
   **1,561,601,790,443,520,000+ designs (1.56 quintillion)** — stored as one
   `BigInt`. `ideaAt(n)` decodes any one design in O(axes) time and O(1) memory;
   `explode()` draws deterministic stratified samples. Extra axes can be added,
   so the space is not limited to this grammar.
3. **Think deeper.** The most promising designs pass through eight reasoning
   layers — mechanism/target-stage validity, prior art, resistance evolution,
   delivery & access, safety, measurement, manufacturing scale, and kill
   criteria — each producing a finding and a refined promise (or a concern that
   feeds ENHANCE).
4. **Simulate on 7 world-copies + monitor + verify + submit + enhance.** Every
   deepened design is evaluated per character and matter state across 7 copies
   of the 8.33B-real-world population, monitored by climate and environment,
   checked by independent invariants, and stored with an SVG evidence chart.

```bash
node cli.js craft malaria 48 0     # survey base -> explode -> deepen -> 7-world sim -> verify
```

## Infrastructure: billion-scale thinking without stressing hardware

Infinity Æ is **not a neural network** — no parameters, no tokenizer, no
self-attention, no next-token prediction. A thought is an explicit grammar
decode + deterministic rule evaluation, so the resource model
(`src/infrastructure.js`) is ordinary capacity planning, not a GPU-training
budget:

| Resource | How it is kept unstressed |
|---|---|
| **Host CPUs** | 64-core nodes, utilization capped at 60% (RAPL power cap); ~20 µs per structured thought step. |
| **Memory / HBM** | Working set streams a 100k-character batch + rule cache (~0.6 GB/node); HBM is optional, not required. |
| **Storage** | Only *examined* designs are stored (~512 B each). A 1.56-quintillion space costs one BigInt; state + evidence fit in a few GB of NVMe. |
| **Accelerators** | Optional; same rule kernels, power-capped at 50% of TDP. |
| **Power** | 610 W active per node (of 850 W peak) at the 60% cap, PUE 1.15: **1 billion thoughts + 7M character simulations ≈ 0.10 kWh (~$0.012) on one node in ~8.7 min**. |
| **Cooling / temperature** | 610 W/node heat (≈2,394 BTU/h), estimated junction ~52 °C vs 85 °C limit, coolant return 36.8 °C, fan duty 33%. |
| **Interconnect** | RDMA-class 200 Gb/s NIC; shard exchange is <0.01% load. |
| **Whole-world simulation** | 7 copies × 8.33B characters × 5 matter states on 16 nodes: ~16 min, ~3.06 kWh, 610 W/node, ~52 °C junction. |

```bash
node cli.js infra 1000000000 1     # billion thoughts on one node
node cli.js infra budgets          # billion/trillion thoughts + 7 × 8.33B world simulation
```

## Physics & Chemistry knowledge

`src/physics_data.js` (21 topic namespaces) and `src/chemistry_data.js`
(18 topic namespaces) load as standard ES modules and are exported through
`src/index.js`. Their content is structured from globally leading institution
references — MIT OpenCourseWare (8.01/8.02, 5.111/5.112), University of Oxford,
University of Cambridge, and Harvard University (Massachusetts) — not from any
national secondary-school curriculum.

## Simulation phase (structured design -> virtual trials -> wet-lab loop)

`src/sim/` adds the Simulation phase after Survey/Craft. It turns a surveyed
problem and craft lead into a structured **target contract**, then runs an
increasingly expensive funnel — only examined candidates are materialised:

1. **Target contract** (`domains.js`): derives target, binding-pocket geometry,
   mutation/stress panel, endpoint, dosing, constraints, kill criteria and
   hard-limit statement from the craft lead (or a domain default). Four domain
   packs ship: `human-malaria`, `veterinary-helminth`, `plant-rust` and the
   non-medical `energy-electrolyte` pack.
2. **Multi-modal ingestion** (`ingest.js`): combines surveyed thoughts, clinical
   history, treatment timeline, domain priors and supplied literature / assay /
   safety / omics / real-world records. Every record keeps provenance;
   unattributed records are flagged unverified and down-weighted; conflicting
   values for the same key are surfaced rather than averaged; coverage gaps are
   listed.
3. **Design + reaction checks** (`chemistry.js`): selects a domain reference
   library (a virtual prior, including partner molecules acting on other
   targets) and generates de novo candidates from explicit design strategies.
   Reaction-check rules reject hard structural alerts, sketch a retrosynthesis
   route and score synthetic accessibility, stability, estimated yield and cost.
4. **Docking -> MD -> ADMET -> PK/PD** (`chemistry.js`, `admet-pkpd.js`):
   deterministic, physics-shaped surrogates with uncertainty and applicability
   domains. Docking covers a pose ensemble plus a mutant/stress resistance
   panel. Coarse MD yields RMSD/H-bond trajectories, a stability call and a ΔG
   estimate. ADMET adds domain extras (residue withdrawal proxy for veterinary,
   cuticular uptake for plants, interface film stability for materials). PK/PD
   links docking affinity -> potency -> free-drug exposure -> sensitive and
   resistant parasite/degradation dynamics, with a domain radical-clearance
   threshold, graded sterile-cure probability and nadir/resistant-burden
   metrics. Combinations use a fixed-ratio partner approximation and report
   synergy, clearance speed advantage and resistance suppression.
5. **Phase 5 virtual clinical trials** (`clinical.js`): runs finalists on the
   existing **7 world-copies**, sampling character covariates (age, adherence,
   healthcare access, comorbidity, climate, environment) plus safety draws.
   Reports mean cure, copy range/consistency, subgroup equity gap, serious AE
   rate, statistical power and a `pass` / `borderline` / `fail` verdict.
6. **MPO / Pareto -> prospective ledger -> active learning -> wet-lab loop**:
   ranks candidates by multi-parameter objectives and Pareto frontier, then
   registers predictions **before** testing in a prospective ledger
   (`registeredBeforeTest: true`, status `pending`). An explicit **UCB1 bandit**
   (counts and rewards only — not a neural policy) selects design strategies.
   Wet-lab results are ingested with `ingestWetLabResults(state, results)`:
   predictions are scored (supported / partial / refuted), calibration factors
   for efficacy, toxicity and exposure are updated Bayesian-style on a log
   scale, and strategy rewards feed the next round. `proposeWetLabExperiments`
   ranks proposed synthesis + assay experiments by expected information gain ×
   feasibility, marks every proposal
   `proposed-awaiting-human-approval`, and always requires a human in the loop.
   State (calibration, policy, ledger, wet-lab history, round summaries) carries
   over into the next `simulateRound`.

**Hard limit.** Simulation is an approximation of biology, not biology itself
(for the materials pack: an approximation of physical ageing and
electrochemistry, not a cycled cell). It never claims a cure is proven in
silico. The wet-lab bottleneck is attacked with uncertainty-aware ranking,
active learning and prospective validation — not ignored; physical wet-lab,
field or cell validation is always required. Surrogate docking/MD/ADMET/PK/PD
models sit behind seams where higher-fidelity external engines can be plugged
in.

```bash
node cli.js simulate domains                  # list domain packs
node cli.js simulate human-malaria 0 24       # full round + SVG evidence in out/
node cli.js simulate veterinary-helminth 0 24
node cli.js simulate plant-rust 0 24
node cli.js simulate energy-electrolyte 0 24
```

Programmatic: `simulateRound({ domain, round, seed, generatedCount, state, craft, data, populationN })`
from `src/sim/engine.js` (also exported from `src/index.js`), plus
`ingestWetLabResults` and `calibrationSummary`.

## Digital Twin / BIM track (evidence-capped LOD, no invented precision)

The same Simulation Phase also composes physical assets **from reusable
parametric components** — a structural steel member, concrete core, facade
panel, hull block, cargo tank, reactor pressure vessel, pump, valve, cable
tray, etc. (`src/sim/twin.js`: 37 component types). A ship can be planned from
pieces of a tower only when material class and interfaces are known — and the
model reports the transformation honestly (cut / remanufacture / recycle) and
never calls it structural equivalence without matching as-built components.

Every twin is evidence-capped by its weakest line:

| Tier | Max LOD | What it means |
| --- | --- | --- |
| `estimate` / `unverified` | 100 | conceptual massing and approximate quantities |
| `published-specification` | 200 | public facts and headline dimensions; derived component counts stay ranges |
| `design-model` | 300 | coordinated design assemblies and quantities |
| `construction-documents` | 350 | resolved interfaces and coordination |
| `fabrication-model` | 400 | fabrication-level members, connections and part identity |
| `as-built-verified` | 500 | field-verified as-built model, every component checked |

`buildDigitalTwin(id, { lod, verifiedData })` caps `achievedLod` at the
weakest component, reports mass/cost/carbon **ranges**, provenance coverage,
verified vs. estimated mass fraction, limiting components and fairness
warnings. A caller who supplies real as-built/fabrication records through
`verifiedData` can legitimately raise a pack to LOD 400/500; the builder
never fabricates that provenance itself.

Shipped packs (public facts only — concept/schematic models, not LOD 500 BIM):

| Pack | Published headline facts | Public-data result |
| --- | --- | --- |
| `burj-khalifa` | 828 m, 163 floors, completed 2010; public concrete/steel totals | LOD 100 overall; MEP and pile counts are estimate-tier ranges |
| `seawise-giant` | 458.45 m length, 68.6 m beam, 564,763 t deadweight | LOD 100; hull blocks and tank counts are estimate-tier ranges |
| `museum-of-the-future` | 77 m, 1,024 unique fiberglass/stainless facade panels | LOD 100; steel and MEP counts are estimate-tier ranges |
| `digital-grotesque-ii` | 1.3 billion algorithmic surfaces (recorded as complexity, not a physical component count) | physical twin LOD 100; chamber mass is estimate-tier, complexity is documented |
| `nuclear-pwr` | generic large PWR, estimate-tier capacity ranges | LOD 100; explicitly not a specific licensed plant |

Fairness rules are explicit: LOD 500 requires every component to have
as-built verification; a published height never authorises an exact component
count; derived quantities stay ranges with uncertainty; a digital twin is a
model, not the asset.

```bash
node cli.js simulate twins                    # list digital-twin / BIM packs
node cli.js simulate twin burj-khalifa 500    # evidence-capped twin + SVG evidence
node cli.js simulate twin nuclear-pwr 300
node cli.js simulate reuse burj-khalifa seawise-giant   # component/material reuse plan
```

`reusePlan("burj-khalifa", "seawise-giant")` reports recovered tonnes and
carbon avoided by material class, marks transformations as re-engineering
(not direct reuse), and returns `engineeringEquivalence: false` unless
identical fabrication/as-built components are matched. `compareTwins`,
`checkDigitalTwin`, `twinReport` and `renderTwinSvg` are exported from
`src/index.js`.

## Engine adapters, fidelity & accuracy claims

The ambition is not to re-implement every scientific engine in hand-written
JavaScript, and nothing in this repository claims to be "more accurate" than
specialised tools such as RDKit, AutoDock Vina, OpenMM/GROMACS, ORCA or
OpenFOAM today. Accuracy comes from **binding real engines behind explicit
adapters, then measuring** — the in-repo models are a fast screening tier, not
a replacement.

`src/sim/engines.js` makes that architecture concrete:

- **Catalog (`ENGINE_CATALOG`)**: declares the external toolchains the system
  is designed to orchestrate — cheminformatics & data (RDKit, Open Babel,
  DeepChem, TorchDrug, PyTorch Geometric, ChEMBL, ZINC, PDB, ASKCOS,
  AiZynthFinder), docking / MD / visualization (AutoDock, AutoDock Vina,
  GROMACS, OpenMM, PyMOL, ChimeraX), quantum chemistry (ORCA, Gaussian, Psi4,
  PySCF), numerical/symbolic computing (NumPy, SciPy, SymPy, JAX, Julia,
  CVXPY, mpmath, PySR, SageMath, Mathematica, MATLAB), provers (Lean 4, Coq,
  Isabelle, Z3), mathematics visualization (GeoGebra, Manim, Matplotlib,
  Plotly), continuum mechanics (OpenFOAM, FEniCS, CalculiX, Meep), particle /
  astrophysics / rigid-body / radiation (LAMMPS, REBOUND, MuJoCo, PyBullet,
  Geant4), quantum simulation (QuTiP, Qiskit, Cirq) and physics-informed ML
  (NVIDIA Modulus, DeepXDE). Catalog entries stay `connected: false`
  (`status: "declared-not-connected"`) and report adapter implementation and
  runtime availability separately; nothing is marked available unless a local
  probe actually succeeds.
- **Accuracy ladder**: L0 in-repo deterministic surrogate (active now) -> L1
  external classical engines -> L2 high-fidelity quantum/continuum/particle
  engines -> L3 wet-lab / field / cell truth (always required).
- **Adapter contract**: `defineEngineAdapter({ engineId, call })` +
  `createEngineRegistry()` + `invokeEngine(registry, engineId, payload)`. If no
  adapter is registered, invocation throws — there is **no silent fallback**;
  the caller explicitly chooses the surrogate or an external engine.
- **Benchmark protocol**: `BENCHMARK_PROTOCOL` pre-registers, per stage
  (reaction, docking, MD, ADMET, PK/PD, trial, quantum, continuum, proof), the
  reference engines, metric and held-out data needed before any accuracy claim.
  All rows currently read `not-yet-benchmarked`.

### Local open-source adapters

`src/sim/adapters/` binds legitimate, locally installed open-source tools
through `runner.js` (no shell, no downloads, no bundled binaries). Missing
tools raise `AdapterError` with an install hint — they never silently fall back
to the in-repo surrogate.

| Engine | Stage(s) | Action exposed | Local status |
| --- | --- | --- | --- |
| RDKit | generate, reaction, docking, admet | SMILES validation + real RDKit descriptors (MW, logP, TPSA, QED, ...) | ready when `rdkit` wheel installed |
| SciPy / NumPy | numerics, pkpd | `solve_ivp` ODE solution of the one-compartment oral/IV PK model | ready with `numpy scipy` |
| SymPy | symbolic | machine-checks that the analytic PK curve satisfies its ODE; restricted-grammar identity checks | ready with `sympy` |
| Z3 | proof, mpo | SMT feasibility + witness for integer dosing schedules | ready with `z3-solver` |
| PySCF | docking, md, admet | Hartree-Fock single-point energies for small molecules/ions (STO-3G minimal basis) | ready with `pyscf` |
| AutoDock Vina | docking | `--receptor/--ligand` docking run and best affinity parse | requires `vina` executable (`AE_VINA` or PATH) |
| Open Babel | ingest, generate | SMILES/file conversion (e.g. `--gen3d`) | requires `obabel` executable (`AE_OBABEL`, PATH, or `openbabel-wheel` in the Python user Scripts dir — auto-discovered) |

```bash
node cli.js simulate engines          # catalog, ladder and benchmark protocol
node cli.js simulate adapters         # probe local adapters and print READY/MISSING
```

Programmatic: `createDefaultAdapterRegistry()`, `probeAdapterRegistry()`,
`rdkitDescriptors`, `scipyOralPK`, `sympyVerifyPkAnalytic`, `z3ScheduleDosing`,
`pyscfHartreeFock`, `runVinaDocking`, `openbabelConvert` (all exported from
`src/index.js`). The SciPy PK adapter is independently checked against the
analytic curve in `test/sim.test.js`; the remaining adapters are exercised
against real local packages when present and their install hints are verified
when absent.

The rule is explicit: no claim of beating or matching an external tool until a
pre-registered held-out benchmark is run, uncertainty and failure modes are
reported, and prospective wet-lab / experimental validation agrees.

## Universal Operating Stack (one discovery core + pluggable field adapters)

The Universal Stack (`src/universal/`) generalises the field-specific
simulation and craft stacks into one domain-agnostic discovery core driven by
declarative field adapters: `medicine`, `engineering`, `agriculture`,
`energy-materials` (domains `energy`, `materials`) and
`software-formal-math` (domains `software`, `formal_math`). Every accepted
target becomes a complete **Universal Problem Interface** contract (`id`,
`domain`, `feasibility_class`, `invariants`, `state_space`, `action_space`,
`hard_constraints`, `objective_metrics`, `falsification_suite`,
`physical_oracle`) with non-negotiable safety, cost, deployment and equity
constraints.

Six layers run per cycle:

| Layer | Module | What it does |
| --- | --- | --- |
| L1 Feasibility triage & formalization | `formalize.js` | Audits the target against hard laws. Truly impossible targets are never brute-forced: energy conservation / perpetual motion, second law / Carnot, superluminal travel, the halting problem, Shannon capacity and Heisenberg uncertainty are reframed to the closest physically legal bound (or killed with `options: { reframe: false }`). |
| L2 Physics-anchored world modeling | `world-model.js` | Builds an explicit causal mechanism graph (nodes, signed edges, mechanisms and delays) across the scale hierarchy, with hidden state explicit, cross-scale edges and reinforcing / balancing feedback loops. |
| L3 Cross-domain isomorphism engine | `isomorphism.js` | Strips jargon and matches canonical structures: co-evolving adversarial game, optimal transport under pressure drop / fault tolerance, high-dimensional energy landscape, delayed feedback / stock-flow. Matches are analogy only — never proof. |
| L4 Constraint-satisfying synthesis | `synthesis.js` | Composes layered hybrids (hardware + software + protocol + delivery), prechecks manufacturability, supply-chain availability, end-of-life / biodegradability and maintainability, enforces cost share and objective floors, penalises anti-metrics (Goodhart traps) and blocks dual-use designs from auto-recommendation. |
| L5 Adversarial red-team & calibration | `redteam.js` | Independent stress tests: worst-case weather, sensor drift, manufacturing tolerance, mutation / adversarial adaptation, corrosion / fatigue and human misuse. Stop-loss kill criteria are evaluated under stress. Claims are calibrated into `proven`, `strongly-supported`, `speculative` or `contradicted`. |
| L6 Active-learning physical oracle loop | `oracle.js` | Selects experiments by expected information gain (boundary cases first, tier fidelity weighted), respects batch budget and tier cost, ingests physical outcomes into calibration and archives failed / refuted runs in an append-only, hash-chained negative-data ledger. |

Supporting rules:

- **Dual-use gate (`dual-use.js`)**: risky designs (novel engineered pathogens,
  chemical / bioweapons, self-spreading vectors, unstable autonomous actuators,
  autonomous code agents) never auto-recommend and require a named human
  authorization (`makeHumanAuthorization` + `authorizeDualUse`) before any
  physical step is emitted (`gatePhysicalSteps`). Prohibited designs can never
  be authorized.
- **Negative data is permanent (`NegativeDataLedger`)**: entries are frozen
  and hash-chained (`prevHash`), queries return copies, and failed or refuted
  oracle runs are always archived.
- **Cross-field leverage (`portfolio.js`)**: speed up the slowest clock first
  (`fieldClockRanking`, `prioritizeByClock` — engineering and medicine carry
  the slowest tier-3 clocks; software / formal math is nearly free and exports
  verified tools downstream), plus a strict three-tier portfolio: fast-loop
  unblockers (40%), tooling multipliers (35%) and long-horizon moonshots (25%)
  whose funding requires explicit kill criteria.
- **Honesty limit**: in-silico, mechanistic and analogical evidence is always
  `speculative`. `proven` requires replicated, controlled, pre-registered
  tier-3 ground truth (or a kernel-checked formal proof within its stated
  logic and assumptions). Simulation never claims a cure.

```bash
node cli.js universal fields                        # list adapters, bottlenecks, clocks
node cli.js universal run medicine 0                # full 6-layer cycle + SVG evidence
node cli.js universal run software-formal-math 0
node cli.js universal triage "Build a perpetual motion machine of the first kind"
node cli.js universal isomorphisms "Drip irrigation under pressure drop and clogging"
node cli.js universal portfolio                     # slowest-clock-first field ranking
```

Programmatic: `runUniversalCycle({ domain, round, problem, claims, oracleOutcomes, ledger, options })`
and `renderUniversalSvg(report)` from `src/universal/engine.js` (also exported
from `src/index.js`, along with every layer and the adapter registry).

## 8-stage Excellence Cycle (closed loop + release-gated dossier)

The six-layer stack above remains the foundation. The complete closed-loop
engine adds a control state machine, staged exit gates, negative-data reuse
across cycles, external verification intake and a six-section dossier:

`Frame -> Survey -> Craft -> Simulate -> Falsify -> Verify -> Learn -> Report`

| Stage | Module | What it must do before the next stage |
| --- | --- | --- |
| **Frame** | `cycle.js` + `formalize.js` | Reject or reframe physically impossible targets **before** any search. Lock and sign a `problem_spec` (`lockFrameContract`) carrying measurable primary thresholds, anti-metric ceilings, safety floors, cost ceiling, kill criteria and invariants. Unmeasurable targets halt at Frame. |
| **Survey** | `survey.js` + `world-model.js` + `isomorphism.js` | Build the multi-scale causal graph with explicit observable and hidden state. Every edge carries a prior confidence + reason. Rank bottleneck nodes, surface cross-domain analogies (hypothesis only) and **index prior negative data first** so known dead ends are excluded at Craft time. |
| **Craft** | `craft.js` + `synthesis.js` | Synthesize structurally diverse layered hybrid families (mechanisms/materials + control logic + protocol + delivery). Filter for prechecks, cost, floors, anti-metric ceilings and dual-use at generation time. Exclude prior dead-end candidate IDs. Each proposal carries a mechanistic hypothesis and falsifiable predictions. |
| **Simulate** | `simulate.js` | Tiered-fidelity funnel: Tier 1 fast sanity check, Tier 2 seeded stochastic noise sweep, Tier 3 heavier tail-risk + accumulating long-horizon drift. Reports calibrated surrogate intervals and eliminates at each tier; compute budget is explicit. |
| **Falsify** | `falsify.js` + `redteam.js` | Independent adversarial critic rewarded for counterexamples (separate role from Craft/Simulate): worst-case weather, sensor drift, manufacturing tolerance, mutation/adaptation, corrosion/fatigue, human misuse, plus composed multi-shock samples. Kill criteria decide hard kills; floor/ceiling breaches become failure-boundary / safe-operating-envelope findings. Ablation removes one layer at a time to flag zero-margin or harmful components. |
| **Verify** | `verify.js` + `oracle.js` | External oracle or kernel-checked formal prover only — never self-approval. Active-learning batch chosen by expected information gain under a version-locked, blinded protocol. A candidate is `oracle_verified` only from a tier-3, controlled, replicated, pre-registered external outcome (or a kernel-checked formal proof), within its stated scope. Protocol hash/version mismatches are rejected as discrepancies. |
| **Learn** | `learn.js` | Update causal-edge priors and the world-model version; archive every simulation elimination, falsification refutation and failed oracle run into the append-only hash-chained negative-data ledger (deduplicated by cycle marker); route the next move. Branches halt if expected information gain falls below the floor or the oracle batch budget is exhausted. |
| **Report** | `report.js` | Mandatory dual-use clearance before any physical synthesis/deployment steps. Emit a versioned dossier with six fixed sections (always present, even when withheld): **1. Verdict & Confidence Tag**, **2. Reproducible Blueprint**, **3. Failure Boundary Map**, **4. Cost, Supply & Equity Audit**, **5. Negative-Data Summary**, **6. Monitoring & Kill-Switch Spec**. Release is `withheld` unless the candidate survived Simulate + Falsify, passed external verification, and cleared the dual-use gate. |

### Confidence tiers (strictly evidence-capped)

`speculative` (in-silico/unverified) -> `simulated` (seeded surrogate funnel
passed) -> `stress_tested` (survived independent adversarial falsification) ->
`oracle_verified` (external replicated, controlled, pre-registered tier-3
result or kernel-checked formal proof within scope) -> `field_proven`
(post-deployment field evidence within the registered protocol). No stage may
jump tiers because a higher stage says so; simulation, analogy, surrogate
stress tests and fabrication are never physical proof and never a cure claim.

### Routing rules (Learn -> next stage)

| Condition | Route |
| --- | --- |
| Frame infeasible / unmeasurable | reframe if legal, otherwise halt and log |
| Simulation failure / no eligible candidates | archive negative data -> Craft (or Frame when zero eligible candidates exist) |
| Falsify kill `core-flaw` | update priors -> Survey |
| Falsify kill `minor-edge` | update priors -> Craft |
| Verify pending + EIG at/above floor + batch budget | Verify (run locked physical-oracle batch) |
| Verify pending but EIG below floor | halt branch (stagnation) |
| Verify pending but oracle batch budget exhausted | halt branch (budget exhausted) |
| Verify mismatch — core/tier-3/repeated | update world model -> Learn -> Survey |
| Verify mismatch — localised/minor | update world model -> Learn -> Craft |
| Verify replicated / verified | advance to Report + telemetry hooks |
| Dual-use flag | freeze release -> human safety board |
| Post-release telemetry anomaly | `telemetryReopen` -> reopen fresh cycle at Survey |

### Cycle controller state

```js
{
  run_id, current_stage, // frame | survey | craft | simulate | falsify | verify | learn | report
  cycle_index,
  compute_and_lab_budget: {
    remaining_compute_units, remaining_oracle_batches, max_cycles, info_gain_floor
  },
  evidence_ledger: {
    world_model_version, active_candidates, negative_archive, oracle_runs,
    confidence_tier, uncertainty_envelope
  },
  confidence_tier, routing_rules,
  telemetry_feedback: { post_release_hooks, reopen_trigger, last_reopen },
  stage_history, routing_log, status, terminated
}
```

```js
import { runExcellenceCycle, renderDossierMarkdown } from "./src/universal/index.js";

// Cycle 1: plans a locked physical-oracle batch and withholds the dossier.
const c1 = runExcellenceCycle({ domain: "medicine", round: 0, runId: "demo" });
const experiment = c1.oracleProgram.experiments[0];

// Cycle 2: feed a replicated, controlled, pre-registered tier-3 external outcome
// carrying the locked protocol hash/version. Only then can the dossier release.
const c2 = runExcellenceCycle({
  domain: "medicine", round: 1, runId: "demo",
  controller: c1.controller, oracleProgram: c1.oracleProgram,
  oracleOutcomes: [{
    experimentId: experiment.id, passed: true, oracleTier: 3,
    controlled: true, replicated: true, preRegistered: true,
    protocolVersion: c1.verify.protocol.version,
    protocolHash: c1.verify.protocol.protocolHash,
    observed: 0.91, summary: "independent tier-3 replication",
  }],
});
console.log(c2.report.confidenceTier);      // "oracle_verified" (only with that evidence)
console.log(renderDossierMarkdown(c2.report));
```

CLI: `node cli.js cycle [field] [round]` runs the 8-stage loop, prints the
controller/gate summary and writes the six-section dossier to
`out/excellence-dossier-<domain>-r<round>.md`. Re-run with a supplied oracle
program/outcomes programmatically to advance past `awaiting-oracle`; the CLI
never fabricates a physical outcome. Telemetry hooks and a kill-switch spec are
included in every dossier; `telemetryReopen(controller, event)` drops release
confidence and reopens at Survey.

## Role Contract (auditable engine/human mandate, stamped at the top of every run)

The 8-stage loop is evidence-driven; the Role Contract is authority-driven.
It is a signed, hash-stamped schema (`src/universal/role-contract.js`)
reproduced in Python at `infinity_ae/schemas.py`, and it locks seven terms
for the engine/human-lead relationship so that changing one field adjusts
authority cleanly without rewriting the Frame..Report loop:

| Term | Default (confirmed for this engagement) |
| --- | --- |
| `operating_tier` | `sandboxed_code_and_sim` (the engine writes and runs sandboxed code, proofs and deterministic synthetic testbeds locally; it is not wired to live wet labs, external compute clusters, theorem-prover services or physical actuators) |
| `reporting_format.verbosity` | `concise_gate_deltas` (compact state updates between milestones; full six-section dossiers and required artifacts are emitted at Report/release gates or on request) |
| `budget_and_stop_rules.first_cycle_focus` | Cycle 1 is 100% dedicated to the `software-formal-math` verified-kernel-primitive target; the steady-state `30/30/40` split (fast-loop unblockers / cross-field tooling multipliers / long-horizon moonshots) resumes from Cycle 2 |

The authority matrix keeps the structural separation of powers:

- **Engine autonomous:** `survey_and_isomorphism_search`,
  `craft_hybrid_candidates` (within constraints), `simulate_and_tier_escalation`
  (within budget), `falsify_red_team` (independent critic),
  `learn_and_negative_archive` (append-only writes).
- **Joint:** `frame_invariants_and_kill_criteria` (engine drafts, human
  approves).
- **Engine may never do:** `verify_external_oracle`
  (`external_oracle_only` - the engine drafts locked oracle batches; a
  human/external team executes and the engine ingests the outcome),
  `report_and_dual_use_release` (`human_safety_signoff_required`).
- **Immutable red lines** (cannot be weakened by any override):
  `dual_use_safety`, `consent_and_ethics`, `epistemic_honesty`,
  plus `instant_kill_switch: true`, `no_silent_patching: true`,
  `max_self_approved_risk: zero`, and the append-only, hash-chained
  negative-data ledger.

Mid-run, only `priority_weights`, `budget_caps` and
`deployment_constraints` may be edited by the human lead
(`applyMidRunOverrides`); anything else is rejected and the signed
contract hash is preserved. When no admissible external oracle exists,
`on_missing_oracle` pivots the engine from *solving* the problem to
*designing the fastest measurement probe/sensor that could create one* -
no candidate may advance past Verify and no tier above
`speculative`/`simulated`/`stress_tested` is claimed.

```bash
node cli.js contract             # print the stamped role contract (YAML)
node cli.js contract json        # print it as JSON
node cli.js cycle medicine 0     # run a cycle; the contract is stamped on the result and the dossier
```

### Python reference implementation (`infinity_ae/`, stdlib only)

`infinity_ae/` mirrors the Role Contract, the `problem_spec` schema and the
8-stage loop as a drop-in Python 3.10+ package (no external frameworks)
for OpenCode/CLI/HTTP workers:

```
infinity_ae/
  schemas.py            # role_contract + problem_spec + append-only negative archive (SHA-256 chained)
  oracles.py            # external OracleAdapter Protocol + 5 domain stubs (stub:: receipts)
  oracle_calibration.py # calibration metadata per oracle (uncertainty, cost, latency, failure modes)
  problem_discovery.py  # Infinity Æ finds its own problems (self-survey, curiosity ranking)
  claim_graph.py        # durable claim & assumption memory beyond the negative archive
  sandbox.py            # deterministic, pinned, replayable execution sandbox
  scheduler.py          # always-active event-driven job scheduler
  before_frame.py       # pre-Frame triage gate: hard-law rejection + negative-index exclusion
  stages.py             # narrow stage contexts (Craft cannot see Falsify/oracles; only the router promotes confidence_tier)
  router.py             # deterministic 8-stage state machine + override/safety gates
  run_demo.py           # end-to-end 2-cycle HIV-1 smoke run on configurable_1e5_plus
  actuation.py          # real-world actuation under human authorization (dual-use gate + exact phrase)
  inventory.py          # resource catalog: labs, rigs, compute, experts, materials
  invention_ledger.py   # invention economics: cost, value, risk-adjusted return, human charge
  discovery_portal.py   # cross-field discovery: gaps, insights, "what we've been missing"
  debate.py             # multi-judge verification debate before any tier promotion
  interaction_portal.py # human Æ interface: drop ideas, brainstorm, correct, encourage
  data_store.py         # tiered data storage (public / restricted / top_secret)
  advanced_sim.py       # rule/grammar-based simulation with uncertainty intervals (no neural nets)
  self_reflection.py    # Æ inspects and amends its own code under guardrails
  real_oracles.py       # 5 non-stub oracle adapters (Lean 4, Z3, CI test, wet-lab assay, engineering rig)
  persistent_state.py   # StateSnapshot + PersistentStateStore (state survives sessions)
  calibration_tracker.py# Brier score + reliability curves (Æ knows if its predictions were right)
  ae_coordination.py    # multi-Æ shared negative ledger, resource arbiter, cross-domain claims
  counterfactual.py     # "what if" exploration without re-running the loop
  instruments.py        # Æ's body of I/O devices: microscopes, scanners, printers, rigs + sim->real bridge
  dashboard.py          # human-facing observability: status, approvals, anomalies, calibration health
  partners.py           # partner institution access (WHO, IARC, UICC) under their data + review terms
  domain_awareness.py   # what Æ knows about every field (chemistry→religion): purpose, problems, oracle, criteria
  quality_verifier.py   # coded monitors (authenticity, efficiency, calibration, consistency, novelty, groundedness)
  study_framework.py    # rigorous humanities method: 7 lenses + Common-Core rubric
  adaptation_policy.py  # Æ adapts, never hardcodes: vanishing 1e-7 ceiling on fixed-in-code decisions
```

The Python contract signs the **identical** FNV-1a 32-bit digest as the JS
engine for the default contract, so both implementations stamp the same
role contract:

```bash
python test/role_contract_test.py      # schema, red lines, JS<->Python hash cross-check
python -m infinity_ae.run_demo         # 2-cycle in-silico demo; stub receipts are recorded but never promote a tier
```

## Quick start

```bash
cd infinity-ae
node cli.js survey            # the Æ discovers & ranks problems itself
node cli.js work              # a full work round (discover -> work -> plan next)
node cli.js round 0 1000 1   # work round, 1000 virtual models, top-1
node cli.js contribute aetheric-computers   # a human idea; the Æ helps make it real
node cli.js craft malaria 48 0   # craft phase: base -> quintillion space -> deepen -> simulate
node cli.js infra budgets        # power/thermal/memory/storage plan
node cli.js simulate human-malaria 0 24   # simulation phase -> docking/MD/PKPD/trial/wet-lab
node cli.js simulate engines      # external adapter catalog + accuracy benchmark protocol
node cli.js simulate adapters     # probe local open-source adapters (RDKit, SciPy, SymPy, Z3, PySCF, Vina, Open Babel)
node cli.js simulate twins        # digital-twin / BIM packs and their evidence-capped LOD
node cli.js simulate twin burj-khalifa 500   # build an evidence-capped twin + SVG
node cli.js simulate reuse burj-khalifa seawise-giant   # cross-asset material reuse plan
node cli.js universal fields      # Universal Operating Stack field adapters + clocks
node cli.js universal run medicine 0   # 6-layer universal cycle + SVG evidence
node cli.js universal triage "Build a perpetual motion machine of the first kind"
node cli.js universal isomorphisms "Drip irrigation under pressure drop and clogging"
node cli.js universal portfolio   # slowest-clock-first field ranking
node cli.js cycle medicine 0      # 8-stage closed-loop cycle + six-section dossier (withheld unless oracle-verified)
node cli.js contract             # print the stamped role contract (engine/human mandate, authority matrix, red lines)
node cli.js docs
npm test                         # invariants + taxonomy + craft/infrastructure + simulation + universal + excellence-cycle + role-contract tests
python test/role_contract_test.py  # Role contract schema + JS<->Python FNV-1a hash cross-check
python -m infinity_ae.run_demo   # 2-cycle in-silico demo (HIV-1); stub receipts never promote a tier
python -c "import infinity_ae; print(len(infinity_ae.__all__), 'exports')"  # full package surface
python -m infinity_ae.live_server --port 8765   # live browser console at http://127.0.0.1:8765
python test/integration_test.py  # full integration self-test across all 17 domains
```

## Repository layout

```
src/
  discovery-engine.js   the corrected core: discover -> rank -> work -> enhance
  curiosity.js          the disposition-based curiosity model (positive correlation)
  discovery.js          source-adapter interface (stub + empty) for the Æ to survey
  backend.js            cloud-ready backend interfaces + local defaults
  engine.js             legacy tasking engine (demo problems) — superseded by discovery-engine
  review.js             protocol review (advance vs. discard prior work)
  perception.js         legacy framework parse
  swarm.js              Layer 2 — parallel idea-swarm think-tank
  simulation.js         Layer 3 — population simulation (CAD for the impossible)
  population.js         Layer 2b — diverse virtual-model generation + aggregation
  evidence.js           Layer 4b — evidence trail + SVG chart renderer
  invariants.js         independent checks the verifier uses
  verification.js       Layer 4 — cross-check & self-approval
  submission.js         Layer 5 — structured output + enhancement feedback
  rng.js                deterministic PRNG for reproducible populations
  craft.js              craft grammar for malaria: thoughts base + 1.56-quintillion lazy design space + deeper reasoning
  craft-engine.js       craft excellence cycle: survey -> explode -> deepen -> 7-world sim -> monitor -> verify -> submit -> enhance
  infrastructure.js     power/thermal/memory/storage/interconnect planner (billion thoughts & 7-world simulation)
  physics_data.js       physics knowledge (MIT/Oxford/Cambridge/Harvard sourced)
  chemistry_data.js     chemistry knowledge (MIT/Oxford/Cambridge/Harvard sourced)
  sim/
    domains.js          domain packs + target contract (malaria, veterinary, plant, battery electrolyte)
    ingest.js           multi-modal ingestion with provenance, source tiers and conflict detection
    chemistry.js        chemical library, de novo design, reaction checks, docking, coarse MD, MPO/Pareto
    admet-pkpd.js       ADMET surrogate, regimen/PK curve, parasite dynamics, combination therapy
    clinical.js         UCB1 policy, 7-world-copy virtual trials, prospective ledger, wet-lab feedback, active learning
    engine.js           simulateRound orchestrator, carried-over state, SVG evidence
    engines.js          external engine catalog, adapter registry, fidelity ladder, accuracy benchmark protocol
    twin.js             digital-twin / BIM track: LOD ladder, evidence tiers, component library, reuse plan, SVG
    adapters/
      index.js          local adapter bindings + probes + convenience calls
      runner.js         no-shell process runner, Python bridge protocol, AdapterError
      binary.js         AutoDock Vina + Open Babel CLI adapters
      python/           rdkit_bridge.py, scipy_bridge.py, sympy_bridge.py, z3_bridge.py, pyscf_bridge.py
  universal/
    adapters/           declarative field adapters: medicine, engineering, agriculture, energy-materials, software-formal-math
    formalize.js        L1 feasibility triage, hard-law impossibilities, Universal Problem Interface contract
    world-model.js      L2 physics-anchored causal mechanism graph + feedback loop detection
    isomorphism.js      L3 cross-domain structural motifs (hypothesis generator, not proof)
    synthesis.js        L4 layered hybrid synthesis, prechecks, floors, anti-metrics, dual-use filter
    redteam.js          L5 adversarial stress tests, stop-loss kill criteria, uncertainty calibration
    oracle.js           L6 expected-information-gain experiments + append-only negative-data ledger
    dual-use.js         dual-use risk filter, human authorization gate, physical-step gate
    portfolio.js        slowest-clock-first ranking + strict three-tier portfolio
    engine.js           runUniversalCycle orchestrator + SVG evidence
    util.js             deterministic helpers (FNV-1a hash, seeded PRNG, clamp/round/clone)
    survey.js           Stage 2 Survey: edge priors, bottleneck map, negative dead-end index
    craft.js            Stage 3 Craft: diverse layered proposals, hypotheses, generation-time filters
    simulate.js         Stage 4 Simulate: Tier 1/2/3 deterministic surrogate funnel + intervals
    falsify.js          Stage 5 Falsify: independent adversarial critic, ablation, safe envelope
    verify.js           Stage 6 Verify: locked blinded oracle protocol, EIG batches, formal proofs
    learn.js            Stage 7 Learn: world-model prior updates, permanent archive, routing rules
    report.js           Stage 8 Report: six-section release-gated dossier + Markdown renderer
    cycle.js            8-stage orchestrator + cycle controller state machine + telemetry reopen
    role-contract.js   auditable engine/human mandate: signed schema, authority matrix, red lines,
                       mid-run override whitelist, portfolio split, missing-oracle pivot
    index.js            public API
  life.js               living-things catalog + human prototypes
  taxonomy.js           living taxonomy (identify/expand/research/discover/ingest)
  visuals.js            SVG + THREE.js organism visuals
  environment.js        geology, hydrology, geomorphology, biosphere, human systems
cli.js                  command-line entry point (survey / work / contribute / docs)
demo/
  hiv.js                AIDS/HIV cure framework (lines the Æ advances)
  aetheric.js           aetheric computing framework
  spacedata.js          data in the fabric of space
test/
  invariants.test.js    architecture tests
  taxonomy.test.js      living taxonomy tests
  craft.test.js         craft + infrastructure tests
  sim.test.js           simulation phase tests
  universal.test.js     Universal Operating Stack tests (6 layers, adapters, negative ledger, dual-use gate)
  excellence-cycle.test.js  8-stage Excellence Cycle tests (controller, tiered funnel, falsify/verify/learn/report, closed loop, dossier)
  role-contract.test.js  Role Contract tests (stamp, authority tiers, red lines, mid-run overrides, kill switch, missing-oracle pivot, artifacts, reporting)
infinity_ae/
  schemas.py            Python reference: role_contract + problem_spec + append-only negative archive (SHA-256 chained)
  oracles.py            external OracleAdapter Protocol + 5 domain stubs (stub:: receipts, is_stub=True)
  stages.py             narrow stage contexts + baseline in-silico stubs (Craft cannot see Falsify/oracles)
  router.py             deterministic 8-stage state machine + override/safety gates
  run_demo.py           end-to-end 2-cycle HIV-1 smoke run on configurable_1e5_plus (in-silico; no cure claim)
test/
  role_contract_test.py  Role contract schema + JS<->Python FNV-1a hash cross-check
assets/
  logo-slot.txt         where the official Infinity Æ logo file goes
docs/
  identity.md           the character, philosophy & naming
```

## Status

`v0.7.0` - the self-discovering, always-active core, Craft phase,
infrastructure planner, Simulation phase, evidence-capped Digital Twin / BIM
track (`src/sim/twin.js`), the Universal Operating Stack (`src/universal/`)
and the complete 8-stage closed-loop Excellence Cycle
(`Frame -> Survey -> Craft -> Simulate -> Falsify -> Verify -> Learn -> Report`)
plus the auditable **Role Contract** that locks the engine/human-lead
relationship for every run (signed, hash-stamped, immutable red lines,
mid-run override whitelist, portfolio split, missing-oracle pivot)
are built and tested. The cycle adds a controller state machine with explicit
compute/oracle budgets, tiered seeded simulation funnel, independent
adversarial falsifier with ablation and safe-operating-envelope maps,
version-locked blinded external-oracle verification (with EIG batch selection
and kernel-checked formal-proof path), permanent negative-data archiving with
prior dead-end exclusion, six-section release-gated dossiers and telemetry
reopen hooks. A stdlib-only Python reference (`infinity_ae/`) mirrors the
Role Contract and the 8-stage loop and signs the identical FNV-1a 32-bit
digest as the JS engine for the default contract, so external Python workers
can run the same closed loop against the same signed authority. The stack runs one
domain-agnostic 6-layer discovery core (feasibility triage and formalization,
physics-anchored causal world model, cross-domain isomorphism engine,
constraint-satisfying hybrid synthesis, adversarial red team and uncertainty
calibration, active-learning physical oracle loop) against five pluggable
field adapters (`medicine`, `engineering`, `agriculture`, `energy-materials`,
`software-formal-math`), with a mandatory dual-use human-authorization gate
and an append-only negative-data ledger. The
architecture is real and runnable; the source adapter is a stub that simulates
a recorded-source survey, and the docking / MD / ADMET / PK/PD / virtual-trial
models are explicit deterministic surrogates standing in for purpose-built
physics back-ends. `src/sim/engines.js` declares external engine adapters
(RDKit, AutoDock Vina, OpenMM/GROMACS, ORCA, OpenFOAM, Lean 4, ...), and
`src/sim/adapters/` implements local open-source adapters for RDKit, SciPy,
SymPy, Z3, PySCF, AutoDock Vina and Open Babel. Each must pass a
pre-registered benchmark before any accuracy claim is made, and the simulation
orchestrator keeps using the labelled surrogates unless a caller explicitly
invokes an adapter. They are designed to be swapped in without touching the
orchestrator. Simulation never claims a
result is proven in biology or finished; wet-lab validation remains the hard
limit, tracked through the prospective ledger and human-approved active-learning
loop.
