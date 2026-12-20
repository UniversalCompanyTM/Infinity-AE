// Universal Excellence Stack orchestrator (the 6-layer domain-agnostic core)
// ----------------------------------------------------------------------------
//   L1 Feasibility triage & formalization      formalize.js
//   L2 Physics-anchored world modeling         world-model.js
//   L3 Cross-domain isomorphism engine         isomorphism.js
//   L4 Constraint-satisfying synthesis         synthesis.js
//   L5 Adversarial red-teaming & calibration   redteam.js
//   L6 Active-learning physical loop           oracle.js
//
// Field adapters (medicine, engineering, agriculture, energy-materials,
// software-formal-math) plug into the same core contract. Cross-field
// leverage rules (slowest clock first, strict three-tier portfolio) live in
// portfolio.js; dual-use gates live in dual-use.js.

import { getFieldAdapter } from "./adapters/index.js";
import {
  createProblemSpec, formalizeProblem, UNIVERSAL_HARD_LIMIT,
} from "./formalize.js";
import { buildWorldModel } from "./world-model.js";
import { isomorphismReport } from "./isomorphism.js";
import { synthesizeCandidates } from "./synthesis.js";
import {
  redTeamPortfolio, calibrateUncertainty, claimSummary,
} from "./redteam.js";
import {
  createNegativeLedger, designOracleExperiments, selectOracleExperiments,
  createOracleProgram, ingestOracleOutcome, oracleProgramSummary,
} from "./oracle.js";
import {
  dualUseRiskFilter, gatePhysicalSteps, DUAL_USE_HARD_LIMIT, DUAL_USE_POLICY,
} from "./dual-use.js";

function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

function escapeXml(s) {
  return String(s ?? "").replace(/[<>&"']/g, (c) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&apos;",
  }[c]));
}

function buildClaims({ spec, round: cycleRound, synthesis, redTeam, isomorphisms }) {
  const claims = [];
  const survivor = redTeam.recommended;
  const top = survivor ?? synthesis.recommended;
  if (top) {
    claims.push({
      key: "in-silico-score",
      text: "Candidate " + top.id + " is predicted in-silico (round " + cycleRound + ") to score " + top.score + " and meet the recorded objective floors.",
      source: "in-silico", inSilicoOnly: true, controlled: false, replicated: false, independentLines: 1,
      scope: "deterministic in-silico surrogate only",
    });
  }
  if (redTeam.tested > 0) {
    const worstId = top ? (redTeam.reports.find((r) => r.candidateId === top.id)?.worstScenario?.id ?? "n/a") : "n/a";
    claims.push({
      key: "red-team-risk",
      text: "Red-team stress prediction for " + (top?.id ?? "the candidate set") + " (worst scenario: " + worstId + ") is a model estimate, not physical validation.",
      source: "in-silico", inSilicoOnly: true, controlled: false, replicated: false, independentLines: 1,
      scope: "adversarial stress model only",
    });
  } else {
    claims.push({
      key: "red-team-risk",
      text: "No candidate survived prechecks, so no red-team robustness claim is made.",
      source: "in-silico", inSilicoOnly: true, controlled: false, replicated: false, independentLines: 1,
      scope: "no candidate",
    });
  }
  if (isomorphisms.top) {
    claims.push({
      key: "isomorphism-transfer",
      text: "The cross-domain match '" + isomorphisms.top.id + "' suggests transferable levers; it is an analogy and not evidence of effect in " + spec.domain + ".",
      source: "analogy", controlled: false, replicated: false, independentLines: 1,
      scope: "cross-domain analogy only",
    });
  }
  return claims.map((c) => ({
    key: c.key,
    ...calibrateUncertainty(c),
  }));
}

function compactCandidate(c) {
  if (!c) return null;
  return {
    id: c.id, layers: c.layers, metrics: c.metrics, score: c.score,
    objectiveScore: c.objectiveScore, penaltyScore: c.penaltyScore,
    margins: c.margins, weakestMetric: c.weakestMetric,
    gates: c.gates, cost: c.cost, mitigations: c.mitigations,
    dualUse: c.dualUse, eligible: c.eligible,
  };
}

export function runUniversalCycle(input = {}) {
  if (!input || typeof input !== "object") throw new Error("runUniversalCycle requires an options object");
  const roundNumber = Number.isInteger(input.round) ? input.round : 0;
  const opts = input.options ?? {};
  const baseSpec = input.problemSpec
    ? input.problemSpec
    : createProblemSpec(input.domain ?? "medicine", input.problem ?? {});
  const formal = formalizeProblem(baseSpec, { reframe: opts.reframe !== false });
  const workingSpec = formal.spec;
  const adapter = getFieldAdapter(workingSpec.domain);

  const adapterSummary = {
    id: adapter.id, label: adapter.label, domains: [...adapter.domains],
    bottleneck: adapter.bottleneck, hiddenState: adapter.hiddenState,
    fastOracle: adapter.fastOracle, hardRealityConstraint: adapter.hardRealityConstraint,
    impossibleTarget: adapter.impossibleTarget, feasibilityClass: adapter.feasibilityClass,
    clock: { ...adapter.clock },
  };

  if (!formal.ok) {
    return {
      phase: "UNIVERSAL", round: roundNumber, domain: adapter.id, adapter: adapterSummary,
      spec: workingSpec, triage: formal.triage, stopped: true, stoppedAt: "feasibility-triage",
      hardLimit: UNIVERSAL_HARD_LIMIT,
      statement: formal.statement + " The cycle stops here; no synthesis is attempted on a truly impossible original target.",
      nextActions: [{ action: "reframe-target", target: adapter.id, reason: "Supply a physically legal bound before synthesis." }],
      checks: { ok: true, triageStopped: true, hardLawRespected: true },
    };
  }

  // L2 physics-anchored causal model
  const world = buildWorldModel(workingSpec);

  // L3 cross-domain isomorphism engine
  const isomorphisms = isomorphismReport(workingSpec);

  // L4 constraint-satisfying synthesis
  const synthesis = synthesizeCandidates(workingSpec, opts.synthesis ?? {});

  // L5 adversarial red-team
  const redTeam = redTeamPortfolio(workingSpec, synthesis, { topN: opts.redTeamTopN ?? 5 });
  const recommended = redTeam.recommended;
  const top = recommended ?? synthesis.recommended;

  // L5 uncertainty calibration on every claim
  const baseClaims = buildClaims({
    spec: workingSpec, round: roundNumber, synthesis, redTeam, isomorphisms,
  });
  const extraClaims = Array.isArray(input.claims) ? input.claims.map((c) => calibrateUncertainty(c)) : [];
  const claims = [...baseClaims, ...extraClaims];
  const calibration = {
    ...claimSummary(claims),
    claims: claims.map((c) => ({
      key: c.key ?? null, class: c.class, label: c.label, source: c.source,
      confidence: c.confidence, uncertainty: c.uncertainty, allowedLanguage: c.allowedLanguage,
      scope: c.scope, missing: c.missing, statement: c.statement,
    })),
  };

  // L6 active-learning physical loop
  const candidatesForOracle = redTeam.survivors.length
    ? redTeam.survivors.slice(0, 6)
    : synthesis.ranked.slice(0, 3);
  const robustnessById = Object.fromEntries(redTeam.reports.map((r) => [r.candidateId, r.robustnessScore]));
  const designed = designOracleExperiments(workingSpec, candidatesForOracle, {
    baseUncertainty: opts.baseUncertainty,
    robustnessById,
  });
  const budget = workingSpec.physical_oracle.batch_budget;
  const selection = selectOracleExperiments(designed.experiments, {
    adapter, batchBudget: budget,
    costBudget: opts.costBudget,
  });

  const ledger = input.ledger ?? input.oracleProgram?.ledger ?? createNegativeLedger();
  if (typeof ledger.append !== "function" || typeof ledger.verify !== "function") {
    throw new Error("input.ledger must be a negative-data ledger");
  }
  let program = input.oracleProgram
    ? { ...input.oracleProgram, ledger }
    : createOracleProgram({ domain: workingSpec.domain, problemId: workingSpec.id, round: roundNumber, ledger });
  const mergedExperiments = [...(program.experiments ?? [])];
  for (const exp of selection.selected) {
    if (!mergedExperiments.some((e) => e.id === exp.id)) mergedExperiments.push(exp);
  }
  program = {
    ...program, domain: workingSpec.domain, problemId: workingSpec.id,
    round: roundNumber, batchBudget: budget, experiments: mergedExperiments,
  };

  const ingestions = [];
  for (const outcome of input.oracleOutcomes ?? []) {
    const res = ingestOracleOutcome(program, outcome);
    program = res.program;
    ingestions.push({
      record: res.record, negativeAppended: res.negativeAppended,
      ledgerSeq: res.ledgerEntry?.seq ?? null, statement: res.statement,
    });
  }
  const ledgerSummary = program.ledger.summary();
  const ledgerCheck = program.ledger.verify();

  // Dual-use gate is mandatory before any physical step could be emitted.
  const blockedByDualUse = synthesis.candidates
    .filter((c) => c.dualUse.status !== "cleared")
    .map((c) => ({ id: c.id, status: c.dualUse.status, risk: c.dualUse.risk, summary: c.dualUse.summary }));
  const physicalGate = recommended
    ? gatePhysicalSteps({ physicalSteps: [], flags: recommended.dualUse.flags, dualUseRisk: recommended.dualUse.risk }, recommended.dualUse)
    : { emitted: false, steps: [], withheldStepCount: 0, statement: "No recommended candidate; no physical steps." };

  const nextActions = [];
  if (!recommended) {
    nextActions.push({ action: "revise-intervention-space", target: workingSpec.id, reason: "No eligible candidate survived all prechecks and stop-loss red-team criteria." });
  }
  if (selection.selected.length > 0) {
    const e = selection.selected[0];
    nextActions.push({
      action: "run-physical-oracle", target: e.id,
      reason: "Highest expected information gain (" + e.expectedInformationGain + " bits) at " + e.oracleDescription + "; boundary case: " + (e.boundaryCase ? "yes" : "no") + ".",
    });
  } else {
    nextActions.push({ action: "expand-experiment-candidates", target: workingSpec.id, reason: "No oracle experiment is currently eligible (or all are blocked by dual-use or budget)." });
  }
  nextActions.push({
    action: "ingest-oracle-outcome", target: "active-learning ledger",
    reason: "Feed real outcomes back into calibration; failed/refuted runs are archived append-only as negative data.",
  });
  if (isomorphisms.top) {
    nextActions.push({
      action: "verify-transferred-lever", target: isomorphisms.top.id,
      reason: "Cross-domain analogy is only a hypothesis; test it against this field's invariants and physical oracle.",
    });
  }

  const checks = {
    triageAccepted: formal.triage.acceptedForWork === true,
    physicsAnchored: world.physicsAnchored === true && world.laws.length > 0,
    causalModelValid: world.nodes.length > 0 && world.edges.length > 0 && world.outcomesWithoutInterventionPath !== undefined,
    candidatesSynthesized: synthesis.generated > 0,
    prechecksEnforced: synthesis.candidates.every((c) => (c.eligible ? c.prechecksPassed && c.meetsFloors && c.dualUse.cleared : true)),
    noDualUseAutoRecommended: !recommended || recommended.dualUse.cleared === true,
    claimsCalibrated: claims.every((c) => ["proven", "strongly-supported", "speculative", "contradicted"].includes(c.class)),
    inSilicoNeverProven: claims.filter((c) => c.source === "in-silico").every((c) => c.class === "speculative"),
    oracleWithinBudget: selection.selected.length <= budget,
    ledgerVerified: ledgerCheck.ok === true,
    noPhysicalStepBeforeGate: physicalGate.emitted === false || recommended?.dualUse.status === "cleared",
  };
  checks.ok = Object.values(checks).every(Boolean);

  const report = {
    phase: "UNIVERSAL",
    round: roundNumber,
    domain: adapter.id,
    adapter: adapterSummary,
    policy: adapter.policy,
    spec: workingSpec,
    triage: formal.triage,
    reframed: formal.triage.violations.length > 0 && !!formal.triage.reframedTarget,
    worldModel: world,
    isomorphisms,
    synthesis,
    recommended: compactCandidate(recommended),
    topCandidate: compactCandidate(top),
    redTeam: {
      tested: redTeam.tested, survivorsCount: redTeam.survivors.length,
      survivorIds: redTeam.survivors.map((c) => c.id),
      killedIds: redTeam.killed.map((r) => r.candidateId),
      recommendedId: recommended?.id ?? null,
      reports: redTeam.reports,
      statement: redTeam.statement,
    },
    claims: calibration.claims,
    calibration,
    activeLearning: {
      oracle: designed.oracle,
      designed: designed.experiments,
      selection,
      ingestions,
      program: oracleProgramSummary(program),
    },
    negativeData: {
      ...ledgerSummary,
      recent: program.ledger.query({}).slice(-3),
      rule: "Failed and refuted physical runs are kept forever and remain queryable; no branch should repeat a dead end.",
    },
    dualUseGate: {
      policy: DUAL_USE_POLICY.statement,
      hardLimit: DUAL_USE_HARD_LIMIT,
      blockedCount: blockedByDualUse.length,
      blockedExamples: blockedByDualUse.slice(0, 5),
      recommendedStatus: recommended?.dualUse.status ?? null,
      physicalStepsEmitted: physicalGate.emitted,
      statement: "Dual-use filter blocked " + blockedByDualUse.length + " synthesized candidate(s) from auto-recommendation. " + physicalGate.statement,
    },
    nextActions,
    checks,
    hardLimit: UNIVERSAL_HARD_LIMIT,
    statement: "Universal cycle [" + adapter.label + ", round " + roundNumber + "] L1 " + formal.triage.feasibilityClass
      + " -> L2 " + world.nodeCount + " causal nodes / " + world.feedbackLoops.length + " feedback loop(s)"
      + " -> L3 " + (isomorphisms.top ? isomorphisms.top.id : "no motif") + " (analogy only)"
      + " -> L4 " + synthesis.generated + " candidates / " + synthesis.ranked.length + " eligible"
      + " -> L5 " + redTeam.survivors.length + "/" + redTeam.tested + " red-team survivors; " + calibration.counts.speculative + " speculative claim(s)"
      + " -> L6 " + selection.selected.length + "/" + budget + " physical experiments selected; negative ledger n=" + ledgerSummary.length + ".",
  };

  if (input.includeSvg !== false) {
    report.evidence = { svg: renderUniversalSvg(report) };
  }
  return report;
}

// ---------------------------------------------------------------------------
// SVG evidence chart
// ---------------------------------------------------------------------------

function truncate(s, n) {
  const str = String(s ?? "");
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
}

export function renderUniversalSvg(report) {
  if (!report || typeof report !== "object") throw new Error("renderUniversalSvg requires a cycle report");
  const w = 1000;
  const h = 760;
  const lines = [];
  const add = (s) => lines.push(s);

  add(`<?xml version="1.0" encoding="UTF-8"?>`);
  add(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`);
  add(`<rect width="${w}" height="${h}" fill="#ffffff"/>`);
  add(`<text x="28" y="34" font-size="20" font-weight="700" fill="#0f172a">Infinity Æ - Universal Excellence Stack</text>`);
  add(`<text x="28" y="56" font-size="12" fill="#475569">${escapeXml(report.adapter?.label)} | round ${report.round} | ${escapeXml(report.statement)}</text>`);

  // Layer stage cards (2 rows x 3)
  const triage = report.triage ?? {};
  const wm = report.worldModel ?? {};
  const iso = report.isomorphisms?.top ?? null;
  const syn = report.synthesis ?? {};
  const rt = report.redTeam ?? {};
  const al = report.activeLearning ?? {};
  const cal = report.calibration ?? { counts: {} };
  const cards = [
    ["L1 Feasibility Triage", [String(triage.feasibilityClass ?? "n/a"), "verdict: " + String(triage.verdict ?? "n/a")]],
    ["L2 Physics-Anchored Model", [(wm.nodeCount ?? 0) + " causal nodes, " + (wm.edgeCount ?? 0) + " edges", (wm.feedbackLoops?.length ?? 0) + " feedback loop(s), " + (wm.laws?.length ?? 0) + " hard laws"]],
    ["L3 Isomorphism Engine", [iso ? truncate(iso.label, 34) : "no canonical motif", iso ? "score " + iso.score + " | analogy only" : "generic structure"]],
    ["L4 Constraint Synthesis", [(syn.generated ?? 0) + " generated, " + (syn.ranked?.length ?? 0) + " eligible", (syn.counts?.dualUseCleared ?? 0) + " dual-use cleared, " + (syn.counts?.precheckPassed ?? 0) + " precheck-passed"]],
    ["L5 Red Team & Calibration", [(rt.survivorsCount ?? 0) + "/" + (rt.tested ?? 0) + " red-team survivors", (cal.counts?.speculative ?? 0) + " speculative | " + (cal.counts?.["strongly-supported"] ?? 0) + " strong | " + (cal.counts?.proven ?? 0) + " proven"]],
    ["L6 Active-Learning Loop", [(al.selection?.selected?.length ?? 0) + "/" + (al.selection?.budget ?? 0) + " experiments selected", "negative ledger n=" + (report.negativeData?.length ?? 0) + (al.ingestions?.length ? " | " + al.ingestions.length + " outcome(s)" : "")]],
  ];
  cards.forEach(([title, rows], i) => {
    const x = 28 + (i % 3) * 328;
    const y = 78 + Math.floor(i / 3) * 92;
    add(`<rect x="${x}" y="${y}" width="312" height="78" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>`);
    add(`<text x="${x + 12}" y="${y + 21}" font-size="12" font-weight="700" fill="#0f172a">${escapeXml(title)}</text>`);
    add(`<text x="${x + 12}" y="${y + 42}" font-size="11" fill="#334155">${escapeXml(truncate(rows[0], 52))}</text>`);
    add(`<text x="${x + 12}" y="${y + 60}" font-size="10.5" fill="#64748b">${escapeXml(truncate(rows[1], 56))}</text>`);
  });

  // Candidate score bars
  add(`<text x="28" y="292" font-size="13" font-weight="600" fill="#0f172a">Top eligible candidates by constraint-satisfying score</text>`);
  const top = (syn.ranked ?? []).slice(0, 5);
  if (top.length === 0) {
    add(`<text x="28" y="320" font-size="11" fill="#b91c1c">No eligible candidate passed prechecks, floors and the dual-use filter.</text>`);
  } else {
    top.forEach((c, i) => {
      const y = 306 + i * 34;
      const bw = Math.round(Math.max(0, Math.min(1, c.score)) * 320);
      add(`<text x="28" y="${y + 13}" font-size="10.5" fill="#334155">${escapeXml(truncate(c.id, 46))}</text>`);
      add(`<rect x="28" y="${y + 18}" width="330" height="10" rx="3" fill="#e2e8f0"/>`);
      add(`<rect x="28" y="${y + 18}" width="${bw}" height="10" rx="3" fill="${c.id === report.recommended?.id ? "#16a34a" : "#0ea5e9"}"/>`);
      add(`<text x="${364 + (bw > 330 ? 4 : 0)}" y="${y + 27}" font-size="10" fill="#0f172a">${c.score}${c.id === report.recommended?.id ? " (recommended)" : ""}</text>`);
    });
  }

  // Information gain bars
  const rx = 520;
  add(`<text x="${rx}" y="292" font-size="13" font-weight="600" fill="#0f172a">Selected physical experiments by expected information gain</text>`);
  const exps = (al.selection?.selected ?? []).slice(0, 5);
  if (exps.length === 0) {
    add(`<text x="${rx}" y="320" font-size="11" fill="#64748b">No experiment selected by the active-learning loop.</text>`);
  } else {
    exps.forEach((e, i) => {
      const y = 306 + i * 34;
      const bw = Math.round(Math.max(0, Math.min(1, e.expectedInformationGain)) * 260);
      add(`<text x="${rx}" y="${y + 13}" font-size="10.5" fill="#334155">${escapeXml(truncate(e.metricId ?? e.id, 24))} | ${escapeXml(truncate(e.candidateId ?? "", 24))}</text>`);
      add(`<rect x="${rx}" y="${y + 18}" width="270" height="10" rx="3" fill="#e2e8f0"/>`);
      add(`<rect x="${rx}" y="${y + 18}" width="${bw}" height="10" rx="3" fill="#7c3aed"/>`);
      add(`<text x="${rx + 276}" y="${y + 27}" font-size="10" fill="#0f172a">${e.expectedInformationGain} bits${e.boundaryCase ? " | boundary" : ""}</text>`);
    });
  }

  // Epistemic class chips
  const cy = 510;
  add(`<line x1="28" y1="${cy - 16}" x2="972" y2="${cy - 16}" stroke="#cbd5e1"/>`);
  add(`<text x="28" y="${cy}" font-size="13" font-weight="600" fill="#0f172a">Claim calibration</text>`);
  const classColors = { proven: "#16a34a", "strongly-supported": "#0ea5e9", speculative: "#f59e0b", contradicted: "#dc2626" };
  ["proven", "strongly-supported", "speculative", "contradicted"].forEach((cls, i) => {
    const x = 28 + i * 150;
    const n = cal.counts?.[cls] ?? 0;
    add(`<rect x="${x}" y="${cy + 12}" width="138" height="30" rx="6" fill="${classColors[cls]}" fill-opacity="${n > 0 ? 0.18 : 0.06}" stroke="${classColors[cls]}"/>`);
    add(`<text x="${x + 10}" y="${cy + 32}" font-size="11" fill="#0f172a">${cls}: ${n}</text>`);
  });
  add(`<text x="640" y="${cy + 24}" font-size="10.5" fill="#475569">Top motif: ${escapeXml(iso ? truncate(iso.id, 30) : "none")} (analogy, not proof)</text>`);
  add(`<text x="640" y="${cy + 42}" font-size="10.5" fill="#475569">Hard limit: ${escapeXml(truncate(report.hardLimit, 62))}</text>`);

  // Footer
  add(`<text x="28" y="${cy + 76}" font-size="11" fill="#0f172a">Dual-use gate: ${escapeXml(truncate(report.dualUseGate?.statement ?? "n/a", 105))}</text>`);
  add(`<text x="28" y="${cy + 96}" font-size="11" fill="#0f172a">Recommended: ${escapeXml(report.recommended ? report.recommended.id + " | score " + report.recommended.score + " | cost share " + report.recommended.cost.share : "none (no survivor)")}</text>`);
  add(`<text x="28" y="${cy + 118}" font-size="11" fill="#475569">Next: ${escapeXml(truncate((report.nextActions ?? []).map((a) => a.action + " -> " + a.target).join(" ; "), 118))}</text>`);
  add(`<text x="28" y="${cy + 142}" font-size="10.5" fill="#64748b">${escapeXml(truncate(DUAL_USE_HARD_LIMIT, 150))}</text>`);
  add(`<text x="28" y="${cy + 162}" font-size="10.5" fill="#64748b">Checks: ${report.checks?.ok ? "all passed" : "FAILED"} | Negative data: append-only hash-chained ledger | ${escapeXml(truncate(DUAL_USE_POLICY.statement, 100))}</text>`);
  add(`<text x="28" y="${cy + 182}" font-size="10.5" fill="#64748b">In-silico, mechanistic and analogical evidence is speculative until confirmed by the field's physical oracle.</text>`);
  add(`</svg>`);
  return lines.join("\n");
}

export function universalCycleSummary(report) {
  return {
    domain: report.domain,
    round: report.round,
    triage: report.triage?.feasibilityClass,
    generated: report.synthesis?.generated,
    eligible: report.synthesis?.ranked?.length,
    redTeamSurvivors: report.redTeam?.survivorsCount,
    recommended: report.recommended?.id ?? null,
    claims: report.calibration?.counts,
    experimentsSelected: report.activeLearning?.selection?.selected?.length ?? 0,
    negativeData: report.negativeData?.length ?? 0,
    checks: report.checks?.ok === true,
    statement: report.statement,
  };
}

export default { runUniversalCycle, renderUniversalSvg, universalCycleSummary };
