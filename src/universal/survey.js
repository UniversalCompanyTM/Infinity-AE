// Stage 2 — Survey: causal world model + bottleneck map + negative archive
// ----------------------------------------------------------------------------
// Maps what is known, what is hidden and what has already failed before any
// crafting starts. Every edge carries an explicit prior confidence; every
// bottleneck names the mechanism blocking the objective. Edge priors are
// hypotheses, not measured probabilities. Prior dead ends from the append-only
// negative-data ledger are indexed first so the craft stage never re-proposes
// a known failed candidate.

import { getFieldAdapter } from "./adapters/index.js";
import { buildWorldModel } from "./world-model.js";
import { isomorphismReport } from "./isomorphism.js";
import { queryNegativeData } from "./oracle.js";
import { clamp, round } from "./util.js";

export const SURVEY_HARD_LIMIT = "Survey builds an explicit causal hypothesis graph with prior edge confidences and loads prior dead ends. Edge confidences are structured priors, not measured evidence and not proof of mechanism.";

const SHORT_DELAY = /\b(instant|seconds?|milliseconds?|ms|minutes?|hours?)\b/i;
const LONG_DELAY = /\b(months?|cycles?|years?|seasons?|postmortem)\b/i;
const MEDIUM_DELAY = /\b(days?|weeks?|inspection cycles|generations?)\b/i;

function nodeTokens(node) {
  return (String(node.id) + " " + String(node.label)).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
}

function delayAdjustment(delay) {
  const d = String(delay ?? "");
  if (SHORT_DELAY.test(d)) return 0.05;
  if (LONG_DELAY.test(d)) return -0.08;
  if (MEDIUM_DELAY.test(d)) return 0.01;
  return 0;
}

function scoreEdge(world, edge) {
  const from = world.nodes.find((n) => n.id === edge.from);
  const to = world.nodes.find((n) => n.id === edge.to);
  const reasons = [];
  let c = 0.78;
  reasons.push("prior 0.78");
  const dAdj = delayAdjustment(edge.delay);
  if (dAdj !== 0) {
    c += dAdj;
    reasons.push("delay " + edge.delay + " " + (dAdj > 0 ? "+" : "") + dAdj);
  }
  if (from?.kind === "hidden" || to?.kind === "hidden") {
    c -= 0.08;
    reasons.push("hidden-state endpoint -0.08");
  }
  if (edge.crossScale) {
    c -= 0.05;
    reasons.push("cross-scale -0.05");
  }
  if (from && ["mechanism", "observable"].includes(from.kind) && to && ["outcome", "failure", "observable"].includes(to.kind)) {
    c += 0.02;
    reasons.push("mechanistic chain +0.02");
  }
  return {
    confidence: round(clamp(c, 0.3, 0.95), 3),
    reason: reasons.join("; "),
  };
}

function findExistingNegativeData(ledger, spec, adapter) {
  if (!ledger || typeof ledger.query !== "function") return [];
  const bySeq = new Map();
  for (const filter of [{ problemId: spec.id }, { domain: spec.domain }, { domain: adapter.id }]) {
    for (const e of ledger.query(filter)) bySeq.set(e.seq, e);
  }
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

function candidateIdsFromEntries(entries) {
  const ids = new Set();
  for (const e of entries) {
    for (const tag of e.tags ?? []) {
      const m = /^(?:candidate|dead-end):(.+)$/.exec(String(tag));
      if (m) ids.add(m[1]);
    }
  }
  return [...ids].sort();
}

function rankBottlenecks(spec, world) {
  const inDeg = new Map(world.nodes.map((n) => [n.id, 0]));
  const outDeg = new Map(world.nodes.map((n) => [n.id, 0]));
  const incomingConf = new Map(world.nodes.map((n) => [n.id, []]));
  for (const e of world.edges) {
    outDeg.set(e.from, (outDeg.get(e.from) ?? 0) + 1);
    inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
    incomingConf.get(e.to)?.push(Number(e.confidence ?? 0.75));
  }
  const loopNodes = new Set(world.feedbackLoops.flatMap((l) => l.nodes));
  const unpathed = new Set(world.outcomesWithoutInterventionPath ?? []);
  const hiddenMeta = new Map();
  for (const hv of spec.state_space?.hidden_variables ?? []) {
    if (typeof hv === "string") hiddenMeta.set(hv, { whyHidden: null, proxy: null });
    else hiddenMeta.set(hv.id ?? hv.label, { whyHidden: hv.whyHidden ?? null, proxy: hv.proxy ?? null });
  }

  const rows = world.nodes.map((n) => {
    const confList = incomingConf.get(n.id) ?? [];
    const confidence = confList.length
      ? round(confList.reduce((s, x) => s + x, 0) / confList.length, 3)
      : 0.4;
    const reasons = [];
    let score = 0;
    if (n.kind === "hidden") {
      const meta = hiddenMeta.get(n.id) ?? null;
      reasons.push("hidden state" + (meta?.whyHidden ? ": " + meta.whyHidden : " not directly observable"));
      if (meta?.proxy) reasons.push("proxy: " + meta.proxy);
      score += 2.2;
    }
    if (unpathed.has(n.id)) {
      reasons.push("outcome has no path from any current intervention");
      score += 2.0;
    }
    if (loopNodes.has(n.id)) {
      reasons.push("sits on a feedback loop");
      score += 1.0;
    }
    score += (outDeg.get(n.id) ?? 0) * 0.35;
    score += (inDeg.get(n.id) ?? 0) * 0.15;
    score += (1 - confidence) * 0.8;
    if (n.kind === "mechanism" && reasons.length === 0) reasons.push("mechanistic link in an intervention path");
    return {
      id: n.id, label: n.label, kind: n.kind, scale: n.scale,
      confidence,
      bottleneckScore: round(score, 3),
      reasons,
      isHidden: n.kind === "hidden",
      onFeedbackLoop: loopNodes.has(n.id),
      reachableByIntervention: !unpathed.has(n.id),
    };
  });
  rows.sort((a, b) => b.bottleneckScore - a.bottleneckScore || a.id.localeCompare(b.id));
  const top = rows.slice(0, 6).map((r, i) => ({ rank: i + 1, ...r }));
  return { ranked: top, hiddenCount: rows.filter((r) => r.isHidden).length, unobservedOutcomes: [...unpathed] };
}

export function surveyProblem(spec, opts = {}) {
  if (!spec || typeof spec !== "object") throw new Error("surveyProblem requires a problem spec");
  const adapter = getFieldAdapter(spec.domain);
  const baseWorld = buildWorldModel(spec);
  const edges = baseWorld.edges.map((e) => {
    const s = scoreEdge(baseWorld, e);
    return { ...e, confidence: s.confidence, confidenceReason: s.reason };
  });
  const worldModel = {
    ...baseWorld,
    version: String(opts.worldVersion ?? "1.0"),
    edges,
    edgeConfidence: edges.map((e) => ({
      from: e.from, to: e.to, mechanism: e.mechanism, delay: e.delay,
      sign: e.sign, confidence: e.confidence, reason: e.confidenceReason,
    })),
    confidenceRule: "Edge confidences are structured priors from mechanism type, delay, hidden-state endpoints and scale crossing; they are not measured probabilities.",
  };
  worldModel.statement = baseWorld.statement.replace(/\.$/, "") + ". Edge priors range "
    + round(Math.min(...edges.map((e) => e.confidence)), 3) + "-" + round(Math.max(...edges.map((e) => e.confidence)), 3) + ".";

  const isomorphisms = isomorphismReport(spec);
  const deadEndEntries = findExistingNegativeData(opts.ledger, spec, adapter);
  const deadEndCandidateIds = candidateIdsFromEntries(deadEndEntries);
  const bottlenecks = rankBottlenecks(spec, worldModel);

  return {
    stage: "SURVEY",
    domain: spec.domain,
    adapterId: adapter.id,
    problemId: spec.id,
    worldModel,
    worldSummary: {
      version: worldModel.version,
      nodeCount: worldModel.nodeCount,
      edgeCount: worldModel.edgeCount,
      crossScaleEdges: worldModel.crossScaleEdges,
      hiddenNodes: worldModel.hiddenNodes.length,
      feedbackLoops: worldModel.feedbackLoops.length,
      outcomesWithoutInterventionPath: worldModel.outcomesWithoutInterventionPath,
      laws: worldModel.laws,
    },
    edgeConfidence: worldModel.edgeConfidence,
    bottlenecks: bottlenecks.ranked,
    bottleneckSummary: bottlenecks,
    isomorphisms,
    priorFailures: {
      domainEntries: deadEndEntries.length,
      entries: deadEndEntries.map((e) => ({
        seq: e.seq, hypothesis: e.hypothesis, outcome: e.outcome,
        summary: e.summary, evidenceTier: e.evidenceTier, tags: e.tags, recordedAt: e.recordedAt,
      })),
      deadEndCandidateIds,
      rule: "Prior failed hypotheses are indexed before crafting; dead-end candidate ids are excluded at synthesis time.",
    },
    statement: "Survey mapped " + worldModel.nodeCount + " causal nodes / " + worldModel.edgeCount
      + " edges with explicit priors across " + worldModel.scales.length + " scales; top bottleneck: "
      + (bottlenecks.ranked[0] ? bottlenecks.ranked[0].label + " (" + bottlenecks.ranked[0].id + ")" : "none")
      + "; prior dead-end entries loaded: " + deadEndEntries.length
      + " (" + deadEndCandidateIds.length + " candidate id(s) excluded in Craft). "
      + (isomorphisms.top ? "Cross-domain analogy: " + isomorphisms.top.id + " (hypothesis only)." : "No canonical cross-domain motif matched."),
    hardLimit: SURVEY_HARD_LIMIT,
  };
}

export default { SURVEY_HARD_LIMIT, surveyProblem };
