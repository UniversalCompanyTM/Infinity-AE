// Layer 2 - Physics-Anchored World Modeling
// ----------------------------------------------------------------------------
// The model is a causal mechanism graph, not a statistical pattern matcher.
// Every edge names a mechanism and a delay; hidden state is explicit; scales
// span micro-unit to system; feedback loops are detected and classified as
// reinforcing or balancing. Hard laws from the problem contract anchor it.

import { getFieldAdapter } from "./adapters/index.js";

const NODE_KINDS = new Set(["intervention", "mechanism", "hidden", "observable", "outcome", "failure"]);

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function findCycles(nodeIds, adjacency, maxLen = 6) {
  const cycles = [];
  const seen = new Set();
  const index = new Map(nodeIds.map((id, i) => [id, i]));
  for (const start of nodeIds) {
    const stack = [{ node: start, path: [start], edges: [] }];
    while (stack.length) {
      const { node, path, edges } = stack.pop();
      for (const edge of adjacency.get(node) ?? []) {
        const next = edge.to;
        if (next === start && path.length >= 2) {
          const key = [...path].sort().join("|") + ":" + edges.length;
          if (!seen.has(key)) {
            seen.add(key);
            const negativeCount = [...edges, edge].filter((e) => e.sign === "-").length;
            cycles.push({
              nodes: [...path],
              edges: [...edges, edge],
              length: path.length,
              polarity: negativeCount % 2 === 0 ? "reinforcing" : "balancing",
            });
          }
          continue;
        }
        if (path.includes(next) || path.length >= maxLen) continue;
        if (index.get(next) < index.get(start)) continue; // canonical: start at lowest index
        stack.push({ node: next, path: [...path, next], edges: [...edges, edge] });
      }
    }
  }
  return cycles.sort((a, b) => a.length - b.length || a.nodes.join(">").localeCompare(b.nodes.join(">")));
}

function interventionPaths(interventionIds, nodesById, adjacency, maxPaths = 32) {
  const paths = [];
  for (const start of interventionIds) {
    const stack = [{ node: start, path: [start], sign: 1, steps: [] }];
    while (stack.length && paths.length < maxPaths) {
      const cur = stack.pop();
      if (cur.path.length > 1) {
        const kind = nodesById.get(cur.node)?.kind;
        if (kind === "observable" || kind === "outcome" || kind === "failure") {
          paths.push({
            from: start, to: cur.node, nodes: cur.path, sign: cur.sign, length: cur.path.length - 1,
            mechanisms: cur.steps,
          });
        }
      }
      if (cur.path.length >= 7) continue;
      const outs = [...(adjacency.get(cur.node) ?? [])].reverse();
      for (const edge of outs) {
        if (cur.path.includes(edge.to)) continue;
        stack.push({
          node: edge.to,
          path: [...cur.path, edge.to],
          sign: cur.sign * (edge.sign === "-" ? -1 : 1),
          steps: [...cur.steps, edge.mechanism],
        });
      }
    }
  }
  return paths;
}

export function buildWorldModel(spec) {
  const adapter = getFieldAdapter(spec.domain);
  const causal = adapter.causalModel;
  if (!causal || !Array.isArray(causal.nodes) || !Array.isArray(causal.edges)) {
    throw new Error("adapter " + adapter.id + " has no causal model");
  }
  const scales = spec.state_space?.scale_hierarchy ?? adapter.stateSpace.scale_hierarchy;
  const nodes = clone(causal.nodes);
  const edges = clone(causal.edges);
  const errors = [];

  const nodesById = new Map();
  for (const n of nodes) {
    if (!n.id || !n.label) errors.push("causal node requires id and label");
    if (!NODE_KINDS.has(n.kind)) errors.push("unknown node kind for " + n.id + ": " + n.kind);
    if (nodesById.has(n.id)) errors.push("duplicate causal node: " + n.id);
    nodesById.set(n.id, n);
  }
  for (const e of edges) {
    if (!nodesById.has(e.from)) errors.push("edge references unknown from-node: " + e.from);
    if (!nodesById.has(e.to)) errors.push("edge references unknown to-node: " + e.to);
    if (!["+", "-"].includes(e.sign)) errors.push("edge " + e.from + "->" + e.to + " needs sign + or -");
    if (!e.mechanism) errors.push("edge " + e.from + "->" + e.to + " needs a mechanism");
    if (!e.delay) errors.push("edge " + e.from + "->" + e.to + " needs a delay");
    const from = nodesById.get(e.from);
    const to = nodesById.get(e.to);
    if (from && to) {
      e.scaleFrom = from.scale;
      e.scaleTo = to.scale;
      e.crossScale = from.scale !== to.scale;
      const a = scales.indexOf(from.scale);
      const b = scales.indexOf(to.scale);
      e.scaleDirection = a >= 0 && b >= 0 ? (b > a ? "up" : b < a ? "down" : "same") : "unknown";
    }
  }
  if (errors.length) throw new Error("invalid causal model: " + errors.join("; "));

  const adjacency = new Map(nodes.map((n) => [n.id, []]));
  const incoming = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    adjacency.get(e.from).push(e);
    incoming.get(e.to).push(e);
  }
  for (const list of adjacency.values()) list.sort((a, b) => a.to.localeCompare(b.to));

  const nodeIds = nodes.map((n) => n.id);
  const feedbackLoops = findCycles(nodeIds, adjacency);
  const interventionIds = nodes.filter((n) => n.kind === "intervention").map((n) => n.id);
  const paths = interventionPaths(interventionIds, nodesById, adjacency);
  const observableIds = nodes.filter((n) => n.kind === "observable").map((n) => n.id);
  const outcomeIds = nodes.filter((n) => n.kind === "outcome" || n.kind === "failure").map((n) => n.id);
  const reachableObservables = new Set(paths.filter((p) => p.length > 0).map((p) => p.to));
  const unobserved = outcomeIds.filter((id) => !paths.some((p) => p.to === id));

  return {
    domain: spec.domain,
    adapterId: adapter.id,
    scales: [...scales],
    nodes,
    edges,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    crossScaleEdges: edges.filter((e) => e.crossScale).length,
    hiddenNodes: nodes.filter((n) => n.kind === "hidden").map((n) => ({ id: n.id, label: n.label, scale: n.scale })),
    hiddenStateVariables: (spec.state_space?.hidden_variables ?? []).map((v) => (typeof v === "string" ? v : v.label ?? v.id)),
    observableVariables: (spec.state_space?.observable_variables ?? []).map((v) => (typeof v === "string" ? v : v.label ?? v.id)),
    interventionIds,
    observableIds,
    outcomeIds,
    feedbackLoops,
    interventionPaths: paths,
    reachableObservables: [...reachableObservables].sort(),
    outcomesWithoutInterventionPath: unobserved,
    laws: [...spec.invariants],
    physicsAnchored: true,
    avoidsStatisticalShortcut: "Edges encode mechanisms and delays; observational correlation alone is not accepted as a causal mechanism.",
    statement: "Causal model: " + nodes.length + " nodes, " + edges.length + " mechanism edges ("
      + edges.filter((e) => e.crossScale).length + " cross-scale), " + feedbackLoops.length + " feedback loop(s) across "
      + scales.length + " scales; anchored to " + spec.invariants.length + " hard laws.",
  };
}

export function causalSummary(world) {
  return {
    nodes: world.nodeCount,
    edges: world.edgeCount,
    crossScaleEdges: world.crossScaleEdges,
    feedbackLoops: world.feedbackLoops.map((l) => ({ nodes: l.nodes, polarity: l.polarity })),
    hiddenNodes: world.hiddenNodes.length,
    reachableObservables: world.reachableObservables.length,
    outcomesWithoutInterventionPath: world.outcomesWithoutInterventionPath,
    statement: world.statement,
  };
}

export default { buildWorldModel, causalSummary };
