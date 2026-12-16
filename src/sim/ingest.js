// Simulation Phase — multi-modal data ingestion
// ----------------------------------------------------------------------------
// Before any molecule is generated or docked, the Æ ingests the evidence
// around the problem. Sources are NOT flattened into a single undifferentiated
// soup: every record keeps its modality, provenance (institution/source),
// species, assay conditions, reliability tier and uncertainty. Anything without
// provenance is kept but marked unverified and down-weighted. Contradictions
// between records are surfaced, not averaged away.

export const MODALITIES = [
  "literature",
  "surveyed-thought",
  "clinical-history",
  "target-structure",
  "pathogen-kinetics",
  "chemogenomics",
  "assay",
  "pharmacokinetics",
  "safety",
  "field",
  "wetlab",
  "materials-characterization",
  "patent",
];

const MODALITY_WEIGHT = {
  "target-structure": 1.0,
  "chemogenomics": 1.0,
  "pharmacokinetics": 0.96,
  "assay": 0.94,
  "safety": 0.94,
  "materials-characterization": 0.96,
  "pathogen-kinetics": 0.92,
  "clinical-history": 0.86,
  "surveyed-thought": 0.8,
  literature: 0.86,
  patent: 0.82,
  field: 0.84,
  wetlab: 1.0,
};

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function asSource(src) {
  if (!src) return { institution: "unattributed", type: "unknown", id: null };
  if (typeof src === "string") return { institution: src, type: "provided", id: null };
  return {
    institution: src.institution ?? src.name ?? "unattributed",
    type: src.type ?? "provided",
    id: src.id ?? null,
    url: src.url ?? null,
  };
}

function normalizeRecord(rec, domain, index, origin) {
  const modality = MODALITIES.includes(rec.modality) ? rec.modality : "literature";
  const source = asSource(rec.source);
  const hasProvenance = source.institution !== "unattributed" && source.institution !== "";
  const reliabilityRaw = typeof rec.reliability === "number" ? rec.reliability : hasProvenance ? 0.75 : 0.25;
  const reliability = clamp(reliabilityRaw, 0, 1);
  const species = rec.species ?? rec.host ?? domain.host?.species ?? null;
  const uncertainty = typeof rec.uncertainty === "number" ? clamp(rec.uncertainty, 0, 1) : +(1 - reliability).toFixed(3);
  return {
    id: rec.id ?? `${origin}-${modality}-${index}`,
    modality,
    origin,
    source,
    hasProvenance,
    verified: rec.verified ?? hasProvenance,
    species,
    assay: rec.assay ?? null,
    conditions: rec.conditions ?? null,
    claim: rec.claim ?? rec.thought ?? rec.value ?? "",
    key: rec.key ?? null,
    value: rec.value ?? null,
    unit: rec.unit ?? null,
    reliability,
    uncertainty,
    weight: +(modalityWeight(modality) * reliability).toFixed(4),
  };
}

export function modalityWeight(modality) {
  return MODALITY_WEIGHT[modality] ?? 0.75;
}

/**
 * Ingest multi-modal evidence for a domain / problem.
 *
 * @param {object} opts
 * @param {object} [opts.problem]  surveyed problem (thoughts, timeline, history)
 * @param {object} [opts.domain]   domain pack
 * @param {Array}  [opts.data]     caller-supplied records (any modality)
 * @param {Array}  [opts.wetLabHistory] results returned by the wet lab
 */
export function ingestMultiModal({ problem = {}, domain, data = [], wetLabHistory = [] } = {}) {
  if (!domain) throw new Error("ingestMultiModal requires a domain pack");
  const records = [];

  // 1. Surveyed human/AI thoughts + recorded history & treatment timeline.
  for (const [i, t] of (problem.thoughts ?? []).entries()) {
    records.push(normalizeRecord({
      id: "src-" + (t.id ?? i),
      modality: "surveyed-thought",
      source: { institution: "Surveyed human/AI thought base", type: "recorded-knowledge" },
      species: domain.host?.species,
      claim: `${t.thread ?? "thought"}: ${t.thought ?? ""}${t.gap ? " | gap: " + t.gap : ""}`,
      key: t.id ? "thought:" + t.id : null,
      reliability: 0.82,
    }, domain, i, "builtin"));
  }
  for (const [i, h] of (problem.history ?? []).entries()) {
    records.push(normalizeRecord({
      id: "hist-" + i,
      modality: "clinical-history",
      source: { institution: "Historical record (surveyed base)", type: "history" },
      species: domain.host?.species,
      claim: `${h.era}: ${h.milestone}`,
      reliability: 0.85,
    }, domain, i, "builtin"));
  }
  for (const [i, t] of (problem.treatmentTimeline ?? []).entries()) {
    records.push(normalizeRecord({
      id: "timeline-" + i,
      modality: "clinical-history",
      source: { institution: "Treatment timeline (surveyed base)", type: "history" },
      species: domain.host?.species,
      claim: `${t.era} — ${t.compound}: ${t.note}`,
      reliability: 0.84,
    }, domain, i, "builtin"));
  }

  // 2. Curated domain priors (clearly labelled as priors, not measured facts).
  records.push(normalizeRecord({
    id: `prior-target-${domain.defaultTarget}`,
    modality: domain.kind === "materials" ? "materials-characterization" : "target-structure",
    source: { institution: "Infinity Æ curated domain prior (mechanistic model)", type: "prior" },
    species: domain.pathogen?.name ?? domain.host?.species,
    claim: `Target profile for ${domain.defaultTarget}: pocket/interface geometry, druggability and illustrative mutant/stress panel.`,
    key: "target-profile",
    value: { target: domain.defaultTarget, pocket: domain.targets?.[domain.defaultTarget]?.pocket ?? null },
    reliability: 0.78,
  }, domain, 0, "domain-prior"));
  records.push(normalizeRecord({
    id: "prior-kinetics",
    modality: "pathogen-kinetics",
    source: { institution: "Infinity Æ curated domain prior (kinetic model)", type: "prior" },
    species: domain.pathogen?.name,
    claim: `${domain.pathogen?.name}: doubling ${domain.parasite?.doublingHours} h, growth ${(domain.parasite?.growthPerHour ?? 0).toFixed(4)}/h, resistance mutant fraction ${domain.parasite?.mutantFraction}.`,
    key: "pathogen-kinetics",
    value: { growthPerHour: domain.parasite?.growthPerHour, doublingHours: domain.parasite?.doublingHours },
    reliability: 0.76,
  }, domain, 1, "domain-prior"));
  records.push(normalizeRecord({
    id: "prior-chemogenomics",
    modality: "chemogenomics",
    source: { institution: "Infinity Æ curated chemical library prior", type: "prior" },
    species: domain.host?.species,
    claim: `Reference chemical library for ${domain.shortLabel}: ${(domain.referencePartnerIds ?? []).join(", ") || "domain chemistries"}.`,
    key: "reference-library",
    value: { partners: domain.referencePartnerIds ?? [] },
    reliability: 0.8,
  }, domain, 2, "domain-prior"));
  records.push(normalizeRecord({
    id: "prior-physiology",
    modality: "pharmacokinetics",
    source: { institution: "Infinity Æ curated species-physiology prior", type: "prior" },
    species: domain.host?.species,
    claim: `${domain.host?.commonName} physiology: ${domain.speciesAdmet?.metabolicRoute}; reference weight ${domain.speciesAdmet?.referenceWeightKg} kg.`,
    key: "species-physiology",
    value: { weightKg: domain.speciesAdmet?.referenceWeightKg, route: domain.speciesAdmet?.metabolicRoute },
    reliability: 0.78,
  }, domain, 3, "domain-prior"));
  records.push(normalizeRecord({
    id: "prior-assays",
    modality: "assay",
    source: { institution: "Infinity Æ curated wet-lab assay panel", type: "prior" },
    species: domain.host?.species,
    claim: `${domain.assays?.length ?? 0} validation assays available: ${(domain.assays ?? []).map((a) => a.name).join("; ")}.`,
    key: "assay-panel",
    value: { assays: (domain.assays ?? []).map((a) => a.id) },
    reliability: 0.8,
  }, domain, 4, "domain-prior"));

  // 3. Caller-supplied multi-modal data.
  const supplied = Array.isArray(data) ? data : data ? [data] : [];
  for (const [i, rec] of supplied.entries()) {
    records.push(normalizeRecord(rec, domain, i, "provided"));
  }

  // 4. Wet-lab results ingested in earlier closed-loop rounds.
  for (const [i, w] of (wetLabHistory ?? []).entries()) {
    records.push(normalizeRecord({
      id: "wetlab-" + i,
      modality: "wetlab",
      source: w.source ?? { institution: "Wet-lab feedback", type: "wetlab" },
      species: w.species ?? domain.host?.species,
      assay: w.assay ?? null,
      conditions: w.conditions ?? null,
      claim: `${w.candidateId ?? w.compoundId ?? "candidate"} ${w.endpoint ?? w.assay ?? "readout"} = ${w.value}${w.unit ? " " + w.unit : ""}`,
      key: w.candidateId ? `wetlab:${w.candidateId}:${w.endpoint ?? w.assay ?? "endpoint"}` : null,
      value: w.value ?? null,
      reliability: w.reliability ?? 0.97,
      verified: true,
    }, domain, i, "wetlab"));
  }

  // ---- summarize by modality ------------------------------------------------
  const byModality = {};
  for (const r of records) {
    const b = (byModality[r.modality] ??= { count: 0, weightSum: 0, reliabilitySum: 0 });
    b.count++;
    b.weightSum += r.weight;
    b.reliabilitySum += r.reliability;
  }
  for (const k of Object.keys(byModality)) {
    byModality[k] = {
      count: byModality[k].count,
      meanReliability: +(byModality[k].reliabilitySum / byModality[k].count).toFixed(3),
      totalWeight: +byModality[k].weightSum.toFixed(3),
    };
  }

  // ---- conflict detection (same key, disagreeing values) --------------------
  const conflicts = [];
  const seen = new Map();
  for (const r of records) {
    if (!r.key || r.value === null || r.value === undefined) continue;
    const sig = JSON.stringify(r.value);
    if (seen.has(r.key) && seen.get(r.key).sig !== sig) {
      conflicts.push({
        key: r.key, keptA: seen.get(r.key).id, conflictingB: r.id,
        note: "values disagree — both preserved; resolve with a decisive wet-lab or field measurement",
      });
    } else if (!seen.has(r.key)) {
      seen.set(r.key, { sig, id: r.id });
    }
  }

  // ---- coverage / gaps ------------------------------------------------------
  const modalitiesPresent = Object.keys(byModality);
  const coverage = +(modalitiesPresent.length / MODALITIES.length).toFixed(3);
  const missing = MODALITIES.filter((m) => !modalitiesPresent.includes(m));
  const gaps = [];
  if (!byModality["wetlab"]?.count) gaps.push("no direct wet-lab results yet — predictions are prospective and must be tested");
  if (!byModality["pharmacokinetics"]?.count || (byModality["pharmacokinetics"]?.count ?? 0) < 2) {
    gaps.push("measured PK data are thin; PK parameters rely on ADMET priors until assayed");
  }
  if (!byModality["safety"]?.count) gaps.push("no measured safety/toxicity records supplied; toxicity is prediction only");
  if (!byModality["assay"]?.count) gaps.push("no measured assay data supplied");
  if (conflicts.length) gaps.push(`${conflicts.length} direct contradiction(s) require resolution`);

  const reliabilityValues = records.map((r) => r.reliability);
  const meanReliability = reliabilityValues.reduce((a, b) => a + b, 0) / Math.max(1, reliabilityValues.length);
  const unverified = records.filter((r) => !r.verified).length;
  const provenanceSources = [...new Set(records.map((r) => r.source.institution))];

  return {
    modalityCount: modalitiesPresent.length,
    modalitiesPresent,
    missingModalities: missing,
    counts: {
      total: records.length,
      builtin: records.filter((r) => r.origin === "builtin").length,
      domainPrior: records.filter((r) => r.origin === "domain-prior").length,
      provided: records.filter((r) => r.origin === "provided").length,
      wetlab: records.filter((r) => r.origin === "wetlab").length,
    },
    byModality,
    quality: {
      meanReliability: +meanReliability.toFixed(3),
      coverage,
      unverifiedCount: unverified,
      conflictCount: conflicts.length,
    },
    provenanceSources,
    conflicts,
    gaps,
    records,
  };
}

/** Compact summary safe to keep in simulation results (no full record list). */
export function summarizeIngest(ingested) {
  return {
    modalityCount: ingested.modalityCount,
    modalitiesPresent: ingested.modalitiesPresent,
    missingModalities: ingested.missingModalities,
    counts: ingested.counts,
    byModality: ingested.byModality,
    quality: ingested.quality,
    provenanceSources: ingested.provenanceSources,
    conflicts: ingested.conflicts,
    gaps: ingested.gaps,
  };
}

export default { MODALITIES, modalityWeight, ingestMultiModal, summarizeIngest };
