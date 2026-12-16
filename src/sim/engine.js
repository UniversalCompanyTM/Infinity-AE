// Simulation Phase — orchestrator
// ----------------------------------------------------------------------------
//   TARGET CONTRACT (from Survey + Craft)
//   -> MULTI-MODAL INGEST
//   -> GENERATIVE DESIGN + CHEMICAL LIBRARY SELECTION + REACTION CHECKS + MPO
//   -> MOLECULAR DOCKING (ensemble + resistance panel)
//   -> MOLECULAR DYNAMICS (top hits only)
//   -> ADMET (A, D, M, E, T + applicability/uncertainty)
//   -> PK/PD (dosing simulation, parasite clearance, combinations)
//   -> PHASE 5 VIRTUAL CLINICAL TRIAL (7 world-copies, subgroups, power)
//   -> PROSPECTIVE VALIDATION LEDGER + ACTIVE LEARNING + WET-LAB PROPOSALS
//   -> ENHANCE / STORE / STAY ACTIVE
//
// `simulateRound()` is async because it persists through the pluggable
// storage backend. Wet-lab results are fed back through
// `ingestWetLabResults(state, results)` and the returned state is passed as
// `{ state }` to the next `simulateRound()` call; calibration factors and the
// design-strategy policy then change the next round's predictions.

import { defaultBackends } from "../backend.js";
import { MALARIA } from "../craft.js";
import {
  getDomainPack, buildTargetContract, targetProfileFor,
} from "./domains.js";
import { ingestMultiModal, summarizeIngest } from "./ingest.js";
import {
  DESIGN_STRATEGIES, STRATEGY_LABELS, selectLibrary, generateMolecules,
  reactionChecks, dockMolecule, runMolecularDynamics, multiParameterScore,
  paretoFrontier,
} from "./chemistry.js";
import { predictADMET, simulatePKPD, modelCombination } from "./admet-pkpd.js";
import {
  normalizeState, selectStrategy, updatePolicy, summarizePolicy, runVirtualTrial,
  makePredictionEntry, ingestWetLabResults, calibrationSummary, proposeWetLabExperiments,
} from "./clinical.js";

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}
function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}
const roundTo = round;
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function escapeXml(s) {
  return String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&apos;" }[c]));
}

/** Compact standalone SVG evidence chart for a simulation round. */
export function renderSimulationSvg(final) {
  const w = 920;
  const h = 560;
  const bars = [];
  const funnel = final.funnel;
  const funnelRows = [
    ["pool", funnel.pool],
    ["reaction pass", funnel.reactionPassed],
    ["docked", funnel.docked],
    ["MD", funnel.mdSimulated],
    ["ADMET + PK/PD", funnel.pkpd],
    ["virtual trial", funnel.virtualTrials],
  ];
  const maxF = Math.max(1, ...funnelRows.map(([, v]) => v));
  funnelRows.forEach(([label, v], i) => {
    const y = 92 + i * 36;
    const bw = Math.round((v / maxF) * 300);
    bars.push(`<text x="28" y="${y + 15}" font-size="13" fill="#334155">${escapeXml(label)}</text>`);
    bars.push(`<rect x="160" y="${y}" width="310" height="20" rx="4" fill="#e2e8f0"/>`);
    bars.push(`<rect x="160" y="${y}" width="${bw}" height="20" rx="4" fill="#0ea5e9"/>`);
    bars.push(`<text x="${168 + bw}" y="${y + 15}" font-size="12" fill="#0f172a">${v}</text>`);
  });

  const trialRows = (final.candidates ?? []).filter((c) => c.trial).slice(0, 6);
  const trialBars = [];
  trialRows.forEach((c, i) => {
    const y = 96 + i * 44;
    const p = clamp01(c.trial.meanCureRate);
    const bw = Math.round(p * 280);
    trialBars.push(`<text x="520" y="${y + 14}" font-size="12" fill="#334155">${escapeXml((c.name || c.id).slice(0, 26))}</text>`);
    trialBars.push(`<rect x="520" y="${y + 20}" width="280" height="12" rx="3" fill="#e2e8f0"/>`);
    trialBars.push(`<rect x="520" y="${y + 20}" width="${bw}" height="12" rx="3" fill="${c.trial.verdict === "pass" ? "#16a34a" : c.trial.verdict === "borderline" ? "#f59e0b" : "#dc2626"}"/>`);
    trialBars.push(`<text x="808" y="${y + 31}" font-size="12" fill="#0f172a">${(p * 100).toFixed(1)}%</text>`);
  });

  const best = final.best;
  const lines = [
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="#ffffff"/>`,
    `<text x="28" y="34" font-size="20" font-weight="700" fill="#0f172a">Infinity Æ — Simulation Phase Evidence</text>`,
    `<text x="28" y="56" font-size="12" fill="#475569">${escapeXml(final.domain.label)} · round ${final.round} · ${escapeXml(final.targetContract.target.id)} · prospective ledger ${final.validation.ledgerSummary?.pending ?? 0} pending / ${final.validation.ledgerSummary?.scored ?? 0} scored</text>`,
    `<text x="28" y="80" font-size="13" font-weight="600" fill="#0f172a">Funnel: only examined candidates are materialised</text>`,
    ...bars,
    `<text x="520" y="80" font-size="13" font-weight="600" fill="#0f172a">Phase 5 virtual trial — mean cure across 7 world-copies</text>`,
    ...trialBars,
    `<line x1="28" y1="330" x2="892" y2="330" stroke="#cbd5e1"/>`,
    `<text x="28" y="356" font-size="13" font-weight="600" fill="#0f172a">Best simulated candidate (requires wet-lab validation)</text>`,
    best
      ? `<text x="28" y="380" font-size="13" fill="#0f172a">${escapeXml(best.name)} — MPO ${best.mpo.mpoScore}, virtual cure ${(best.trial.meanCureRate * 100).toFixed(1)}%, serious AE ${(best.trial.seriousAERate * 100).toFixed(2)}%, verdict ${best.trial.verdict}</text>`
      : `<text x="28" y="380" font-size="13" fill="#991b1b">No candidate cleared the virtual screen yet.</text>`,
    `<text x="28" y="412" font-size="12" fill="#334155">Docking + MD: surrogate models (pluggable external engines). Hard limit: ${escapeXml(final.hardLimit.statement)}</text>`,
    `<text x="28" y="432" font-size="12" fill="#334155">Active learning: proposed next experiments — ${final.activeLearning.experiments.length}; human-in-the-loop approval required.</text>`,
    `<text x="28" y="464" font-size="12" fill="#334155">Prospective predictions (pre-wet-lab):</text>`,
    ...(final.validation.ledger.slice(-4).map((e, i) => `<text x="40" y="${486 + i * 17}" font-size="11" fill="#475569">${escapeXml(e.candidateId)} — predicted cure ${(e.prediction.primaryCureRate * 100).toFixed(1)}% ± range ${e.uncertainty.trialRange}; status ${escapeXml(e.status)}</text>`)),
    `</svg>`,
  ];
  return lines.join("\n");
}

/**
 * Run one full Simulation Phase round.
 *
 * @param {object} [opts]
 * @param {object} [opts.problem=MALARIA]      surveyed problem (for ingestion + target)
 * @param {object} [opts.craft]                craftRound output (best/components). If
 *                                              omitted, the domain's default lead is used
 *                                              (or pass autoCraft:true to run craft).
 * @param {string|object} [opts.domain]        domain pack id or object
 * @param {number} [opts.round=0]
 * @param {number} [opts.seed=round]
 * @param {Array}  [opts.data]                 extra multi-modal records
 * @param {object} [opts.state]                program state returned by a previous
 *                                              simulateRound / ingestWetLabResults
 * @param {number} [opts.generatedCount=20]
 * @param {number} [opts.topDock=14]
 * @param {number} [opts.topMD=6]
 * @param {number} [opts.topTrial=3]
 * @param {number} [opts.populationN=120]
 * @param {object} [opts.backends]
 * @param {boolean} [opts.autoCraft=false]
 */
export async function simulateRound(opts = {}) {
  const round = opts.round ?? 0;
  const seed = opts.seed ?? round;
  const domain = getDomainPack(opts.domain ?? opts.problem?.domainPack ?? "human-malaria");
  const problem = opts.problem ?? (domain.id === "human-malaria" ? MALARIA : { id: domain.problemId, label: domain.label, thoughts: [], history: [], treatmentTimeline: [] });
  const backends = opts.backends ?? defaultBackends();
  const logs = [];
  const log = (stage, data) => logs.push({ stage, data });

  // ---- optional auto-craft (normally the caller passes craftRound output) --
  let craftOutput = opts.craft ?? null;
  if (!craftOutput && opts.autoCraft) {
    const { craftRound } = await import("../craft-engine.js");
    craftOutput = await craftRound(problem, {
      sampleSize: opts.craftSampleSize ?? 32, deepenTop: opts.craftDeepenTop ?? 4,
      populationN: opts.craftPopulationN ?? 80, round, seed,
    });
  }

  // ---- state / carry-over ---------------------------------------------------
  const stateBefore = normalizeState(opts.state, domain.id);
  if (stateBefore.domainId !== domain.id) {
    // A state from another domain can be re-used only for its calibration/policy shape.
    stateBefore.domainId = domain.id;
  }
  const state = JSON.parse(JSON.stringify(stateBefore));
  const calibration = state.calibration;
  const calibrationBefore = { ...calibration };

  // =========================================================================
  // 0. TARGET CONTRACT (from Survey + Craft)
  // =========================================================================
  const contract = buildTargetContract({ problem, craft: craftOutput, domain, round });
  log("TARGET-CONTRACT", {
    domain: domain.id, target: contract.target.id, leadSource: contract.lead.source,
    lead: contract.lead.id, endpoint: contract.endpoint.label, efficacyTarget: contract.efficacyTarget,
  });

  // =========================================================================
  // 1. MULTI-MODAL DATA INGESTION
  // =========================================================================
  const ingested = ingestMultiModal({
    problem, domain, data: opts.data ?? [], wetLabHistory: state.wetLabHistory,
  });
  log("INGEST-DATA", {
    records: ingested.counts.total, modalityCount: ingested.modalityCount,
    quality: ingested.quality, gaps: ingested.gaps.length,
  });

  // =========================================================================
  // 2. POLICY + GENERATIVE DESIGN + LIBRARY SELECTION + REACTION CHECKS
  // =========================================================================
  const policyStrategy = opts.strategy && DESIGN_STRATEGIES.includes(opts.strategy)
    ? opts.strategy
    : selectStrategy(state.policy, DESIGN_STRATEGIES);
  const generatedCount = opts.generatedCount ?? 20;
  const libraryAll = selectLibrary(domain).slice(0, opts.librarySize ?? 99);
  // Reference molecules acting on a different target are not screened as
  // primary leads against the contract target; they are kept as combination
  // partners (repurposing partners are evaluated against their own target).
  const library = libraryAll.filter((m) => !m.target || m.target === contract.target.id);
  const partnerOnlyLibrary = libraryAll.filter((m) => m.target && m.target !== contract.target.id);
  const generated = generateMolecules({
    domain, lead: contract.lead, count: generatedCount, round, seed, strategy: policyStrategy,
  });
  const pool = [
    ...library.map((m) => ({ id: m.id, molecule: m, strategy: m.strategy ?? null })),
    ...generated.map((m) => ({ id: m.id, molecule: m, strategy: m.strategy ?? null })),
  ];
  log("GENERATE", {
    strategy: policyStrategy,
    library: library.length, partnerLibrary: partnerOnlyLibrary.length,
    generated: generated.length, pool: pool.length,
    policy: { algorithm: state.policy.algorithm, totalPulls: state.policy.totalPulls },
  });

  const screened = pool.map((c) => ({ ...c, reaction: reactionChecks(c.molecule, domain) }));
  const passed = screened.filter((c) => c.reaction.pass);
  const failedChecks = screened.filter((c) => !c.reaction.pass);
  log("REACTION-CHECKS", {
    screened: screened.length, passed: passed.length, failed: failedChecks.length,
    failedIds: failedChecks.map((c) => c.id),
  });

  const preScore = (c) => {
    const d = c.molecule.descriptors;
    const lipoFit = 1 - Math.min(1, Math.abs(d.logP - 2.4) / 3.5);
    const flagPenalty = c.reaction.warnings * 0.05;
    return 0.32 * c.reaction.saScore + 0.24 * c.reaction.stabilityScore + 0.18 * lipoFit
      + 0.12 * (1 - Math.min(1, c.reaction.costIndex)) + 0.14 - flagPenalty;
  };
  const topDockN = Math.min(opts.topDock ?? 14, passed.length);
  const dockPool = [...passed].sort((a, b) => preScore(b) - preScore(a) || (b.id < a.id ? -1 : 1)).slice(0, topDockN);

  // =========================================================================
  // 3. MOLECULAR DOCKING (ensemble + resistance panel)
  // =========================================================================
  const targetFor = (mol) => {
    const own = mol?.target && domain.targets?.[mol.target] ? mol.target : contract.target.id;
    return own === contract.target.id ? contract.target : targetProfileFor(domain, own);
  };
  for (const c of dockPool) {
    c.dockTarget = targetFor(c.molecule);
    c.targetHint = c.dockTarget.id;
    c.docking = dockMolecule(c.molecule, c.dockTarget, {
      poses: opts.poses ?? 7, seed: (hashString(c.id) ^ seed) >>> 0,
    });
  }
  const dockedSorted = [...dockPool].sort((a, b) => b.docking.wildTypeBindingScore - a.docking.wildTypeBindingScore);
  log("DOCK", {
    docked: dockPool.length, target: contract.target.id,
    bestBinding: dockPool.length ? roundTo(dockedSorted[0].docking.wildTypeBindingScore, 3) : null,
    meanBinding: dockPool.length
      ? roundTo(dockPool.reduce((s, c) => s + c.docking.wildTypeBindingScore, 0) / dockPool.length, 3) : null,
    mutantsChecked: contract.target.mutations.length,
  });

  // =========================================================================
  // 4. MOLECULAR DYNAMICS (top hits only)
  // =========================================================================
  const mdN = Math.min(opts.topMD ?? 6, dockedSorted.length);
  const mdPool = dockedSorted.slice(0, mdN);
  for (const c of mdPool) {
    c.md = runMolecularDynamics(c.molecule, c.docking, {
      steps: opts.mdSteps ?? 40, dtPs: opts.dtPs ?? 0.1,
      seed: (hashString(c.id) ^ (seed * 3)) >>> 0,
    });
  }
  log("MD", {
    simulated: mdPool.length,
    stable: mdPool.filter((c) => c.md.stable).length,
    meanDeltaG: mdPool.length ? roundTo(mdPool.reduce((s, c) => s + c.md.deltaGkcalMol, 0) / mdPool.length, 2) : null,
    steps: opts.mdSteps ?? 40,
  });

  // =========================================================================
  // 5. ADMET PREDICTION (survivors of docking + MD)
  // =========================================================================
  for (const c of mdPool) {
    c.admet = predictADMET(c.molecule, domain, {
      seed: (hashString(c.id) ^ (seed * 5)) >>> 0, calibration,
    });
  }
  log("ADMET", {
    predicted: mdPool.length,
    meanBioavailability: mdPool.length
      ? roundTo(mdPool.reduce((s, c) => s + c.admet.absorption.oralBioavailability, 0) / mdPool.length, 3) : null,
    meanToxicityRisk: mdPool.length
      ? roundTo(mdPool.reduce((s, c) => s + c.admet.toxicity.overallRisk, 0) / mdPool.length, 3) : null,
    outsideDomain: mdPool.filter((c) => !c.admet.applicability.inDomain).length,
  });

  // =========================================================================
  // 6. PK/PD — dosing simulation + parasite clearance / combination modelling
  // =========================================================================
  for (const c of mdPool) {
    c.pkpd = simulatePKPD(c.molecule, c.admet, c.docking, contract, domain, {
      seed: (hashString(c.id) ^ (seed * 7)) >>> 0, calibration,
    });
  }
  const preTrialScore = (c) => (
    0.52 * c.pkpd.pd.sterileCureProbability
    + 0.2 * c.docking.wildTypeBindingScore
    + 0.14 * (1 - c.admet.toxicity.overallRisk)
    + 0.09 * (c.md.stable ? 1 : 0.2)
    + 0.05 * (1 - c.docking.resistanceRisk)
  );
  const trialPool = [...mdPool].sort((a, b) => preTrialScore(b) - preTrialScore(a))
    .slice(0, Math.min(opts.topTrial ?? 3, mdPool.length));

  // Combination partner evaluation (one reference partner per trial candidate).
  const partnerCache = new Map();
  const getPartnerEval = (partnerMol) => {
    if (partnerCache.has(partnerMol.id)) return partnerCache.get(partnerMol.id);
    const partnerTarget = targetFor(partnerMol);
    const docking = dockMolecule(partnerMol, partnerTarget, { poses: 5, seed: (hashString(partnerMol.id) ^ seed) >>> 0 });
    const admet = predictADMET(partnerMol, domain, { seed: (hashString(partnerMol.id) ^ (seed * 11)) >>> 0, calibration });
    const pkpd = simulatePKPD(partnerMol, admet, docking, contract, domain, { seed: (hashString(partnerMol.id) ^ (seed * 13)) >>> 0, calibration });
    const ev = { id: partnerMol.id, molecule: partnerMol, targetHint: partnerTarget.id, docking, admet, pkpd };
    partnerCache.set(partnerMol.id, ev);
    return ev;
  };
  const partnerIds = domain.referencePartnerIds ?? [];
  for (const c of trialPool) {
    const candidates = libraryAll
      .filter((m) => m.id !== c.molecule.id && m.scaffold !== c.molecule.scaffold)
      .sort((a, b) => (partnerIds.indexOf(a.id) === -1 ? 99 : partnerIds.indexOf(a.id)) - (partnerIds.indexOf(b.id) === -1 ? 99 : partnerIds.indexOf(b.id)));
    if (candidates.length) {
      c.combination = modelCombination(c, getPartnerEval(candidates[0]), { contract, domain });
    } else {
      c.combination = null;
    }
  }
  log("PKPD", {
    simulated: mdPool.length,
    meanCureProbability: mdPool.length
      ? roundTo(mdPool.reduce((s, c) => s + c.pkpd.pd.sterileCureProbability, 0) / mdPool.length, 3) : null,
    targetAttained: mdPool.filter((c) => c.pkpd.targetAttainment.pkpdTargetMet).length,
    combinations: trialPool.filter((c) => c.combination).length,
  });

  // =========================================================================
  // 7. PHASE 5 — VIRTUAL CLINICAL TRIALS (7 world-copies)
  // =========================================================================
  const populationN = opts.populationN ?? 160;
  for (const c of trialPool) {
    c.trial = runVirtualTrial(c, contract, domain, { populationN, seed: (hashString(c.id) ^ (seed * 17)) >>> 0 });
  }
  log("VIRTUAL-TRIAL", {
    trials: trialPool.length, worldCopies: 7, charactersPerCopy: populationN,
    totalCharacters: trialPool.length * 7 * populationN,
    pass: trialPool.filter((c) => c.trial.verdict === "pass").length,
    bestMeanCure: trialPool.length ? Math.max(...trialPool.map((c) => c.trial.meanCureRate)) : null,
  });

  // =========================================================================
  // 8. MULTI-PARAMETER OPTIMISATION + PARETO FRONTIER
  // =========================================================================
  for (const c of mdPool) c.mpo = multiParameterScore(c);
  // Recompute MPO for trial candidates now that trial exists (important for selection).
  for (const c of trialPool) c.mpo = multiParameterScore(c);
  const trialCandidates = trialPool.map((c) => ({ ...c, mpo: c.mpo }));
  const pareto = paretoFrontier(trialPool, ["efficacy", "safety", "resistanceMargin", "synthesizability"]);
  for (const c of trialPool) c.inPareto = pareto.includes(c.id);

  const fullPass = (c) => c.reaction.pass && c.md?.stable && c.trial?.verdict === "pass"
    && c.admet?.toxicity?.overallRisk <= (contract.constraints?.maxToxicityRisk ?? 0.4)
    && c.admet?.applicability?.inDomain !== false;

  const rankedTrials = [...trialPool].sort((a, b) => {
    const sa = a.mpo.mpoScore + (fullPass(a) ? 0.12 : a.trial.verdict === "borderline" ? 0.03 : 0);
    const sb = b.mpo.mpoScore + (fullPass(b) ? 0.12 : b.trial.verdict === "borderline" ? 0.03 : 0);
    return sb - sa;
  });
  const bestC = rankedTrials[0] ?? null;
  log("MPO", {
    scored: mdPool.length, pareto,
    best: bestC?.id ?? null, bestMpo: bestC ? bestC.mpo.mpoScore : null,
    bestTrialVerdict: bestC?.trial?.verdict ?? null,
  });

  // =========================================================================
  // 9. ACTIVE LEARNING, WET-LAB PROPOSALS, PROSPECTIVE LEDGER
  // =========================================================================
  const activeLearning = proposeWetLabExperiments(trialPool, domain, {
    round, maxExperiments: opts.maxExperiments ?? 3, policy: state.policy,
  });
  for (const c of trialPool) {
    const entry = makePredictionEntry(c, c.trial, contract, round);
    if (!state.ledger.some((e) => e.id === entry.id)) state.ledger.push(entry);
  }
  const reward = bestC
    ? clamp01(0.55 * bestC.mpo.mpoScore + 0.45 * (bestC.trial.verdict === "pass" ? 1 : bestC.trial.meanCureRate))
    : 0;
  state.policy = updatePolicy(state.policy, policyStrategy, reward);
  log("ACTIVE-LEARNING", {
    strategy: policyStrategy, reward: roundTo(reward, 3),
    proposedExperiments: activeLearning.experiments.length,
    nextBestExperiment: activeLearning.nextBestExperiment?.id ?? null,
  });
  log("WET-LAB", {
    proposals: activeLearning.experiments.length,
    humanInTheLoop: true,
    prospectiveLedgerTotal: state.ledger.length,
  });

  // =========================================================================
  // 10. STRIP LARGE INTERNAL CURVES + BUILD OUTPUT
  // =========================================================================
  const publicPkpd = (pkpd) => {
    if (!pkpd) return null;
    const { hourlyFree, ...rest } = pkpd;
    void hourlyFree;
    return rest;
  };
  const publicCandidate = (c) => ({
    id: c.id,
    name: c.molecule.name,
    source: c.molecule.source,
    strategy: c.molecule.strategy ?? null,
    scaffold: c.molecule.scaffold ?? null,
    parentId: c.molecule.parentId ?? null,
    targetHint: c.targetHint ?? contract.target.id,
    molecule: c.molecule,
    reaction: c.reaction,
    docking: c.docking ?? null,
    md: c.md ?? null,
    admet: c.admet ?? null,
    pkpd: publicPkpd(c.pkpd),
    combination: c.combination ?? null,
    trial: c.trial ?? null,
    mpo: c.mpo ?? null,
    inPareto: !!c.inPareto,
    recommendation: c.trial
      ? (fullPass(c) ? "advance-to-wet-lab-validation"
        : c.trial.verdict === "borderline" ? "optimise-then-test"
          : "iterate-or-shelve")
      : "below-trial-cutoff",
    simulationIsNotBiology: true,
  });
  const candidatesOut = mdPool.map((c) => publicCandidate(c));
  const dockedButNotMd = dockPool.filter((c) => !mdPool.includes(c)).map((c) => ({
    id: c.id, name: c.molecule.name, source: c.molecule.source,
    strategy: c.molecule.strategy ?? null, scaffold: c.molecule.scaffold ?? null,
    bindingScore: c.docking.wildTypeBindingScore, resistanceRisk: c.docking.resistanceRisk,
    status: "docked-below-MD-cutoff",
  }));
  const failedOut = failedChecks.map((c) => ({
    id: c.id, name: c.molecule.name,
    alerts: c.reaction.alerts.map((a) => ({ group: a.group, severity: a.severity })),
    status: "failed-reaction-check",
  }));

  const best = bestC ? {
    id: bestC.id,
    name: bestC.molecule.name,
    source: bestC.molecule.source,
    strategy: bestC.molecule.strategy ?? null,
    scaffold: bestC.molecule.scaffold ?? null,
    smiles: bestC.molecule.smiles ?? null,
    target: bestC.targetHint ?? contract.target.id,
    programTarget: contract.target.id,
    mpo: bestC.mpo,
    trial: bestC.trial,
    combination: bestC.combination,
    checks: {
      reactionPass: bestC.reaction.pass,
      mdStable: !!bestC.md.stable,
      withinToxicityLimit: bestC.admet.toxicity.overallRisk <= (contract.constraints.maxToxicityRisk ?? 0.4),
      inApplicabilityDomain: bestC.admet.applicability.inDomain,
      trialVerdict: bestC.trial.verdict,
      virtualEndpointMet: bestC.trial.checks.endpointMet,
      safetyPass: bestC.trial.checks.safetyPass,
      consistentAcrossCopies: bestC.trial.consistentAcrossCopies,
    },
    fullPass: fullPass(bestC),
    recommendation: fullPass(bestC)
      ? "advance to wet-lab validation (synthesis + primary assay + safety counter-screen)"
      : bestC.trial.verdict === "borderline"
        ? "optimise the weakest parameter through active learning before committing wet-lab resources"
        : "do not advance; use the negative result to re-rank designs",
    caveat: contract.hardLimit.statement,
    requiresWetLabValidation: true,
  } : null;

  // Update program state summary.
  state.rounds = Math.max(state.rounds, round + 1);
  const roundSummary = {
    round, domainId: domain.id, targetId: contract.target.id,
    strategy: policyStrategy, funnel: {
      pool: pool.length, reactionPassed: passed.length, docked: dockPool.length,
      mdSimulated: mdPool.length, pkpd: mdPool.length, virtualTrials: trialPool.length,
    },
    bestId: bestC?.id ?? null,
    bestMpo: bestC?.mpo?.mpoScore ?? null,
    bestMeanCure: bestC?.trial?.meanCureRate ?? null,
    bestTrialVerdict: bestC?.trial?.verdict ?? null,
    calibration: { ...state.calibration },
  };
  state.roundSummaries = [...state.roundSummaries.slice(-48), roundSummary];

  const ledgerSummary = calibrationSummary(state);
  const svg = renderSimulationSvg({
    domain: { label: domain.label }, round,
    targetContract: contract,
    funnel: roundSummary.funnel,
    candidates: candidatesOut,
    best,
    activeLearning,
    hardLimit: contract.hardLimit,
    validation: {
      ledger: state.ledger,
      ledgerSummary: ledgerSummary.ledger,
    },
  });

  const final = {
    phase: "SIMULATION",
    round,
    stillActive: true,
    domain: { id: domain.id, label: domain.label, shortLabel: domain.shortLabel, kind: domain.kind },
    problem: contract.problem,
    targetContract: contract,
    calibration: { before: calibrationBefore, after: { ...state.calibration } },
    policy: { selectedStrategy: policyStrategy, label: STRATEGY_LABELS[policyStrategy] ?? policyStrategy, summary: summarizePolicy(state.policy) },
    data: summarizeIngest(ingested),
    funnel: {
      library: library.length, partnerLibraryOnly: partnerOnlyLibrary.length,
      generated: generated.length, pool: pool.length,
      reactionPassed: passed.length, reactionFailed: failedChecks.length,
      docked: dockPool.length, mdSimulated: mdPool.length,
      admet: mdPool.length, pkpd: mdPool.length,
      virtualTrials: trialPool.length,
      combinations: trialPool.filter((c) => c.combination).length,
      proposedWetLab: activeLearning.experiments.length,
      materialised: mdPool.length,
    },
    candidates: candidatesOut,
    pareto,
    dockedBelowMdCount: dockedButNotMd.length,
    screenedOut: { failedReactionChecks: failedOut, belowMdCutoff: dockedButNotMd },
    trials: trialCandidates.map((c) => ({
      candidateId: c.id, name: c.molecule.name, strategy: c.molecule.strategy ?? null,
      target: c.targetHint ?? contract.target.id, source: c.molecule.source,
      meanCureRate: c.trial.meanCureRate, verdict: c.trial.verdict,
      consistentAcrossCopies: c.trial.consistentAcrossCopies,
      seriousAERate: c.trial.seriousAERate,
      power: c.trial.power, mpoScore: c.mpo.mpoScore,
      combination: c.combination, inPareto: c.inPareto,
    })),
    best,
    activeLearning,
    wetLab: {
      proposals: activeLearning.experiments,
      note: "Wet-lab synthesis routes, assay panels and protocols are proposals requiring human approval. Results are returned through ingestWetLabResults(state, results) to calibrate the next round.",
      humanInTheLoop: activeLearning.humanInTheLoop,
    },
    validation: {
      prospective: true,
      ledger: state.ledger,
      ledgerSummary: ledgerSummary.ledger,
      calibrationSummary: ledgerSummary.calibration,
      wetLabResultsIngested: state.wetLabHistory.length,
      statement: "Predictions are registered before testing. Simulation ranks and calibrates; it does not replace wet-lab, field or cell validation.",
    },
    hardLimit: contract.hardLimit,
    energyPlanHint: "Use planInfrastructure({ thoughts, characters }) to budget docking/MD/virtual-trial compute within ordinary power and thermal limits.",
    evidence: {
      summary: {
        domain: domain.id, round, target: contract.target.id,
        pool: pool.length, virtualTrials: trialPool.length,
        bestId: bestC?.id ?? null, bestMeanCure: bestC?.trial?.meanCureRate ?? null,
        bestVerdict: bestC?.trial?.verdict ?? null,
        calibration: state.calibration, policyTotalPulls: state.policy.totalPulls,
        worldCopies: 7, populationPerCopy: populationN,
        prospective: true,
      },
      svg,
    },
    state,
    logs,
    nextActions: [
      activeLearning.nextBestExperiment
        ? { action: "approve-wet-lab", target: activeLearning.nextBestExperiment.id, reason: "highest expected information gain × feasibility experiment, awaiting human approval" }
        : { action: "generate-next-batch", target: policyStrategy, reason: "no eligible candidate for wet lab yet; expand sampling" },
      { action: "ingest-wet-lab-results", target: null, reason: "wet-lab feedback recalibrates exposure/efficacy/toxicity and updates the UCB strategy policy" },
      { action: "re-run-simulation", target: domain.id, reason: "next round uses calibrated predictions and the updated design-strategy policy" },
      { action: "re-survey", target: null, reason: "always active: ingest new human/AI thoughts, data and field results" },
    ],
  };

  await backends.storage.save(`simulation:${domain.id}:r${round}`, final);
  await backends.storage.save(`simulation:${domain.id}:state`, state);

  return final;
}

/** Convenience: run one simulation round for a domain id. */
export function simulateDomain(domainId, opts = {}) {
  return simulateRound({ ...opts, domain: domainId });
}

export { ingestWetLabResults, calibrationSummary };

export default { simulateRound, simulateDomain, renderSimulationSvg, ingestWetLabResults };
