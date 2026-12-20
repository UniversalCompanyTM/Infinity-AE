// Simulation Phase - Digital Twin / BIM track
// ----------------------------------------------------------------------------
// The same component grammar that composes one asset can be reused, cut,
// remanufactured or recycled into another. This module makes that explicit:
//
//   EVIDENCE TIER -> LOD CAP -> PARAMETRIC COMPONENT LIBRARY -> TWIN
//   -> FAIRNESS / LOD CHECK -> CROSS-ASSET REUSE PLAN -> SVG EVIDENCE
//
// It is deliberately NOT a claim that public facts equal a LOD 500 BIM. A
// LOD 500 model requires field-verified as-built / fabrication records. Public
// specifications can support a concept or schematic twin (LOD 100-200); they
// cannot honestly supply millions of exact component counts. The builder caps
// the achieved LOD by the weakest evidence tier and reports ranges, provenance
// and uncertainty instead of inventing precision.

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}

function escapeXml(s) {
  return String(s ?? "").replace(/[<>&"']/g, (c) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&apos;",
  }[c]));
}

function asSource(src) {
  if (!src) return { institution: "unattributed", type: "unknown", url: null };
  if (typeof src === "string") return { institution: src, type: "provided", url: null };
  return {
    institution: src.institution ?? src.name ?? "unattributed",
    type: src.type ?? "provided",
    url: src.url ?? null,
  };
}

// ---------------------------------------------------------------------------
// Level of Development (LOD) and evidence
// ---------------------------------------------------------------------------

export const LOD_LEVELS = Object.freeze([
  {
    level: 100, label: "Conceptual", requiredEvidence: ["estimate"],
    description: "Massing, capacity and order-of-magnitude quantities; no component-level count.",
    quantityAccuracy: "rough order of magnitude",
  },
  {
    level: 200, label: "Schematic / published specification", requiredEvidence: ["published-specification"],
    description: "Published dimensions and major systems; component counts remain derived or estimated.",
    quantityAccuracy: "published headline data, derived quantities",
  },
  {
    level: 300, label: "Design model", requiredEvidence: ["design-model"],
    description: "Coordinated design assemblies with specific dimensions and quantities.",
    quantityAccuracy: "design-level quantities",
  },
  {
    level: 350, label: "Construction documents / coordination", requiredEvidence: ["construction-documents"],
    description: "Interfaces, penetrations, supports and coordination between disciplines resolved.",
    quantityAccuracy: "construction-document quantities",
  },
  {
    level: 400, label: "Fabrication / assembly", requiredEvidence: ["fabrication-model"],
    description: "Fabrication-level members, connections and assemblies with exact component identity.",
    quantityAccuracy: "fabrication quantities",
  },
  {
    level: 500, label: "As-built / field-verified", requiredEvidence: ["as-built-verified"],
    description: "Field-verified as-built model; every component checked against the installed asset.",
    quantityAccuracy: "as-built quantities with calibration records",
  },
]);

export const LOD_BY_LEVEL = Object.freeze(Object.fromEntries(LOD_LEVELS.map((l) => [l.level, l])));

export const EVIDENCE_TIERS = Object.freeze({
  "as-built-verified": {
    rank: 6, maxLod: 500, uncertainty: 0.01,
    label: "As-built / field-verified",
    requires: ["field survey", "as-built IFC/model", "calibration records"],
  },
  "fabrication-model": {
    rank: 5, maxLod: 400, uncertainty: 0.03,
    label: "Fabrication model",
    requires: ["fabricator model", "connection details", "part numbers"],
  },
  "construction-documents": {
    rank: 4, maxLod: 350, uncertainty: 0.06,
    label: "Construction documents",
    requires: ["issued-for-construction model", "coordination drawings"],
  },
  "design-model": {
    rank: 3, maxLod: 300, uncertainty: 0.10,
    label: "Design model",
    requires: ["coordinated design BIM", "system schedules"],
  },
  "published-specification": {
    rank: 2, maxLod: 200, uncertainty: 0.15,
    label: "Published specification",
    requires: ["public project facts", "published dimensions"],
  },
  estimate: {
    rank: 1, maxLod: 100, uncertainty: 0.35,
    label: "Estimate / derived",
    requires: ["engineering estimate", "analogy", "parametric derivation"],
  },
  unverified: {
    rank: 0, maxLod: 100, uncertainty: 0.5,
    label: "Unverified",
    requires: ["no provenance"],
  },
});

export const EVIDENCE_ORDER = Object.freeze([
  "unverified", "estimate", "published-specification", "design-model",
  "construction-documents", "fabrication-model", "as-built-verified",
]);

export const FAIRNESS_RULES = Object.freeze([
  "The achieved LOD is capped by the weakest evidence tier in the twin.",
  "LOD 500 is only claimable when every component has as-built / field-verified provenance.",
  "A published headline dimension never authorises an exact component count.",
  "Derived and estimated quantities are reported as ranges with uncertainty.",
  "A digital twin is a model, not the asset; fabrication, survey and certification remain external.",
]);

export const TWIN_HARD_LIMIT = "A digital twin is a model, not the physical asset. LOD 500 requires verified as-built/fabrication data; public specifications and derived counts cannot supply it.";

// ---------------------------------------------------------------------------
// Reusable parametric component library
// ---------------------------------------------------------------------------

function component(id, label, category, unit, unitMassKg, unitCostUSD, unitCarbonKg, opts = {}) {
  return Object.freeze({
    id, label, category, unit,
    unitMassKg, unitCostUSD, unitCarbonKg,
    unitVolumeM3: opts.unitVolumeM3 ?? null,
    reuseClass: opts.reuseClass ?? "none",
    interfaces: Object.freeze([...(opts.interfaces ?? [])]),
    maxLod: opts.maxLod ?? 500,
    note: opts.note ?? null,
  });
}

export const COMPONENT_LIBRARY = Object.freeze({
  // Buildings / structures
  "foundation-pile": component("foundation-pile", "Bored foundation pile", "foundation", "pile", 180000, 45000, 24000, {
    unitVolumeM3: 75, reuseClass: "concrete", interfaces: ["pile-cap"],
  }),
  "foundation-mat": component("foundation-mat", "Foundation mat concrete", "foundation", "m3", 2400, 180, 320, {
    unitVolumeM3: 1, reuseClass: "concrete",
  }),
  "concrete-core": component("concrete-core", "Reinforced concrete core", "structure", "m3", 2400, 220, 350, {
    unitVolumeM3: 1, reuseClass: "concrete", interfaces: ["rebar", "formwork"],
  }),
  "steel-column": component("steel-column", "Structural steel column", "structure", "tonne", 1000, 2600, 1850, {
    unitVolumeM3: 0.127, reuseClass: "ferrous", interfaces: ["bolt", "weld"],
  }),
  "steel-beam": component("steel-beam", "Structural steel beam", "structure", "tonne", 1000, 2400, 1850, {
    unitVolumeM3: 0.127, reuseClass: "ferrous", interfaces: ["bolt", "weld"],
  }),
  "diagrid-node": component("diagrid-node", "Diagrid steel node", "structure", "piece", 850, 6500, 1600, {
    unitVolumeM3: 0.108, reuseClass: "ferrous", interfaces: ["weld", "bolt"],
  }),
  outrigger: component("outrigger", "Outrigger steel", "structure", "tonne", 1000, 3000, 1850, {
    unitVolumeM3: 0.127, reuseClass: "ferrous", interfaces: ["weld"],
  }),
  rebar: component("rebar", "Reinforcing steel", "structure", "tonne", 1000, 950, 1500, {
    unitVolumeM3: 0.127, reuseClass: "ferrous", interfaces: ["concrete"],
  }),
  bolt: component("bolt", "Structural bolt", "connection", "piece", 0.8, 6, 2, {
    unitVolumeM3: 0.0001, reuseClass: "ferrous", interfaces: ["steel-column", "steel-beam"],
  }),
  weld: component("weld", "Welded connection", "connection", "m", 1.2, 25, 3, {
    unitVolumeM3: 0.00015, reuseClass: "ferrous", interfaces: ["steel-column", "steel-beam", "diagrid-node"],
  }),

  // Facades / envelopes
  "curtain-wall-module": component("curtain-wall-module", "Curtain-wall module", "facade", "panel", 120, 850, 180, {
    unitVolumeM3: 0.05, reuseClass: "composite", interfaces: ["mullion", "bracket"],
  }),
  "facade-panel": component("facade-panel", "Unique facade panel", "facade", "panel", 90, 1200, 220, {
    unitVolumeM3: 0.04, reuseClass: "composite", interfaces: ["diagrid-node"],
  }),
  "fiberglass-panel": component("fiberglass-panel", "Fiberglass facade panel", "facade", "panel", 45, 1500, 100, {
    unitVolumeM3: 0.03, reuseClass: "composite", interfaces: ["diagrid-node"],
  }),
  "stainless-panel": component("stainless-panel", "Stainless-steel facade panel", "facade", "panel", 60, 1800, 300, {
    unitVolumeM3: 0.02, reuseClass: "nonferrous", interfaces: ["diagrid-node"],
  }),

  // Algorithmic / additive
  "printed-sandstone-chamber": component("printed-sandstone-chamber", "Printed sandstone chamber", "algorithmic", "installation", 11000, 1000000, 5000, {
    unitVolumeM3: 5, reuseClass: "none", interfaces: [],
    note: "Mass is an order-of-magnitude estimate; the verified headline is algorithmic surface count, not mass.",
  }),

  // MEP / building services
  "chilled-water-pipe": component("chilled-water-pipe", "Chilled-water pipe", "mep", "m", 35, 120, 45, {
    unitVolumeM3: 0.012, reuseClass: "ferrous", interfaces: ["pump", "valve"],
  }),
  "air-handling-unit": component("air-handling-unit", "Air-handling unit", "mep", "unit", 2500, 35000, 6000, {
    unitVolumeM3: 3, reuseClass: "mechanical", interfaces: ["duct", "cable-tray"],
  }),
  "cable-tray": component("cable-tray", "Cable tray", "mep", "m", 12, 45, 18, {
    unitVolumeM3: 0.005, reuseClass: "ferrous", interfaces: ["bracket"],
  }),
  "sprinkler-head": component("sprinkler-head", "Sprinkler head", "mep", "piece", 0.6, 12, 2, {
    unitVolumeM3: 0.0002, reuseClass: "mechanical", interfaces: ["pipe"],
  }),
  pump: component("pump", "Pump", "mep", "unit", 450, 9000, 1200, {
    unitVolumeM3: 0.5, reuseClass: "mechanical", interfaces: ["pipe", "valve", "cable-tray"],
  }),
  valve: component("valve", "Valve", "mep", "piece", 25, 300, 60, {
    unitVolumeM3: 0.01, reuseClass: "mechanical", interfaces: ["pipe"],
  }),
  elevator: component("elevator", "Elevator", "mep", "unit", 12000, 250000, 18000, {
    unitVolumeM3: 15, reuseClass: "mechanical", interfaces: ["shaft", "cable-tray"],
  }),

  // Marine
  "ship-hull-block": component("ship-hull-block", "Ship hull block", "marine", "block", 150000, 300000, 250000, {
    unitVolumeM3: 19, reuseClass: "ferrous", interfaces: ["weld", "bulkhead-panel"],
  }),
  "bulkhead-panel": component("bulkhead-panel", "Ship bulkhead panel", "marine", "m2", 80, 250, 150, {
    unitVolumeM3: 0.01, reuseClass: "ferrous", interfaces: ["weld", "ship-hull-block"],
  }),
  "deck-section": component("deck-section", "Ship deck section", "marine", "m2", 120, 350, 220, {
    unitVolumeM3: 0.015, reuseClass: "ferrous", interfaces: ["weld", "ship-hull-block"],
  }),
  "main-engine": component("main-engine", "Main marine engine", "marine", "unit", 2300000, 25000000, 4000000, {
    unitVolumeM3: 300, reuseClass: "mechanical", interfaces: ["propeller", "pump", "cable-tray"],
  }),
  "cargo-tank": component("cargo-tank", "Cargo tank", "marine", "unit", 500000, 2000000, 800000, {
    unitVolumeM3: 65, reuseClass: "ferrous", interfaces: ["pipe", "valve"],
  }),
  propeller: component("propeller", "Propeller", "marine", "unit", 50000, 1000000, 80000, {
    unitVolumeM3: 6, reuseClass: "nonferrous", interfaces: ["main-engine"],
  }),

  // Nuclear / power
  "reactor-pressure-vessel": component("reactor-pressure-vessel", "Reactor pressure vessel", "nuclear", "unit", 450000, 40000000, 700000, {
    unitVolumeM3: 60, reuseClass: "ferrous", interfaces: ["primary-loop-pipe", "control-rod-drive"],
  }),
  "steam-generator": component("steam-generator", "Steam generator", "nuclear", "unit", 350000, 30000000, 550000, {
    unitVolumeM3: 45, reuseClass: "ferrous", interfaces: ["primary-loop-pipe", "turbine-generator"],
  }),
  "containment-liner": component("containment-liner", "Containment steel liner", "nuclear", "m2", 120, 900, 250, {
    unitVolumeM3: 0.015, reuseClass: "ferrous", interfaces: ["concrete-core"],
  }),
  "primary-loop-pipe": component("primary-loop-pipe", "Primary-loop pipe", "nuclear", "m", 900, 15000, 1500, {
    unitVolumeM3: 0.12, reuseClass: "ferrous", interfaces: ["reactor-pressure-vessel", "steam-generator"],
  }),
  "control-rod-drive": component("control-rod-drive", "Control-rod drive", "nuclear", "unit", 1500, 200000, 2500, {
    unitVolumeM3: 0.2, reuseClass: "mechanical", interfaces: ["reactor-pressure-vessel"],
  }),
  "turbine-generator": component("turbine-generator", "Turbine generator", "nuclear", "unit", 1500000, 100000000, 2000000, {
    unitVolumeM3: 200, reuseClass: "mechanical", interfaces: ["steam-generator", "transformer"],
  }),
  "cooling-tower": component("cooling-tower", "Cooling tower", "nuclear", "unit", 8000000, 80000000, 10000000, {
    unitVolumeM3: 1000, reuseClass: "concrete", interfaces: ["pump"],
  }),
  "fuel-assembly": component("fuel-assembly", "Fuel assembly", "nuclear", "assembly", 500, 1000000, 2000, {
    unitVolumeM3: 0.06, reuseClass: "nonferrous", interfaces: ["reactor-pressure-vessel"],
  }),
  transformer: component("transformer", "Transformer", "nuclear", "unit", 300000, 5000000, 400000, {
    unitVolumeM3: 40, reuseClass: "mechanical", interfaces: ["turbine-generator", "cable-tray"],
  }),
});

const SOURCES = Object.freeze({
  ctbuh: { institution: "Council on Tall Buildings and Urban Habitat (CTBUH)", type: "public-database", url: "https://www.ctbuh.org" },
  som: { institution: "Skidmore, Owings & Merrill (SOM) public project facts", type: "design-firm-publication", url: "https://www.som.com" },
  museum: { institution: "Museum of the Future public project facts", type: "publication", url: "https://museumofthefuture.ae" },
  seawise: { institution: "Public maritime records and classification-society summaries", type: "public-database", url: null },
  grotesque: { institution: "Centre Pompidou / Hansmeyer & Dillenburger project description", type: "publication", url: null },
  iaea: { institution: "IAEA / World Nuclear Association public summaries", type: "public-database", url: "https://www.world-nuclear.org" },
});

function line(componentId, spec = {}) {
  return { componentId, ...spec };
}

export const DIGITAL_TWIN_PACKS = Object.freeze({
  "burj-khalifa": Object.freeze({
    id: "burj-khalifa",
    label: "Burj Khalifa",
    kind: "building",
    location: "Dubai, United Arab Emirates",
    defaultEvidenceTier: "published-specification",
    source: SOURCES.som,
    headline: {
      heightM: { value: 828, range: [828, 828], evidenceTier: "published-specification", source: SOURCES.ctbuh },
      floors: { value: 163, range: [163, 163], evidenceTier: "published-specification", source: SOURCES.ctbuh },
      completionYear: { value: 2010, range: [2010, 2010], evidenceTier: "published-specification", source: SOURCES.ctbuh },
    },
    components: Object.freeze([
      line("concrete-core", { count: 330000, basis: "published", evidenceTier: "published-specification", note: "Public total concrete volume, not a component-level BIM quantity." }),
      line("steel-column", { count: 39000, basis: "published", evidenceTier: "published-specification", note: "Public structural-steel total, not a member schedule." }),
      line("foundation-pile", { countRange: [180, 200], basis: "estimated", evidenceTier: "estimate", note: "Pile count is approximate in public summaries." }),
      line("curtain-wall-module", { countRange: [24000, 26000], basis: "estimated", evidenceTier: "estimate" }),
      line("elevator", { count: 57, basis: "published", evidenceTier: "published-specification" }),
      line("air-handling-unit", { countRange: [100, 160], basis: "derived", evidenceTier: "estimate" }),
      line("chilled-water-pipe", { countRange: [50000, 90000], basis: "derived", evidenceTier: "estimate" }),
      line("cable-tray", { countRange: [150000, 250000], basis: "derived", evidenceTier: "estimate" }),
      line("sprinkler-head", { countRange: [30000, 50000], basis: "derived", evidenceTier: "estimate" }),
      line("pump", { countRange: [40, 80], basis: "derived", evidenceTier: "estimate" }),
      line("valve", { countRange: [5000, 9000], basis: "derived", evidenceTier: "estimate" }),
    ]),
  }),

  "seawise-giant": Object.freeze({
    id: "seawise-giant",
    label: "Seawise Giant (Knock Nevis)",
    kind: "ship",
    location: "Ultra-large crude carrier",
    defaultEvidenceTier: "published-specification",
    source: SOURCES.seawise,
    headline: {
      lengthM: { value: 458.45, range: [458.45, 458.45], evidenceTier: "published-specification", source: SOURCES.seawise },
      beamM: { value: 68.6, range: [68.6, 68.6], evidenceTier: "published-specification", source: SOURCES.seawise },
      depthM: { value: 29.8, range: [29.8, 29.8], evidenceTier: "published-specification", source: SOURCES.seawise },
      deadweightTonnes: { value: 564763, range: [564763, 564763], evidenceTier: "published-specification", source: SOURCES.seawise },
    },
    components: Object.freeze([
      line("ship-hull-block", { countRange: [250, 350], basis: "estimated", evidenceTier: "estimate" }),
      line("bulkhead-panel", { countRange: [20000, 30000], basis: "estimated", evidenceTier: "estimate" }),
      line("deck-section", { countRange: [25000, 35000], basis: "estimated", evidenceTier: "estimate" }),
      line("main-engine", { count: 1, basis: "published", evidenceTier: "published-specification" }),
      line("cargo-tank", { countRange: [15, 25], basis: "estimated", evidenceTier: "estimate" }),
      line("propeller", { count: 1, basis: "published", evidenceTier: "published-specification" }),
      line("pump", { countRange: [30, 60], basis: "derived", evidenceTier: "estimate" }),
      line("valve", { countRange: [3000, 6000], basis: "derived", evidenceTier: "estimate" }),
      line("cable-tray", { countRange: [50000, 90000], basis: "derived", evidenceTier: "estimate" }),
    ]),
  }),

  "museum-of-the-future": Object.freeze({
    id: "museum-of-the-future",
    label: "Museum of the Future",
    kind: "building",
    location: "Dubai, United Arab Emirates",
    defaultEvidenceTier: "published-specification",
    source: SOURCES.museum,
    headline: {
      heightM: { value: 77, range: [77, 77], evidenceTier: "published-specification", source: SOURCES.museum },
      facadePanels: { value: 1024, range: [1024, 1024], evidenceTier: "published-specification", source: SOURCES.museum },
    },
    components: Object.freeze([
      line("facade-panel", { count: 1024, basis: "published", evidenceTier: "published-specification", note: "1,024 unique fiberglass/stainless-steel facade panels." }),
      line("diagrid-node", { countRange: [1200, 2400], basis: "estimated", evidenceTier: "estimate" }),
      line("steel-beam", { countRange: [2500, 4500], basis: "estimated", evidenceTier: "estimate" }),
      line("concrete-core", { countRange: [30000, 50000], basis: "estimated", evidenceTier: "estimate" }),
      line("elevator", { countRange: [6, 10], basis: "estimated", evidenceTier: "estimate" }),
      line("air-handling-unit", { countRange: [40, 80], basis: "estimated", evidenceTier: "estimate" }),
    ]),
  }),

  "digital-grotesque-ii": Object.freeze({
    id: "digital-grotesque-ii",
    label: "Digital Grotesque II",
    kind: "algorithmic",
    location: "Centre Pompidou, Paris",
    defaultEvidenceTier: "published-specification",
    source: SOURCES.grotesque,
    headline: {
      algorithmicSurfaces: { value: 1300000000, range: [1300000000, 1300000000], evidenceTier: "published-specification", source: SOURCES.grotesque },
    },
    complexity: {
      algorithmicSurfaces: 1300000000,
      note: "1.3 billion surfaces is a computational-complexity figure, not a verified count of physical components.",
    },
    components: Object.freeze([
      line("printed-sandstone-chamber", { count: 1, basis: "estimated", evidenceTier: "estimate", note: "1.3 billion surfaces is a verified complexity headline; the chamber mass is an order-of-magnitude estimate." }),
    ]),
  }),

  "nuclear-pwr": Object.freeze({
    id: "nuclear-pwr",
    label: "Generic large pressurised water reactor (public-data approximation)",
    kind: "nuclear",
    location: "Generic PWR, not a specific licensed plant",
    defaultEvidenceTier: "estimate",
    source: SOURCES.iaea,
    headline: {
      netMWe: { value: 1100, range: [1000, 1200], evidenceTier: "estimate", source: SOURCES.iaea },
      thermalMWt: { value: 3400, range: [3300, 3500], evidenceTier: "estimate", source: SOURCES.iaea },
      fuelAssemblies: { value: 157, range: [150, 160], evidenceTier: "estimate", source: SOURCES.iaea },
    },
    components: Object.freeze([
      line("reactor-pressure-vessel", { count: 1, basis: "estimate", evidenceTier: "estimate" }),
      line("steam-generator", { countRange: [2, 4], basis: "estimate", evidenceTier: "estimate" }),
      line("primary-loop-pipe", { countRange: [1000, 4000], basis: "estimate", evidenceTier: "estimate" }),
      line("containment-liner", { countRange: [10000, 20000], basis: "estimate", evidenceTier: "estimate" }),
      line("control-rod-drive", { countRange: [50, 80], basis: "estimate", evidenceTier: "estimate" }),
      line("turbine-generator", { count: 1, basis: "estimate", evidenceTier: "estimate" }),
      line("cooling-tower", { count: 1, basis: "estimate", evidenceTier: "estimate" }),
      line("fuel-assembly", { countRange: [150, 160], basis: "estimate", evidenceTier: "estimate" }),
      line("transformer", { countRange: [1, 3], basis: "estimate", evidenceTier: "estimate" }),
      line("pump", { countRange: [4, 8], basis: "estimate", evidenceTier: "estimate" }),
      line("valve", { countRange: [10000, 20000], basis: "estimate", evidenceTier: "estimate" }),
      line("cable-tray", { countRange: [100000, 200000], basis: "estimate", evidenceTier: "estimate" }),
      line("concrete-core", { countRange: [200000, 400000], basis: "estimate", evidenceTier: "estimate" }),
      line("steel-beam", { countRange: [20000, 40000], basis: "estimate", evidenceTier: "estimate" }),
    ]),
  }),
});

export function listTwinPacks() {
  return Object.values(DIGITAL_TWIN_PACKS).map((p) => ({
    id: p.id, label: p.label, kind: p.kind, location: p.location,
    components: p.components.length, defaultEvidenceTier: p.defaultEvidenceTier,
    headline: Object.fromEntries(Object.entries(p.headline ?? {}).map(([k, v]) => [k, v.value])),
  }));
}

export function getTwinPack(id) {
  const pack = DIGITAL_TWIN_PACKS[id];
  if (!pack) throw new Error("unknown digital-twin pack: " + id);
  return pack;
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

function normalizeLod(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("LOD must be a finite number");
  if (!LOD_BY_LEVEL[n]) throw new Error("unsupported LOD: " + value + " (use 100, 200, 300, 350, 400 or 500)");
  return n;
}

function normalizeQuantity(spec) {
  const hasCount = spec.count != null && Number.isFinite(Number(spec.count));
  const hasRange = Array.isArray(spec.countRange) && spec.countRange.length === 2;
  if (!hasCount && !hasRange) throw new Error("component line needs count or countRange: " + spec.componentId);
  let low;
  let high;
  let mid;
  if (hasRange) {
    low = Number(spec.countRange[0]);
    high = Number(spec.countRange[1]);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high <= 0) {
      throw new Error("countRange must contain positive finite numbers: " + spec.componentId);
    }
    if (low > high) [low, high] = [high, low];
    mid = (low + high) / 2;
  } else {
    mid = Number(spec.count);
    low = mid;
    high = mid;
  }
  const scale = spec.quantityScale == null ? 1 : Number(spec.quantityScale);
  if (!Number.isFinite(scale) || scale <= 0) throw new Error("quantityScale must be positive: " + spec.componentId);
  low *= scale;
  high *= scale;
  mid *= scale;
  return { low, high, mid, exact: Math.abs(high - low) < 1e-9 };
}

function normalizeVerifiedData(records) {
  if (records == null) return [];
  if (!Array.isArray(records)) throw new Error("verifiedData must be an array");
  const seen = new Set();
  return records.map((rec, i) => {
    if (!rec || typeof rec !== "object") throw new Error("verifiedData[" + i + "] must be an object");
    const componentId = rec.componentId;
    if (!COMPONENT_LIBRARY[componentId]) throw new Error("unknown componentId in verifiedData: " + componentId);
    if (seen.has(componentId)) throw new Error("duplicate verifiedData for component: " + componentId);
    seen.add(componentId);
    const evidenceTier = rec.evidenceTier;
    if (!EVIDENCE_TIERS[evidenceTier]) throw new Error("unknown evidenceTier in verifiedData: " + evidenceTier);
    if (!rec.source) throw new Error("verifiedData for " + componentId + " requires a source");
    if (rec.count == null && !Array.isArray(rec.countRange)) {
      throw new Error("verifiedData for " + componentId + " requires count or countRange");
    }
    // An explicit verified count supersedes an earlier estimated range; this
    // prevents stale countRange values from surviving the merge.
    const countRange = rec.countRange ?? (rec.count != null ? null : undefined);
    return { ...rec, countRange, verifiedData: true, basis: rec.basis ?? "verified" };
  });
}

function mergeLines(pack, overrides) {
  const byId = new Map();
  for (const l of pack.components) byId.set(l.componentId, { ...l });
  for (const rec of overrides) {
    const existing = byId.get(rec.componentId) ?? { componentId: rec.componentId };
    byId.set(rec.componentId, { ...existing, ...rec });
  }
  return [...byId.values()];
}

export function buildDigitalTwin(packOrId, opts = {}) {
  const pack = typeof packOrId === "string" ? getTwinPack(packOrId) : packOrId;
  if (!pack || !pack.id) throw new Error("buildDigitalTwin requires a pack id or pack object");
  const requestedLod = normalizeLod(opts.lod ?? 300);
  const overrides = normalizeVerifiedData(opts.verifiedData ?? []);
  const lines = mergeLines(pack, overrides);
  if (!lines.length) throw new Error("digital-twin pack has no components: " + pack.id);

  const components = [];
  const totals = {
    massKg: 0, massRangeKg: [0, 0], volumeM3: 0, costUSD: 0, carbonKg: 0,
  };
  const byCategory = {};
  const evidenceTierMix = {};
  let documentedMassKg = 0;
  let verifiedMassKg = 0;
  let estimatedMassKg = 0;
  let weightedUncertainty = 0;
  let provenanceCount = 0;
  let exactCount = 0;

  for (const spec of lines) {
    const comp = COMPONENT_LIBRARY[spec.componentId];
    if (!comp) throw new Error("unknown component in pack: " + spec.componentId);
    const evidenceTier = spec.evidenceTier ?? pack.defaultEvidenceTier ?? "estimate";
    const tier = EVIDENCE_TIERS[evidenceTier];
    if (!tier) throw new Error("unknown evidence tier: " + evidenceTier + " (" + spec.componentId + ")");
    const source = asSource(spec.source ?? pack.source);
    const quantity = normalizeQuantity(spec);
    const unitMassKg = spec.unitMassKg == null ? comp.unitMassKg : Number(spec.unitMassKg);
    const unitCostUSD = spec.unitCostUSD == null ? comp.unitCostUSD : Number(spec.unitCostUSD);
    const unitCarbonKg = spec.unitCarbonKg == null ? comp.unitCarbonKg : Number(spec.unitCarbonKg);
    const unitVolumeM3 = spec.unitVolumeM3 == null ? (comp.unitVolumeM3 ?? 0) : Number(spec.unitVolumeM3);
    if (![unitMassKg, unitCostUSD, unitCarbonKg, unitVolumeM3].every(Number.isFinite)) {
      throw new Error("non-finite unit quantity for " + spec.componentId);
    }

    const massKg = quantity.mid * unitMassKg;
    const massRangeKg = [quantity.low * unitMassKg, quantity.high * unitMassKg];
    const volumeM3 = quantity.mid * unitVolumeM3;
    const costUSD = quantity.mid * unitCostUSD;
    const carbonKg = quantity.mid * unitCarbonKg;
    const maxLod = Math.min(comp.maxLod, tier.maxLod);
    const achievedLod = Math.min(requestedLod, maxLod);
    const rangePct = massKg > 0 ? (massRangeKg[1] - massRangeKg[0]) / massKg : 0;
    const effectiveUncertainty = clamp((spec.uncertainty ?? tier.uncertainty) + rangePct / 2, 0, 1);
    const documented = tier.rank >= 2;
    const verified = tier.rank >= 4;
    const estimated = tier.rank <= 1;
    const hasProvenance = source.institution !== "unattributed";

    const out = {
      componentId: spec.componentId,
      label: comp.label,
      category: comp.category,
      unit: comp.unit,
      count: round(quantity.mid, 3),
      countRange: [round(quantity.low, 3), round(quantity.high, 3)],
      exactCount: quantity.exact && documented,
      basis: spec.basis ?? (quantity.exact ? "declared" : "estimated"),
      evidenceTier,
      evidenceLabel: tier.label,
      source,
      hasProvenance,
      documented,
      verified,
      estimated,
      verifiedData: !!spec.verifiedData,
      massKg: round(massKg, 3),
      massRangeKg: [round(massRangeKg[0], 3), round(massRangeKg[1], 3)],
      volumeM3: round(volumeM3, 3),
      costUSD: round(costUSD, 3),
      carbonKg: round(carbonKg, 3),
      unitMassKg,
      unitCostUSD,
      unitCarbonKg,
      maxLod,
      achievedLod,
      rangePct: round(rangePct, 4),
      uncertainty: round(effectiveUncertainty, 4),
      note: spec.note ?? comp.note ?? null,
      reuseClass: comp.reuseClass,
      interfaces: [...comp.interfaces],
    };
    components.push(out);

    totals.massKg += massKg;
    totals.massRangeKg[0] += massRangeKg[0];
    totals.massRangeKg[1] += massRangeKg[1];
    totals.volumeM3 += volumeM3;
    totals.costUSD += costUSD;
    totals.carbonKg += carbonKg;
    if (!byCategory[comp.category]) byCategory[comp.category] = { massKg: 0, costUSD: 0, carbonKg: 0, components: 0 };
    byCategory[comp.category].massKg += massKg;
    byCategory[comp.category].costUSD += costUSD;
    byCategory[comp.category].carbonKg += carbonKg;
    byCategory[comp.category].components += 1;
    evidenceTierMix[evidenceTier] = (evidenceTierMix[evidenceTier] ?? 0) + 1;
    if (documented) documentedMassKg += massKg;
    if (verified) verifiedMassKg += massKg;
    if (estimated) estimatedMassKg += massKg;
    weightedUncertainty += massKg * effectiveUncertainty;
    if (hasProvenance) provenanceCount += 1;
    if (out.exactCount) exactCount += 1;
  }

  const achievedLod = Math.min(requestedLod, ...components.map((c) => c.achievedLod));
  const lodCap = Math.min(...components.map((c) => c.maxLod));
  const limitingComponents = components
    .filter((c) => c.achievedLod < requestedLod)
    .sort((a, b) => a.achievedLod - b.achievedLod || b.massKg - a.massKg)
    .map((c) => ({ componentId: c.componentId, achievedLod: c.achievedLod, maxLod: c.maxLod, evidenceTier: c.evidenceTier }));
  const massRangePct = totals.massKg > 0
    ? (totals.massRangeKg[1] - totals.massRangeKg[0]) / totals.massKg
    : 0;
  const documentedMassFraction = totals.massKg > 0 ? documentedMassKg / totals.massKg : 0;
  const verifiedMassFraction = totals.massKg > 0 ? verifiedMassKg / totals.massKg : 0;
  const estimatedMassFraction = totals.massKg > 0 ? estimatedMassKg / totals.massKg : 0;
  const uncertainty = totals.massKg > 0 ? weightedUncertainty / totals.massKg : 1;
  const provenanceCoverage = components.length ? provenanceCount / components.length : 0;
  const dataQualityScore = clamp(
    0.35 * documentedMassFraction
    + 0.25 * verifiedMassFraction
    + 0.20 * provenanceCoverage
    + 0.20 * (1 - uncertainty),
    0, 1,
  );
  const grade = dataQualityScore >= 0.85 ? "A" : dataQualityScore >= 0.65 ? "B" : dataQualityScore >= 0.45 ? "C" : "D";

  const warnings = [];
  if (requestedLod > achievedLod) {
    warnings.push("Requested LOD " + requestedLod + " capped at LOD " + achievedLod + " by the weakest evidence tier.");
  }
  if (verifiedMassFraction === 0) {
    warnings.push("No mass is backed by construction, fabrication or as-built records; this is a public-data concept model.");
  }
  if (estimatedMassFraction > 0.25) {
    warnings.push(round(estimatedMassFraction * 100, 1) + "% of mass is estimate-tier.");
  }
  if (massRangePct > 0.2) {
    warnings.push("Mass range spans " + round(massRangePct * 100, 1) + "% of the midpoint.");
  }
  if (pack.complexity?.algorithmicSurfaces) {
    warnings.push(pack.complexity.note);
  }

  const lodInfo = LOD_BY_LEVEL[achievedLod];
  const twin = {
    phase: "DIGITAL-TWIN",
    id: pack.id,
    label: pack.label,
    kind: pack.kind,
    location: pack.location,
    pack,
    requestedLod,
    achievedLod,
    lodCap,
    lodLabel: lodInfo?.label ?? "unknown",
    lodDescription: lodInfo?.description ?? null,
    limitingComponents,
    headline: pack.headline ?? {},
    complexity: pack.complexity ?? null,
    components,
    byCategory,
    evidenceTierMix,
    totals: {
      massKg: round(totals.massKg, 3),
      massRangeKg: [round(totals.massRangeKg[0], 3), round(totals.massRangeKg[1], 3)],
      volumeM3: round(totals.volumeM3, 3),
      costUSD: round(totals.costUSD, 3),
      carbonKg: round(totals.carbonKg, 3),
    },
    dataQuality: {
      score: round(dataQualityScore, 4),
      grade,
      documentedMassKg: round(documentedMassKg, 3),
      verifiedMassKg: round(verifiedMassKg, 3),
      estimatedMassKg: round(estimatedMassKg, 3),
      documentedMassFraction: round(documentedMassFraction, 4),
      verifiedMassFraction: round(verifiedMassFraction, 4),
      estimatedMassFraction: round(estimatedMassFraction, 4),
      provenanceCoverage: round(provenanceCoverage, 4),
      weightedUncertainty: round(uncertainty, 4),
      massRangePct: round(massRangePct, 4),
      exactComponents: exactCount,
      componentLines: components.length,
    },
    fairness: {
      exactCountsClaimed: exactCount === components.length && verifiedMassFraction === 1,
      rangesReported: components.some((c) => !c.exactCount),
      uncertaintyReported: true,
      statement: "No component-level exactness is claimed beyond the recorded evidence tier; derived and estimated quantities stay ranges.",
    },
    warnings,
    hardLimit: TWIN_HARD_LIMIT,
    verifiedDataUsed: overrides.length > 0,
    statement: "Built at LOD " + achievedLod + " (" + (lodInfo?.label ?? "unknown") + ") from "
      + (overrides.length ? overrides.length + " verified override(s) and " : "")
      + components.length + " component line(s); " + warnings.length + " fairness warning(s).",
  };
  twin.checks = checkDigitalTwin(twin);
  return twin;
}

export function checkDigitalTwin(twin) {
  const failures = [];
  const checks = {};
  const comps = twin.components ?? [];

  checks.lodWithinRequest = twin.achievedLod <= twin.requestedLod;
  if (!checks.lodWithinRequest) failures.push("achieved LOD exceeds requested LOD");
  checks.lodWithinCap = twin.achievedLod <= twin.lodCap;
  if (!checks.lodWithinCap) failures.push("achieved LOD exceeds evidence cap");
  checks.componentsPresent = comps.length > 0;
  if (!checks.componentsPresent) failures.push("twin has no components");
  checks.positiveMass = Number.isFinite(twin.totals?.massKg) && twin.totals.massKg > 0;
  if (!checks.positiveMass) failures.push("total mass is not positive/finite");
  checks.massRangeContainsMid = !!twin.totals
    && twin.totals.massRangeKg[0] <= twin.totals.massKg
    && twin.totals.massKg <= twin.totals.massRangeKg[1];
  if (!checks.massRangeContainsMid) failures.push("mass range does not contain the midpoint");
  checks.componentLodCaps = comps.every((c) => c.achievedLod <= c.maxLod);
  if (!checks.componentLodCaps) failures.push("a component exceeds its own LOD cap");
  checks.componentMass = comps.every((c) => Number.isFinite(c.massKg) && c.massKg > 0);
  if (!checks.componentMass) failures.push("a component has non-positive/non-finite mass");
  checks.fairPrecision = !(twin.fairness?.exactCountsClaimed && (twin.dataQuality?.estimatedMassFraction ?? 0) > 0);
  if (!checks.fairPrecision) failures.push("exact counts claimed while estimate-tier mass remains");
  checks.lod500Guard = twin.achievedLod !== 500
    || comps.every((c) => c.evidenceTier === "as-built-verified" && c.verifiedData);
  if (!checks.lod500Guard) failures.push("LOD 500 claimed without as-built verified data for every component");
  checks.provenancePresent = (twin.dataQuality?.provenanceCoverage ?? 0) > 0;
  if (!checks.provenancePresent) failures.push("no component has provenance");

  return {
    ok: failures.length === 0,
    checks,
    failures,
    warnings: twin.warnings ?? [],
    hardLimit: TWIN_HARD_LIMIT,
  };
}

export function twinReport(twin) {
  return {
    id: twin.id,
    label: twin.label,
    kind: twin.kind,
    requestedLod: twin.requestedLod,
    achievedLod: twin.achievedLod,
    lodCap: twin.lodCap,
    lodLabel: twin.lodLabel,
    components: twin.components.length,
    exactComponents: twin.dataQuality.exactComponents,
    massTonnes: round(twin.totals.massKg / 1000, 1),
    massRangeTonnes: [round(twin.totals.massRangeKg[0] / 1000, 1), round(twin.totals.massRangeKg[1] / 1000, 1)],
    costMUSD: round(twin.totals.costUSD / 1e6, 1),
    carbonTonnes: round(twin.totals.carbonKg / 1000, 1),
    categories: Object.fromEntries(Object.entries(twin.byCategory).map(([k, v]) => [k, round(v.massKg / 1000, 1)])),
    dataQuality: twin.dataQuality,
    limitingComponents: twin.limitingComponents.slice(0, 8),
    warnings: twin.warnings,
    checks: twin.checks,
    hardLimit: twin.hardLimit,
    statement: twin.statement,
  };
}

// ---------------------------------------------------------------------------
// Cross-asset component reuse
// ---------------------------------------------------------------------------

const REUSE_LOSS = Object.freeze({
  "direct-reuse": 0.02,
  remanufacture: 0.08,
  recycle: 0.15,
  none: 1,
});

const REUSE_CARBON_FACTOR_KG_PER_KG = Object.freeze({
  ferrous: 1.85,
  nonferrous: 8.2,
  concrete: 0.12,
  composite: 2.5,
  mechanical: 2.0,
  none: 0,
});

function asTwin(value, opts = {}) {
  return typeof value === "string" ? buildDigitalTwin(value, { lod: opts.lod ?? 300 }) : value;
}

/**
 * Plan how components/materials from one twin could feed another. This is a
 * material-recovery plan, not a claim of structural equivalence: cutting,
 * welding, remanufacturing and recycling require re-engineering and
 * certification, so `engineeringEquivalence` is true only for direct reuse of
 * identical, fabrication/as-built-verified components.
 */
export function reusePlan(source, target, opts = {}) {
  const src = asTwin(source, opts);
  const dst = asTwin(target, opts);
  const targetDemand = new Map();
  for (const c of dst.components) {
    if (c.reuseClass === "none") continue;
    if (!targetDemand.has(c.reuseClass)) targetDemand.set(c.reuseClass, []);
    targetDemand.get(c.reuseClass).push({ component: c, remainingKg: c.massKg });
  }

  const matches = [];
  let matchedSourceMassKg = 0;
  let recoveredMassKg = 0;
  let carbonSavedKg = 0;
  const sourceSorted = [...src.components].sort((a, b) => b.massKg - a.massKg);
  for (const s of sourceSorted) {
    if (s.reuseClass === "none") continue;
    const demands = targetDemand.get(s.reuseClass) ?? [];
    let remainingSource = s.massKg;
    for (const d of demands) {
      if (remainingSource <= 0) break;
      if (d.remainingKg <= 0) continue;
      const allocated = Math.min(remainingSource, d.remainingKg);
      const samePart = s.componentId === d.component.componentId;
      const materialClass = s.reuseClass !== "mechanical";
      // Mechanical assemblies are not interchangeable scrap: only the same
      // component identity can feed a mechanical remanufacture path.
      if (!materialClass && !samePart) continue;
      const mode = samePart && s.achievedLod >= 400 && d.component.achievedLod >= 400
        ? "direct-reuse"
        : (materialClass ? "recycle" : "remanufacture");
      const loss = REUSE_LOSS[mode];
      const recovered = allocated * (1 - loss);
      const saved = recovered * (REUSE_CARBON_FACTOR_KG_PER_KG[s.reuseClass] ?? 0);
      matches.push({
        sourceComponent: s.componentId,
        targetComponent: d.component.componentId,
        reuseClass: s.reuseClass,
        mode,
        allocatedMassKg: round(allocated, 3),
        recoveredMassKg: round(recovered, 3),
        lossMassKg: round(allocated - recovered, 3),
        carbonSavedKg: round(saved, 3),
      });
      d.remainingKg -= allocated;
      remainingSource -= allocated;
      matchedSourceMassKg += allocated;
      recoveredMassKg += recovered;
      carbonSavedKg += saved;
    }
  }

  const unmatchedSourceMassKg = src.components
    .filter((c) => c.reuseClass !== "none")
    .reduce((sum, c) => sum + c.massKg, 0) - matchedSourceMassKg;
  const unmatchedTargetDemandKg = [...targetDemand.values()]
    .flat()
    .reduce((sum, d) => sum + Math.max(0, d.remainingKg), 0);
  const engineeringEquivalence = matches.length > 0 && matches.every((m) => m.mode === "direct-reuse")
    && src.achievedLod >= 400 && dst.achievedLod >= 400;

  return {
    sourceId: src.id,
    targetId: dst.id,
    sourceLod: src.achievedLod,
    targetLod: dst.achievedLod,
    matches,
    matchedSourceMassKg: round(matchedSourceMassKg, 3),
    recoveredMassKg: round(recoveredMassKg, 3),
    recoveredMassTonnes: round(recoveredMassKg / 1000, 1),
    carbonSavedKg: round(carbonSavedKg, 3),
    carbonSavedTonnes: round(carbonSavedKg / 1000, 1),
    unmatchedSourceMassKg: round(unmatchedSourceMassKg, 3),
    unmatchedTargetDemandKg: round(unmatchedTargetDemandKg, 3),
    engineeringEquivalence,
    note: "Material recovery is not structural equivalence. Cutting, welding, remanufacturing and recycling require re-engineering, testing and certification.",
    summary: matches.length
      ? "Recovered " + round(recoveredMassKg / 1000, 1) + " t from " + src.label + " toward " + dst.label
        + " (" + round(carbonSavedKg / 1000, 1) + " t CO2e avoided); engineering equivalence: "
        + (engineeringEquivalence ? "yes" : "no")
      : "No compatible component/material classes matched between the two twins.",
  };
}

export function compareTwins(a, b, opts = {}) {
  const ta = asTwin(a, opts);
  const tb = asTwin(b, opts);
  const ra = twinReport(ta);
  const rb = twinReport(tb);
  const idsA = new Set(ta.components.map((c) => c.componentId));
  const idsB = new Set(tb.components.map((c) => c.componentId));
  const shared = [...idsA].filter((id) => idsB.has(id));
  return {
    a: ra,
    b: rb,
    delta: {
      massTonnes: round(rb.massTonnes - ra.massTonnes, 1),
      costMUSD: round(rb.costMUSD - ra.costMUSD, 1),
      carbonTonnes: round(rb.carbonTonnes - ra.carbonTonnes, 1),
      achievedLod: rb.achievedLod - ra.achievedLod,
    },
    sharedComponents: shared,
    note: "Comparison is valid only within the reported evidence tiers; it is not a like-for-like certification.",
  };
}

// ---------------------------------------------------------------------------
// SVG evidence
// ---------------------------------------------------------------------------

function schematic(twin) {
  if (twin.kind === "ship") {
    return [
      `<path d="M40 300 L70 340 L250 340 L280 300 L250 280 L70 280 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>`,
      `<rect x="105" y="235" width="90" height="45" rx="4" fill="#bae6fd" stroke="#0f172a"/>`,
      `<rect x="120" y="255" width="16" height="16" fill="#0f172a"/><rect x="145" y="255" width="16" height="16" fill="#0f172a"/><rect x="170" y="255" width="16" height="16" fill="#0f172a"/>`,
      `<text x="40" y="370" font-size="11" fill="#475569">hull / deck schematic</text>`,
    ].join("");
  }
  if (twin.kind === "nuclear") {
    return [
      `<rect x="70" y="205" width="130" height="120" rx="6" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>`,
      `<path d="M70 205 Q135 135 200 205" fill="#bae6fd" stroke="#0f172a" stroke-width="2"/>`,
      `<path d="M225 325 L245 205 L285 205 L305 325 Z" fill="#f1f5f9" stroke="#0f172a" stroke-width="2"/>`,
      `<rect x="110" y="235" width="50" height="90" rx="4" fill="#94a3b8" stroke="#0f172a"/>`,
      `<text x="70" y="370" font-size="11" fill="#475569">containment / turbine schematic</text>`,
    ].join("");
  }
  if (twin.kind === "algorithmic") {
    const rings = [];
    for (let i = 0; i < 8; i++) {
      const r = 28 + i * 12;
      rings.push(`<circle cx="170" cy="270" r="${r}" fill="none" stroke="#0f172a" stroke-opacity="${0.55 - i * 0.05}" stroke-width="1.5"/>`);
    }
    return rings.join("") + `<text x="40" y="370" font-size="11" fill="#475569">algorithmic surface schematic</text>`;
  }
  const h = 190;
  return [
    `<rect x="100" y="${340 - h}" width="80" height="${h}" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>`,
    ...Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="${340 - h + (i + 1) * (h / 13)}" x2="180" y2="${340 - h + (i + 1) * (h / 13)}" stroke="#94a3b8" stroke-width="1"/>`),
    `<text x="40" y="370" font-size="11" fill="#475569">massing / elevation schematic</text>`,
  ].join("");
}

export function renderTwinSvg(twin) {
  const w = 1000;
  const h = 620;
  const cats = Object.entries(twin.byCategory)
    .sort((a, b) => b[1].massKg - a[1].massKg)
    .slice(0, 8);
  const maxMass = Math.max(1, ...cats.map(([, v]) => v.massKg));
  const catBars = [];
  cats.forEach(([name, v], i) => {
    const y = 150 + i * 38;
    const bw = Math.round((v.massKg / maxMass) * 200);
    catBars.push(`<text x="360" y="${y + 14}" font-size="12" fill="#334155">${escapeXml(name)}</text>`);
    catBars.push(`<rect x="440" y="${y}" width="210" height="18" rx="3" fill="#e2e8f0"/>`);
    catBars.push(`<rect x="440" y="${y}" width="${bw}" height="18" rx="3" fill="#0ea5e9"/>`);
    catBars.push(`<text x="${448 + bw}" y="${y + 14}" font-size="11" fill="#0f172a">${round(v.massKg / 1000, 1)} t</text>`);
  });

  const lodRows = [];
  for (const level of LOD_LEVELS) {
    const active = level.level === twin.achievedLod;
    const y = 160 + LOD_LEVELS.indexOf(level) * 36;
    lodRows.push(`<circle cx="690" cy="${y}" r="7" fill="${active ? "#16a34a" : "#cbd5e1"}"/>`);
    lodRows.push(`<text x="706" y="${y + 5}" font-size="12" fill="${active ? "#166534" : "#475569"}" font-weight="${active ? 700 : 400}">LOD ${level.level} - ${escapeXml(level.label)}</text>`);
  }

  const q = twin.dataQuality;
  const qualityBars = [
    ["documented mass", q.documentedMassFraction],
    ["verified mass", q.verifiedMassFraction],
    ["estimated mass", q.estimatedMassFraction],
    ["provenance", q.provenanceCoverage],
  ];
  const qBars = [];
  qualityBars.forEach(([label, value], i) => {
    const y = 410 + i * 26;
    const bw = Math.round(clamp(value, 0, 1) * 210);
    qBars.push(`<text x="360" y="${y + 12}" font-size="11" fill="#334155">${escapeXml(label)}</text>`);
    qBars.push(`<rect x="470" y="${y}" width="210" height="14" rx="3" fill="#e2e8f0"/>`);
    qBars.push(`<rect x="470" y="${y}" width="${bw}" height="14" rx="3" fill="${label === "estimated mass" ? "#f59e0b" : "#0ea5e9"}"/>`);
    qBars.push(`<text x="${480 + bw}" y="${y + 11}" font-size="10" fill="#0f172a">${round(value * 100, 1)}%</text>`);
  });

  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="#ffffff"/>`,
    `<text x="28" y="34" font-size="20" font-weight="700" fill="#0f172a">Infinity A+ - Digital Twin / BIM Evidence</text>`,
    `<text x="28" y="58" font-size="12" fill="#475569">${escapeXml(twin.label)} - ${escapeXml(twin.kind)} - requested LOD ${twin.requestedLod} / achieved LOD ${twin.achievedLod} (${escapeXml(twin.lodLabel)})</text>`,
    `<text x="28" y="78" font-size="11" fill="#64748b">${escapeXml(twin.statement)}</text>`,
    schematic(twin),
    `<text x="360" y="110" font-size="13" font-weight="600" fill="#0f172a">Mass by category (tonnes)</text>`,
    ...catBars,
    `<text x="680" y="110" font-size="13" font-weight="600" fill="#0f172a">Level of Development ladder</text>`,
    ...lodRows,
    `<text x="680" y="390" font-size="13" font-weight="600" fill="#0f172a">Data quality</text>`,
    `<text x="680" y="410" font-size="12" fill="#334155">grade ${escapeXml(q.grade)} - score ${round(q.score * 100, 1)}%</text>`,
    ...qBars,
    `<line x1="28" y1="520" x2="972" y2="520" stroke="#cbd5e1"/>`,
    `<text x="28" y="544" font-size="12" fill="#0f172a">Total mass ${round(twin.totals.massKg / 1000, 1)} t (range ${round(twin.totals.massRangeKg[0] / 1000, 1)}-${round(twin.totals.massRangeKg[1] / 1000, 1)} t) - cost $${round(twin.totals.costUSD / 1e6, 1)}M - carbon ${round(twin.totals.carbonKg / 1000, 1)} t CO2e</text>`,
    `<text x="28" y="564" font-size="11" fill="#475569">${escapeXml(twin.hardLimit)}</text>`,
    `<text x="28" y="584" font-size="11" fill="#475569">Fairness: ${escapeXml(twin.fairness.statement)}</text>`,
    `<text x="28" y="604" font-size="10" fill="#64748b">LOD is capped by evidence; public facts do not become a LOD 500 BIM by assertion.</text>`,
    `</svg>`,
  ];
  return lines.join("\n");
}

export default {
  LOD_LEVELS, LOD_BY_LEVEL, EVIDENCE_TIERS, EVIDENCE_ORDER, FAIRNESS_RULES,
  TWIN_HARD_LIMIT, COMPONENT_LIBRARY, DIGITAL_TWIN_PACKS, listTwinPacks, getTwinPack,
  buildDigitalTwin, checkDigitalTwin, twinReport, reusePlan, compareTwins, renderTwinSvg,
};
