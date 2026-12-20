// Layer 3 - Cross-Domain Isomorphism Engine
// ----------------------------------------------------------------------------
// Strip field jargon and expose the canonical structure (agents, constraints,
// bottlenecks, feedback delays, decay rates, flows). Then look up motifs whose
// solutions were already discovered in another discipline.
//
// A match is a hypothesis generator, never proof: the transferred lever must
// still pass the target field's invariants, constraints and physical oracle.

import { getFieldAdapter } from "./adapters/index.js";

function round4(x) {
  return Math.round(x * 1e4) / 1e4;
}

export const ISOMORPHISM_LIBRARY = Object.freeze([
  Object.freeze({
    id: "co-evolving-adversarial-game",
    label: "Co-evolving adversarial game under mutation pressure",
    canonicalGraph: {
      agents: ["defender / intervention", "adversary with heritable variation"],
      constraints: ["variation + selection", "finite target diversity", "no permanent static defense"],
      bottlenecks: ["selection pressure favours escape", "adaptation lag between deployment and counter-adaptation"],
      feedbackDelays: ["generations of adversary evolution"],
      decayRates: ["efficacy of any single mechanism decays under selection"],
      flows: ["selection pressure -> resistant variant frequency"],
    },
    signals: [
      /resistan(?:ce|t)/i, /\bmutat(?:ion|ions|e|ed|ing)\b/i, /\bpest(?:s)?\b/i, /pathogen/i,
      /adversar/i, /exploit/i, /zero[\s-]day/i, /escape variant/i, /immune evasion/i,
      /antimicrob/i, /drug pressure/i, /co[\s-]?evolv/i, /arms race/i,
    ],
    expectedSignals: 4,
    domains: ["medicine", "agriculture", "software", "formal_math"],
    examples: {
      medicine: "Antibiotic / antiviral resistance: drug pressure selects resistant variants.",
      agriculture: "Crop-pest co-evolution: a widely deployed resistance gene selects virulent pest biotypes.",
      software: "Zero-day exploit arms race: a static patch is bypassed once the adversary adapts.",
      formal_math: "Proof-search / adversary lower bounds: every fixed proof strategy faces adaptive counterexamples.",
    },
    transferableLevers: [
      "Diversify mechanisms (orthogonal combination) to reduce selection pressure on any single target.",
      "Rotate or mosaic deployment on the adversary's evolutionary timescale.",
      "Pre-register escape-variant monitoring and switch thresholds before deployment.",
      "Design for evolvability of the defense, not permanence of one mechanism.",
    ],
    failureModes: [
      "Single-target pressure selects an escape variant and collapses durability.",
      "A static defense is optimized against and bypassed once the adversary adapts.",
    ],
    invariantCheck: "The adversary must have a heritable or steerable variation source, and a cycle must not violate conservation, causality or safety constraints.",
  }),
  Object.freeze({
    id: "optimal-transport-pressure-fault-tolerance",
    label: "Optimal transport under pressure drop and fault tolerance",
    canonicalGraph: {
      agents: ["source", "sink", "network operator"],
      constraints: ["conservation of flow", "pressure / potential drop", "single-point occlusion must not cascade"],
      bottlenecks: ["high-resistance branches", "bottlenecks where flow concentrates"],
      feedbackDelays: ["propagation time through the network"],
      decayRates: ["clogging / fouling raises resistance over time"],
      flows: ["pressure-driven flow through a hierarchical branching network"],
    },
    signals: [
      /pressure drop/i, /pressure/i, /capillar/i, /microchannel/i, /\bdrip\b/i, /irrigat/i,
      /cooling/i, /blood flow/i, /perfusion/i, /\bflow\b/i, /hydraulic/i, /fault tolerance/i,
      /transport network/i, /clog/i, /occlusion/i, /vascular/i, /thermal transport/i,
    ],
    expectedSignals: 4,
    domains: ["medicine", "engineering", "agriculture", "energy", "materials"],
    examples: {
      medicine: "Capillary blood flow: hierarchical branching under pressure drop, with collateral redundancy.",
      engineering: "Chip-cooling microchannels: heat flux removal under pressure drop and hotspot tolerance.",
      agriculture: "Drip-irrigation topology: emitter flow uniformity under pressure loss and clogging.",
      energy: "Flow-field / thermal transport in stacks and heat exchangers under pressure drop.",
    },
    transferableLevers: [
      "Use hierarchical branching and Murray-like scaling to minimise pumping power for a given flow.",
      "Place redundancy and isolation valves at the highest-impact bottleneck nodes, not uniformly.",
      "Co-optimise pressure drop, flow uniformity and fault tolerance together.",
      "Put sensors at pressure/flow bottlenecks and detect occlusion as a resistance change.",
    ],
    failureModes: [
      "A local occlusion raises upstream pressure and starves downstream branches.",
      "Optimising average flow hides hotspots and maldistribution at the extremes.",
    ],
    invariantCheck: "Mass, momentum and energy conservation plus pressure-drop laws must hold; geometry must be manufacturable and cleanable.",
  }),
  Object.freeze({
    id: "high-dimensional-energy-landscape",
    label: "High-dimensional energy landscape and phase transition",
    canonicalGraph: {
      agents: ["configuration point", "control parameters", "noise / temperature"],
      constraints: ["rugged landscape with many local minima", "barriers set transition rates", "control parameter can cross a bifurcation"],
      bottlenecks: ["metastable traps", "saddle points / critical nuclei", "bifurcation threshold"],
      feedbackDelays: ["barrier-crossing residence time"],
      decayRates: ["escape rate over barriers (Arrhenius / Kramers-like)"],
      flows: ["probability flux between metastable basins"],
    },
    signals: [
      /folding/i, /conformation/i, /flutter/i, /collapse/i, /landscape/i, /metastab/i,
      /phase transition/i, /bifurcat/i, /energy barrier/i, /self[\s-]assembl/i,
      /stability basin/i, /aeroelastic/i, /jamming/i, /critical phenomenon/i,
    ],
    expectedSignals: 3,
    domains: ["medicine", "engineering", "agriculture", "energy", "materials", "formal_math"],
    examples: {
      medicine: "Protein folding / aggregation: a rugged landscape with off-pathway traps.",
      engineering: "Aeroelastic flutter and buckling: a control parameter crosses a stability boundary.",
      agriculture: "Ecosystem regime shift: soil / pest collapse after crossing a degradation threshold.",
      energy: "Catalyst / glass former landscape: metastable phases and phase transitions under operating conditions.",
      materials: "Alloy phase stability and glass formation.",
    },
    transferableLevers: [
      "Map the control parameter to the stability boundary before scaling; test deliberately near the bifurcation.",
      "Reshape the landscape (chaperones, damping, diversity, boundary conditions) instead of optimising one basin.",
      "Raise or lower barriers so functional states persist while failure states drain away.",
      "Sweep boundary cases with the fastest oracle to estimate susceptibility and critical slowing down.",
    ],
    failureModes: [
      "Optimising a single stable operating point misses the bifurcation and fails abruptly at the edge.",
      "Noise or parameter drift pushes the system across the separatrix into a failure basin.",
    ],
    invariantCheck: "Energy / Lyapunov function or free-energy balance must be explicit; a claimed landscape minimum must not violate conservation or stability bounds.",
  }),
  Object.freeze({
    id: "delayed-feedback-stock-flow",
    label: "Delayed feedback and stock-flow accumulation",
    canonicalGraph: {
      agents: ["decision maker", "accumulating stock", "delayed sensor / oracle"],
      constraints: ["stocks integrate flows", "decisions act on stale measurements", "conservation of mass / state"],
      bottlenecks: ["delay lengthens feedback", "hidden stock is not directly observable"],
      feedbackDelays: ["carry-over delay between action and visible outcome"],
      decayRates: ["leak / degradation / forgetting of the stock"],
      flows: ["inflow - outflow = rate of change of stock"],
    },
    signals: [
      /\bdelay(?:s|ed)?\b/i, /\blatent\b/i, /reservoir/i, /season/i, /slow (?:clock|feedback|loop)/i,
      /chronic/i, /aging/i, /carry[\s-]?over/i, /hysteresis/i, /stock[\s-]and[\s-]flow/i,
      /feedback loop/i, /time lag/i, /overwinter/i,
    ],
    expectedSignals: 3,
    domains: ["medicine", "engineering", "agriculture", "energy", "materials", "software"],
    examples: {
      medicine: "Latent viral reservoir and chronic tissue accumulation: the stock is hidden and reactivates with delay.",
      agriculture: "Multi-season soil nutrient stock and pest overwintering: this season's yield sets next season's initial state.",
      engineering: "Corrosion and fatigue crack stock accumulates invisibly until failure.",
      energy: "Passivation / degradation stock builds over thousands of cycles.",
      software: "Technical debt and latent race conditions accumulate until an incident reveals them.",
    },
    transferableLevers: [
      "Speed up the slowest feedback clock first: replace the slow oracle with a faster proxy that is calibrated against ground truth.",
      "Make hidden stocks observable with intermediate sensors / biomarkers / proxies.",
      "Model delay states explicitly and avoid control gains that destabilise a delayed loop.",
      "Use stock-flow accounting to avoid confusing a temporarily high flow with a sustainable stock.",
    ],
    failureModes: [
      "Acting on stale measurements overshoots and oscillates.",
      "A hidden reservoir or accumulated stock refills the problem after the visible flow drops.",
    ],
    invariantCheck: "Stock-flow mass balance and causality must hold; a proxy for hidden state must be validated against tier-3 truth before it is trusted.",
  }),
]);

const GENERIC_GRAPH = Object.freeze({
  agents: ["intervention", "target system"],
  constraints: ["hard invariants from the problem contract"],
  bottlenecks: ["unresolved by heuristic; must be measured"],
  feedbackDelays: ["field-specific physical oracle latency"],
  decayRates: ["field-specific degradation or loss"],
  flows: ["candidate intervention -> mechanism -> outcome"],
});

function textAndDomain(input) {
  if (typeof input === "string") {
    if (/^[a-z][a-z0-9-]*$/.test(input)) {
      try {
        const adapter = getFieldAdapter(input);
        return {
          domain: adapter.id,
          text: [adapter.label, adapter.target, adapter.bottleneck, adapter.hiddenState, adapter.hardRealityConstraint, ...adapter.tags].join(" \n "),
        };
      } catch { /* treat as free text */ }
    }
    return { domain: null, text: input };
  }
  if (!input || typeof input !== "object") return { domain: null, text: "" };
  const parts = [];
  for (const key of ["target", "title", "text", "objective"]) {
    if (typeof input[key] === "string") parts.push(input[key]);
  }
  if (Array.isArray(input.tags)) parts.push(input.tags.join(" "));
  let domain = null;
  if (input.domain) {
    try {
      const adapter = getFieldAdapter(input.domain);
      domain = adapter.id;
      parts.push(adapter.bottleneck, adapter.hiddenState, adapter.hardRealityConstraint, adapter.target);
    } catch { domain = String(input.domain); }
  }
  return { domain, text: parts.join(" \n ") };
}

function matchSignals(motif, text) {
  const matched = [];
  for (const re of motif.signals) {
    const m = re.exec(text);
    if (m) matched.push(m[0].toLowerCase());
  }
  return [...new Set(matched)];
}

export function extractStructure(input) {
  const { domain, text } = textAndDomain(input);
  const signalHits = [];
  for (const motif of ISOMORPHISM_LIBRARY) {
    const matched = matchSignals(motif, text);
    signalHits.push({ motifId: motif.id, label: motif.label, signals: matched, count: matched.length });
  }
  signalHits.sort((a, b) => b.count - a.count || a.motifId.localeCompare(b.motifId));
  const top = signalHits[0].count > 0 ? ISOMORPHISM_LIBRARY.find((m) => m.id === signalHits[0].motifId) : null;
  return {
    domain,
    text: text.trim(),
    canonicalForm: top ? top.canonicalGraph : GENERIC_GRAPH,
    signalHits,
    structureSummary: top
      ? "Strongest canonical structure: " + top.id + " (" + signalHits[0].count + " signal(s))."
      : "No canonical motif matched; the generic intervention -> constraint -> bottleneck structure applies.",
  };
}

export function findIsomorphisms(input, opts = {}) {
  const structure = extractStructure(input);
  const threshold = opts.threshold ?? 1;
  const currentDomain = structure.domain;
  const matches = [];
  for (const motif of ISOMORPHISM_LIBRARY) {
    const hit = structure.signalHits.find((h) => h.motifId === motif.id);
    if (!hit || hit.count < threshold) continue;
    const confidence = round4(Math.min(1, hit.count / motif.expectedSignals));
    const strength = confidence >= 0.75 ? "strong" : confidence >= 0.4 ? "moderate" : "weak";
    matches.push({
      id: motif.id,
      label: motif.label,
      score: hit.count,
      confidence,
      strength,
      matchedSignals: hit.signals,
      canonicalGraph: motif.canonicalGraph,
      examples: motif.examples,
      crossFieldExamples: Object.entries(motif.examples)
        .filter(([field]) => field !== currentDomain)
        .map(([field, example]) => ({ field, example })),
      transferableLevers: [...motif.transferableLevers],
      failureModes: [...motif.failureModes],
      invariantCheck: motif.invariantCheck,
      caveat: "Analogy only: the transferred lever must pass the target field's invariants, hard constraints and physical oracle.",
    });
  }
  matches.sort((a, b) => b.score - a.score || b.confidence - a.confidence || a.id.localeCompare(b.id));
  return {
    domain: currentDomain,
    canonicalForm: matches[0]?.canonicalGraph ?? structure.canonicalForm,
    matches,
    top: matches[0] ?? null,
    strongMatches: matches.filter((m) => m.strength !== "weak"),
    caveat: "Cross-domain isomorphism is a hypothesis generator, not proof. Transfer only after checking the target field's hard invariants and testing with its physical oracle.",
  };
}

export function isomorphismReport(input, opts = {}) {
  const res = findIsomorphisms(input, opts);
  const top = res.top;
  const statement = top
    ? "Matched " + res.matches.length + " canonical motif(s); strongest is " + top.label + " (score " + top.score + ", confidence " + top.confidence + "). " + res.caveat
    : "No canonical motif matched. " + res.caveat;
  return { ...res, statement };
}

// Structural signature useful for keeping the graph representation testable.
export function isomorphismSignature(input) {
  const structure = extractStructure(input);
  return {
    domain: structure.domain,
    motifs: structure.signalHits.filter((h) => h.count > 0).map((h) => ({ id: h.motifId, count: h.count })),
    structure: structure.structureSummary,
  };
}

export default { ISOMORPHISM_LIBRARY, extractStructure, findIsomorphisms, isomorphismReport, isomorphismSignature };
