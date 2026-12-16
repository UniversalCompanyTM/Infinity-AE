// Simulation Phase — ADMET prediction, PK/PD, dosing simulation, parasite
// clearance dynamics and combination-therapy modelling.
// ----------------------------------------------------------------------------
// All predictions are explicit, deterministic surrogate models with declared
// uncertainty and applicability-domain limits. They are not measured values.
// The PK model is a transparent one-compartment first-order absorption /
// elimination system with dosing schedules and a Hill-effect parasite-kill
// model (sensitive + resistant sub-populations). Calibration factors learned
// from wet-lab feedback scale exposure, efficacy and toxicity predictions.

import { mulberry32 } from "../rng.js";

function clamp(x, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, x));
}
function clamp01(x) {
  return clamp(x, 0, 1);
}
function round(x, n = 3) {
  const f = 10 ** n;
  return Math.round(x * f) / f;
}
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}
function noiseFor(seedStr) {
  const rng = mulberry32((hashString(seedStr) || 1) >>> 0);
  return (rng() - 0.5) * 2; // -1..1
}

// ===========================================================================
// 1. ADMET PREDICTION
// ===========================================================================

const GENOTOX_GROUPS = new Set(["epoxide", "michael-acceptor", "nitro-aromatic", "hydrazine", "aldehyde"]);

/**
 * Predict Absorption, Distribution, Metabolism, Excretion and Toxicity.
 * The returned object has uniform numeric fields, uncertainties, an
 * applicability-domain check, and domain-specific extras (plant uptake, food
 * residue, electrolyte interface stability).
 */
export function predictADMET(molecule, domain, { seed = 0, calibration = {} } = {}) {
  const d = molecule.descriptors;
  const sp = domain.speciesAdmet ?? {};
  const groups = new Set(molecule.functionalGroups ?? d.reactiveGroups ?? []);
  const n1 = noiseFor(`${molecule.id}:admet:a:${seed}`);
  const n2 = noiseFor(`${molecule.id}:admet:m:${seed}`);
  const n3 = noiseFor(`${molecule.id}:admet:t:${seed}`);
  const toxCal = clamp(calibration?.toxicity ?? 1, 0.5, 1.9);

  // ---- Applicability domain (outside it -> lower confidence) ---------------
  const inDomain = d.mw >= 120 && d.mw <= 650 && d.logP >= -1.5 && d.logP <= 5.8
    && d.tpsa >= 10 && d.tpsa <= 165 && d.hbd <= 5 && d.hba <= 12;
  const domainReasons = [];
  if (d.mw > 650) domainReasons.push("MW > 650 Da");
  if (d.mw < 120) domainReasons.push("MW < 120 Da");
  if (d.logP > 5.8) domainReasons.push("logP > 5.8");
  if (d.logP < -1.5) domainReasons.push("logP < -1.5");
  if (d.tpsa > 165) domainReasons.push("TPSA > 165 A^2");
  if (d.tpsa < 10) domainReasons.push("TPSA < 10 A^2");
  const conf = inDomain ? 0.82 : 0.56;

  // ---- Absorption / uptake --------------------------------------------------
  const sizePenalty = clamp01((d.mw - 350) / 420);
  const psaPenalty = clamp01((d.tpsa - 90) / 80);
  const lipoFit = clamp01(1 - Math.abs(d.logP - 2.3) / 3.2);
  const permeability = clamp01(0.25 + 0.55 * lipoFit - 0.22 * psaPenalty - 0.08 * d.hbd - 0.06 * Math.max(0, d.rotBonds - 8));
  const effluxRisk = clamp01(0.05 + sizePenalty * 0.45 + psaPenalty * 0.35 + (groups.has("nitro-aromatic") ? 0.06 : 0));
  const solubility = clamp01(
    0.92 - Math.max(0, d.logP - 2.5) * 0.14 - sizePenalty * 0.15
    + Math.max(0, 3 - d.logP) * 0.05 - d.tpsa / 900 + n1 * 0.02
  );
  const fractionAbsorbed = clamp01(permeability * 0.9 + solubility * 0.1 - effluxRisk * 0.16 + n1 * 0.025);
  const firstPassFraction = clamp01(
    0.18 + (1 - lipoFit) * 0.15 + Math.max(0, d.logP - 3.5) * 0.12
    + (groups.has("ester-prodrug") ? 0.18 : 0) + n1 * 0.02
  );
  const oralBioavailability = clamp01(
    fractionAbsorbed * (1 - firstPassFraction * 0.5) * (sp.absorptionMultiplier ?? 1) + n1 * 0.02
  );

  // ---- Distribution ---------------------------------------------------------
  const volumeDistributionLkg = clamp(
    0.55 + Math.max(0, d.logP - 0.3) * 1.25 + (1 - clamp01(d.tpsa / 120)) * 0.5 - d.hbd * 0.05 + n2 * 0.08,
    0.4, 11
  );
  const plasmaProteinBinding = clamp01(0.35 + clamp01(d.logP / 5.5) * 0.55 + d.aromaticRings * 0.015 + n2 * 0.02);
  const bbbPenetration = clamp01((d.logP - 1) * 0.18 - (d.tpsa - 50) * 0.011 - d.hbd * 0.05 + 0.25);
  const tissueDistribution = clamp01(0.3 + volumeDistributionLkg / 12 - plasmaProteinBinding * 0.15);

  // ---- Metabolism -----------------------------------------------------------
  const metabolicStability = clamp01(
    0.9 - Math.max(0, d.logP - 3.5) * 0.12 - (groups.has("ester-prodrug") ? 0.2 : 0)
    - (groups.has("aldehyde") ? 0.18 : 0) - (groups.has("epoxide") ? 0.12 : 0) + n2 * 0.03
  );
  const cyp3A4Inhibition = clamp01(
    sigmoid((d.logP - 2.8) * 0.9 + d.aromaticRings * 0.25 + d.hba * 0.06) * 0.85 + n2 * 0.03
  );
  const cyp2D6Inhibition = clamp01(
    sigmoid((d.logP - 2.2) * 0.8 + (groups.has("tertiary-amine") ? 0.8 : 0) + d.hbd * 0.1) * 0.7 + n2 * 0.03
  );
  const reactiveMetaboliteRisk = clamp01(
    (groups.has("nitro-aromatic") ? 0.28 : 0) + (groups.has("hydrazine") ? 0.24 : 0)
    + (groups.has("epoxide") ? 0.22 : 0) + (groups.has("michael-acceptor") ? 0.2 : 0)
    + (groups.has("aldehyde") ? 0.18 : 0) + (groups.has("acyl-halide") ? 0.3 : 0)
    + (groups.has("unprotected-peroxide") ? 0.32 : 0) + 0.03 + Math.max(0, d.logP - 4.5) * 0.06
  );
  const clearanceBase = clamp(
    4 + (d.hbd + d.hba) * 1.15 + Math.max(0, d.logP - 2.5) * 3.0 + sizePenalty * 8 + n2 * 1.2,
    2.5, 90
  );
  const hepaticClearanceLh = clamp(
    clearanceBase * (sp.clearanceMultiplier ?? 1) * (1 + (1 - metabolicStability) * 0.35),
    1.5, 140
  );
  const referenceWeightKg = sp.referenceWeightKg ?? 70;
  // PK scaling mass can differ from the dosing weight (e.g. foliar/electrolyte systems).
  const pkWeightKg = sp.pkWeightKg ?? referenceWeightKg;
  const halfLifeHours = clamp((Math.LN2 * volumeDistributionLkg * pkWeightKg) / hepaticClearanceLh, 0.8, 240);

  // ---- Excretion ------------------------------------------------------------
  const renalFraction = clamp01((1 - plasmaProteinBinding) * 0.5 + (1 - clamp01(d.logP / 5)) * 0.32 - sizePenalty * 0.18 + n2 * 0.03);
  const biliaryFraction = clamp01(1 - renalFraction);
  const eliminationHalfLifeH = halfLifeHours;

  // ---- Toxicity (lower is safer) -------------------------------------------
  const genotoxAlerts = [...groups].filter((g) => GENOTOX_GROUPS.has(g)).length;
  const hergLiab = clamp01(0.04 + Math.max(0, d.logP - 3.2) * 0.12 + (d.hbd === 0 ? 0.05 : 0) - d.tpsa / 900 + n3 * 0.02);
  const hepatotoxicity = clamp01(
    0.05 + Math.max(0, d.logP - 3.5) * 0.1 + reactiveMetaboliteRisk * 0.35 + sizePenalty * 0.06 + n3 * 0.02
  );
  const mutagenicity = clamp01(0.015 + genotoxAlerts * 0.24 + n3 * 0.015);
  const hemolysisG6PD = clamp01(
    0.025 + (groups.has("endoperoxide") ? 0.05 : 0) + (sp.g6pdRisk ? (d.logP > 4.2 && d.tpsa < 50 ? 0.12 : 0.02) : 0)
    + (d.hbd <= 1 && d.logP > 4 ? 0.05 : 0) + n3 * 0.02
  );
  const cytotoxicity = clamp01(0.04 + sizePenalty * 0.09 + Math.max(0, d.logP - 4) * 0.08 + reactiveMetaboliteRisk * 0.2 + n3 * 0.02);
  const ecologicalRisk = clamp01(0.05 + Math.max(0, d.logP - 3.8) * 0.13 + (sp.ecotoxicology ? (1 - solubility) * 0.06 : 0) + n3 * 0.02);
  const reproductiveRisk = clamp01(0.03 + genotoxAlerts * 0.08 + (d.mw > 500 ? 0.04 : 0) + n3 * 0.02);

  const rawOverall = clamp01(
    0.22 * hergLiab + 0.22 * hepatotoxicity + 0.16 * mutagenicity + 0.08 * hemolysisG6PD
    + 0.12 * cytotoxicity + 0.1 * ecologicalRisk + 0.1 * reproductiveRisk
  );
  const toxicityOverall = clamp01(rawOverall * toxCal);
  const flags = [];
  if (hergLiab > 0.3) flags.push("hERG/QT risk");
  if (hepatotoxicity > 0.3) flags.push("hepatotoxicity risk");
  if (mutagenicity > 0.25) flags.push("mutagenicity structural alert");
  if (reactiveMetaboliteRisk > 0.3) flags.push("reactive metabolite risk");
  if (hemolysisG6PD > 0.25) flags.push("hemolysis / G6PD risk");
  if (!inDomain) flags.push("outside applicability domain");

  // ---- Domain-specific extras ------------------------------------------------
  const hbond = clamp01(1 - Math.abs((d.hbd + d.hba) - 8) / 8);
  const extras = {};
  if (sp.plantUptake) {
    extras.plant = {
      cuticularUptake: round(clamp01(0.18 + 0.6 * lipoFit + 0.15 * (1 - psaPenalty) + n1 * 0.03), 3),
      systemicTranslocation: round(clamp01(0.15 + 0.45 * (1 - Math.abs(d.logP - 2.0) / 4) - sizePenalty * 0.25 + permeability * 0.25), 3),
      rainfastness: round(clamp01(0.4 + 0.3 * (1 - solubility * 0.7) + 0.2 * clamp01(d.logP / 4)), 3),
    };
  }
  if (sp.foodResidue) {
    extras.residue = {
      withdrawalDaysProxy: round(clamp(3 + plasmaProteinBinding * 12 + Math.max(0, d.logP - 2) * 3 + halfLifeHours / 18, 2, 60), 1),
      milkTransferRisk: round(clamp01(0.08 + plasmaProteinBinding * 0.35 + (d.mw < 300 ? 0.08 : 0)), 3),
      meatResidueRisk: round(clamp01(0.1 + plasmaProteinBinding * 0.4 + Math.max(0, d.logP - 3) * 0.08), 3),
    };
  }
  if (sp.materials) {
    extras.interface = {
      adsorptionAffinity: round(clamp01(0.2 + 0.5 * lipoFit + 0.15 * hbond + 0.1 * (1 - sizePenalty) + n2 * 0.03), 3),
      filmStability: round(clamp01(0.95 - reactiveMetaboliteRisk * 0.3 - Math.max(0, d.logP - 4) * 0.05 - (groups.has("polymerizable-alkene") ? 0.12 : 0) + n2 * 0.02), 3),
      gasEvolutionRisk: round(clamp01(0.08 + reactiveMetaboliteRisk * 0.25 + (groups.has("polymerizable-alkene") ? 0.15 : 0) + n3 * 0.02), 3),
    };
  }
  const uncertainty = round(clamp01(0.35 - 0.2 * conf + (Math.abs(d.logP - 2.5) > 3 ? 0.1 : 0)), 3);

  return {
    method: "descriptor-based ADMET surrogate with applicability domain + uncertainty (replace with measured assays / external QSAR when available)",
    applicability: { inDomain, domainReasons, confidence: conf },
    absorption: {
      fractionAbsorbed: round(fractionAbsorbed, 3),
      oralBioavailability: round(oralBioavailability, 3),
      solubility: round(solubility, 3),
      permeability: round(permeability, 3),
      effluxRisk: round(effluxRisk, 3),
      firstPassFraction: round(firstPassFraction, 3),
      uncertainty: round(clamp01(0.22 * uncertainty + 0.12), 3),
    },
    distribution: {
      volumeDistributionLkg: round(volumeDistributionLkg, 2),
      plasmaProteinBinding: round(plasmaProteinBinding, 3),
      bbbPenetration: round(bbbPenetration, 3),
      tissueDistribution: round(tissueDistribution, 3),
    },
    metabolism: {
      metabolicStability: round(metabolicStability, 3),
      hepaticClearanceLh: round(hepaticClearanceLh, 2),
      cyp3A4Inhibition: round(cyp3A4Inhibition, 3),
      cyp2D6Inhibition: round(cyp2D6Inhibition, 3),
      reactiveMetaboliteRisk: round(reactiveMetaboliteRisk, 3),
      halfLifeHours: round(halfLifeHours, 2),
      route: sp.metabolicRoute ?? "hepatic",
    },
    excretion: {
      renalFraction: round(renalFraction, 3),
      biliaryFraction: round(biliaryFraction, 3),
      eliminationHalfLifeH: round(eliminationHalfLifeH, 2),
    },
    toxicity: {
      overallRisk: round(toxicityOverall, 3),
      hergLiab: round(hergLiab * toxCal, 3),
      hepatotoxicity: round(hepatotoxicity * toxCal, 3),
      mutagenicity: round(mutagenicity * toxCal, 3),
      hemolysisG6PD: round(hemolysisG6PD * toxCal, 3),
      cytotoxicity: round(cytotoxicity * toxCal, 3),
      ecologicalRisk: round(ecologicalRisk * toxCal, 3),
      reproductiveRisk: round(reproductiveRisk * toxCal, 3),
      marginProxy: round(clamp(0.9 / (toxicityOverall + 0.05), 1, 20), 2),
      flags,
      uncertainty: round(clamp01(0.25 + genotoxAlerts * 0.12 + (inDomain ? 0 : 0.15)), 3),
    },
    extras,
    uncertainty,
    calibrationApplied: { toxicity: toxCal },
  };
}

// ===========================================================================
// 2. DOSING REGIMEN + PK SIMULATION
// ===========================================================================

/** Dosing schedule + route parameters for the target contract. */
export function buildRegimen(contract, domain) {
  const timing = contract.dosing?.timingId ?? "single-dose";
  const route = contract.dosing?.route ?? "oral-single";
  const formulation = contract.formulation?.id ?? "";
  const doseMgPerKg = contract.dosing?.doseMgPerKg ?? domain.doseMgPerKg ?? 10;
  const horizonHours = 672; // 28 days
  let scheduleHours;
  if (timing === "three-day") scheduleHours = [0, 24, 48];
  else if (timing === "seven-day") scheduleHours = [0, 24, 48, 72, 96, 120, 144];
  else scheduleHours = [0]; // single-dose, monthly, quarterly, seasonal, booster, test-treat -> model one exposure window

  const isIV = route === "single-iv" || route === "nanoparticle-iv";
  const isDepot = /depot|slow-release|implant|microsphere|biodegradable|quarterly|monthly/.test(route + " " + formulation + " " + timing);
  const isPatch = /transdermal|patch/.test(route + " " + formulation);
  const isInhaled = /inhaled|intranasal/.test(route);
  const isVectorRoute = /sugar-bait|net-coating|mosquito-release/.test(route);
  let kaPerH;
  if (isIV) kaPerH = Infinity;
  else if (isDepot) kaPerH = Math.LN2 / (14 * 24); // 14-day release half-life
  else if (isPatch) kaPerH = Math.LN2 / (24 * 2); // 2-day patch
  else if (isInhaled) kaPerH = 2.0;
  else if (isVectorRoute) kaPerH = 0.05;
  else kaPerH = 1.1; // oral absorption

  return {
    timing, route, formulation, doseMgPerKg, scheduleHours, horizonHours,
    isIV, isDepot, isPatch, isInhaled, isVectorRoute, kaPerH,
    routeClass: isIV ? "iv" : isDepot ? "depot" : isPatch ? "transdermal" : isInhaled ? "inhaled" : isVectorRoute ? "vector" : "oral",
  };
}

function routeBioavailability(admet, regimen) {
  if (regimen.isIV) return 1;
  if (regimen.isDepot) return clamp(0.72 + 0.25 * (admet.absorption.oralBioavailability ?? 0.5), 0.55, 0.97);
  if (regimen.isPatch) return clamp(0.35 + 0.45 * (admet.absorption.oralBioavailability ?? 0.5), 0.25, 0.8);
  if (regimen.isInhaled) return clamp(0.45 + 0.4 * (admet.absorption.oralBioavailability ?? 0.5), 0.3, 0.85);
  if (regimen.isVectorRoute) return clamp(0.5 + 0.3 * (admet.absorption.oralBioavailability ?? 0.5), 0.3, 0.85);
  return admet.absorption.oralBioavailability ?? 0.5;
}

/**
 * Build the free-drug concentration-time profile for a molecule + regimen.
 * Returns hourly free concentration (mg/L) over the 28-day horizon, plus
 * sampled curve for output.
 */
export function buildFreeCurve(admet, regimen, opts = {}) {
  const weightKg = opts.weightKg ?? 70;
  const exposureCal = clamp(opts.exposureCalibration ?? 1, 0.55, 1.8);
  const F = clamp(routeBioavailability(admet, regimen) * exposureCal, 0.05, 1.2);
  const Vd = admet.distribution.volumeDistributionLkg;
  const tHalf = admet.excretion.eliminationHalfLifeH;
  const ke = Math.LN2 / Math.max(0.5, tHalf);
  const ka = regimen.kaPerH;
  const doseAmountMg = regimen.doseMgPerKg * weightKg;
  const freeFraction = clamp(1 - (admet.distribution.plasmaProteinBinding ?? 0.5), 0.05, 1);
  const hourly = [];
  const horizon = regimen.horizonHours;

  for (let t = 0; t <= horizon; t++) {
    let conc = 0;
    for (const td of regimen.scheduleHours) {
      const dt = t - td;
      if (dt < 0) continue;
      if (regimen.isIV) {
        conc += (F * doseAmountMg / (Vd * weightKg)) * Math.exp(-ke * dt);
      } else if (Math.abs(ka - ke) < 1e-7) {
        conc += (F * doseAmountMg / (Vd * weightKg)) * ka * dt * Math.exp(-ke * dt);
      } else {
        const factor = (F * doseAmountMg * ka) / (Vd * weightKg * (ka - ke));
        conc += factor * (Math.exp(-ke * dt) - Math.exp(-ka * dt));
      }
    }
    hourly.push(Math.max(0, conc) * freeFraction);
  }
  // Sample every 4 hours for compact storage.
  const curve = [];
  for (let t = 0; t <= horizon; t += 4) {
    curve.push({ tH: t, freeConcMgL: round(hourly[t], 5) });
  }
  return { hourly, curve, F, freeFraction, ke, ka, doseAmountMg, Vd, tHalf };
}

// ===========================================================================
// 3. PARASITE CLEARANCE DYNAMICS (sensitive + resistant sub-populations)
// ===========================================================================

function hillEffect(conc, ec50, hill = 2) {
  if (conc <= 0) return 0;
  const c = conc ** hill;
  return c / (c + ec50 ** hill + 1e-30);
}

/**
 * Run the sensitive + resistant parasite (or degradation) dynamics against one
 * or more drugs (combination therapy) over the 28-day horizon.
 */
export function runParasiteDynamics({ hourlyFree, drugs, parasite, opts = {} }) {
  const initial = parasite.initialBurden ?? 1e11;
  const g = parasite.growthPerHour ?? Math.LN2 / 8;
  const mutantFraction = clamp(parasite.mutantFraction ?? 1e-5, 0, 0.1);
  const fitnessCost = parasite.resistantFitnessCost ?? 0.9;
  const detectionThreshold = parasite.detectionThreshold ?? 1e6;
  const horizon = hourlyFree.length - 1;
  let Ps = initial * (1 - mutantFraction);
  let Pr = initial * mutantFraction;
  const dayMarks = new Map([[0, initial], [1, null], [2, null], [3, null], [7, null], [14, null], [28, null]]);
  let clearanceTimeH = null;
  let burden48h = initial;
  let resistantFractionEnd = 0;
  let peakKillRate = 0;
  let totalKill = 0;
  const radicalThreshold = parasite.radicalThreshold ?? 1;
  let eradicated = false;
  let minBurden = initial;
  let minResistantBurden = Pr;
  let resistantClearanceTimeH = null;
  const resistantClearThreshold = Math.max(1e-9, radicalThreshold * 0.01);
  let peakResistantFraction = 0;
  let resistantFractionDay7 = 0;

  for (let t = 0; t <= horizon; t++) {
    const free = hourlyFree[t] ?? 0;
    let killS = 0;
    let killR = 0;
    let killForSynergy = [];
    for (const drug of drugs) {
      const effS = drug.kmax * hillEffect(free, drug.ec50MgL, drug.hill ?? 2);
      const effR = drug.kmax * hillEffect(free, drug.ec50MgL * (drug.resistantFold ?? 6), drug.hill ?? 2) * 0.88;
      killS += effS;
      killR += effR;
      killForSynergy.push(effS);
    }
    if (drugs.length > 1 && drugs[0].synergy != null) {
      // Synergistic interaction: positive excess over Bliss-like additive kill,
      // scaled by the weakest killing component so monotherapy gain is bounded.
      const minKill = Math.min(...killForSynergy);
      killS += drugs[0].synergy * minKill * 0.35;
      killR += drugs[0].synergy * Math.min(...killForSynergy) * 0.25;
    }
    const netS = g - killS;
    const netR = g * fitnessCost - killR;
    Ps *= Math.exp(netS);
    Pr *= Math.exp(netR);
    // Numerical cap to avoid overflow while keeping regrowth visible.
    const cap = 1e15;
    if (Ps > cap) Ps = cap;
    if (Pr > cap) Pr = cap;
    if (Ps < 1e-30) Ps = 0;
    if (Pr < 1e-30) Pr = 0;
    if (Pr > 0 && Pr < minResistantBurden) minResistantBurden = Pr;
    if (resistantClearanceTimeH === null && Pr < resistantClearThreshold) resistantClearanceTimeH = t;
    // Below the eradication threshold the host clears the remaining parasites.
    if (Ps + Pr < radicalThreshold) { Ps = 0; Pr = 0; eradicated = true; minResistantBurden = 0; }
    const total = Ps + Pr;
    if (total > 0 && total < minBurden) minBurden = total;
    const resFracNow = total > 0 ? Pr / total : 0;
    if (resFracNow > peakResistantFraction) peakResistantFraction = resFracNow;
    if (t === 168) resistantFractionDay7 = resFracNow;
    const killNow = Math.max(0, killS);
    if (killNow > peakKillRate) peakKillRate = killNow;
    totalKill += killNow;
    if (t === 48) burden48h = total;
    if (clearanceTimeH === null && total < detectionThreshold) clearanceTimeH = t;
    const day = t / 24;
    if (Number.isInteger(day) && dayMarks.has(day) && t > 0) dayMarks.set(day, total);
    if (t === horizon) resistantFractionEnd = total > 0 ? Pr / total : 0;
  }

  const finalBurden = Ps + Pr;
  const finalLog10 = finalBurden > 0 ? Math.log10(finalBurden) : -12;
  const initialLog10 = Math.log10(initial);
  const day28Clearance = finalBurden < detectionThreshold;
  // Eradicated -> cure. Otherwise the nadir relative to the eradication
  // threshold estimates the probability the host clears the residual before
  // regrowth (graded, not a cliff at zero).
  const sterileCureProbability = eradicated
    ? 1
    : clamp01(Math.exp(-minBurden / Math.max(1e-9, radicalThreshold)) * 0.85 * (1 - 0.4 * resistantFractionEnd));
  const parasiteReduction48hLog10 = round(Math.max(0, initialLog10 - Math.log10(Math.max(1e-30, burden48h))), 2);

  const burdenByDay = {};
  for (const [day, val] of dayMarks.entries()) {
    burdenByDay[day] = val == null ? null : round(Math.log10(Math.max(1e-30, val)), 2);
  }

  return {
    initialLog10: round(initialLog10, 2),
    finalLog10: round(finalLog10, 2),
    finalBurden: Number.isFinite(finalBurden) ? round(finalBurden, 6) : 1e15,
    burdenByDay,
    parasiteReduction48hLog10,
    clearanceTimeH,
    day28Clearance,
    minBurdenLog10: round(Math.log10(Math.max(1e-30, minBurden)), 2),
    minResistantBurden: Number.isFinite(minResistantBurden) ? round(minResistantBurden, 8) : 0,
    resistantClearanceTimeH: resistantClearanceTimeH,
    resistantFractionEnd: round(resistantFractionEnd, 5),
    resistantFractionDay7: round(resistantFractionDay7, 5),
    peakResistantFraction: round(peakResistantFraction, 5),
    resistanceSelected: resistantFractionEnd > 0.01 || peakResistantFraction > 0.01,
    peakKillRatePerH: round(peakKillRate, 4),
    meanKillRatePerH: round(totalKill / Math.max(1, hourlyFree.length), 4),
    eradicated,
    radicalThreshold,
    sterileCureProbability: round(sterileCureProbability, 4),
  };
}

/**
 * Simulate PK + PD for a candidate molecule, docking result, ADMET prediction
 * and target contract.
 */
export function simulatePKPD(molecule, admet, docking, contract, domain, { seed = 0, calibration = {} } = {}) {
  const regimen = buildRegimen(contract, domain);
  const expCal = clamp(calibration?.exposure ?? 1, 0.55, 1.8);
  const effCal = clamp(calibration?.efficacy ?? 1, 0.5, 1.9);
  const { hourly, curve, F, freeFraction, ke, ka, doseAmountMg, Vd, tHalf } = buildFreeCurve(admet, regimen, { exposureCalibration: expCal });

  // Potency: docking/MD binding maps to EC50; calibration shifts EC50.
  const binding = docking.wildTypeBindingScore;
  const baseEc50nM = clamp(10 ** (3.4 - 2.8 * binding), 0.6, 5000);
  const ec50nM = baseEc50nM / effCal;
  const ec50MgL = Math.max(1e-6, (ec50nM * molecule.descriptors.mw) / 1e6);
  const ec90MgL = ec50MgL * 3; // Hill=2 -> EC90 = 3 x EC50
  const mutantFold = clamp(docking.foldResistance ?? domain.parasite.resistantFold ?? 6, 1.2, 14);
  const stageId = contract.stage?.id ?? "";
  const multiStage = stageId === "multi-stage" || /radical/i.test(contract.endpoint?.label ?? "");
  const stageBoost = multiStage ? 1.08 : 1.0;
  const kmax = (domain.parasite.kmaxPerHour ?? 0.25) * (0.82 + 0.34 * binding) * stageBoost;

  let cmax = 0, tmax = 0, sumFree = 0, timeAboveEc50 = 0, timeAboveEc90 = 0;
  for (let t = 0; t <= regimen.horizonHours; t++) {
    const c = hourly[t];
    if (c > cmax) { cmax = c; tmax = t; }
    sumFree += c;
    if (c >= ec50MgL) timeAboveEc50++;
    if (c >= ec90MgL) timeAboveEc90++;
  }
  const aucFree = sumFree; // hourly step -> mg*h/L
  const troughFree = hourly[regimen.horizonHours] ?? 0;
  const horizonH = regimen.horizonHours;
  const pctTimeAboveEC50 = round(timeAboveEc50 / (horizonH + 1), 4);
  const pctTimeAboveEC90 = round(timeAboveEc90 / (horizonH + 1), 4);
  const fAucOverEC90 = round((aucFree / Math.max(1e-9, ec90MgL)) / 24, 2); // days-equivalent
  const targetThresholdDays = 2.0;
  const pkpdTargetMet = fAucOverEC90 >= targetThresholdDays && pctTimeAboveEC90 >= 0.15;

  const pd = runParasiteDynamics({
    hourlyFree: hourly,
    drugs: [{ ec50MgL, kmax, hill: 2, resistantFold: mutantFold }],
    parasite: domain.parasite,
    opts: { seed },
  });

  return {
    method: "one-compartment first-order PK + Hill-effect sensitive/resistant parasite dynamics (deterministic surrogate)",
    regimen,
    calibrationApplied: { exposure: expCal, efficacy: effCal },
    curve,
    hourlyFree: hourly,
    drugProfile: {
      doseMgPerKg: regimen.doseMgPerKg,
      F: round(F, 3),
      kaPerH: regimen.kaPerH === Infinity ? null : round(regimen.kaPerH, 5),
      kePerH: round(ke, 5),
      halfLifeH: round(tHalf, 2),
      freeFraction: round(freeFraction, 3),
      ec50nM: round(ec50nM, 3),
      ec50MgL: round(ec50MgL, 6),
      ec90MgL: round(ec90MgL, 6),
      kmaxPerH: round(kmax, 4),
      resistantFold: round(mutantFold, 2),
    },
    metrics: {
      cmaxFreeMgL: round(cmax, 5),
      tmaxH: tmax,
      aucFreeMgLh: round(aucFree, 4),
      troughFreeMgL: round(troughFree, 6),
      apparentHalfLifeH: round(tHalf, 2),
      timeAboveEC50H: timeAboveEc50,
      timeAboveEC90H: timeAboveEc90,
    },
    targetAttainment: {
      pctTimeAboveEC50,
      pctTimeAboveEC90,
      fAucOverEC90Days: fAucOverEC90,
      targetThresholdDays,
      pkpdTargetMet,
      label: `free AUC/EC90 >= ${targetThresholdDays} days and >= 15% of 28-day horizon above EC90`,
    },
    pd,
  };
}

// ===========================================================================
// 4. COMBINATION THERAPY MODELLING
// ===========================================================================

/**
 * Model a two-drug combination using both candidates' already-simulated
 * exposure curves. Returns synergy, expected combination cure probability and
 * suppression of the resistant sub-population.
 */
export function modelCombination(primaryEval, partnerEval, { contract, domain } = {}) {
  if (!primaryEval?.pkpd?.hourlyFree || !partnerEval?.pkpd?.hourlyFree) return null;
  const p = primaryEval;
  const q = partnerEval;
  const parasite = domain.parasite;
  const primaryProfile = p.pkpd.drugProfile;
  const partnerProfile = q.pkpd.drugProfile;

  // Distinct targets/scaffolds -> independent killing, higher synergy.
  const sameScaffold = p.molecule.scaffold && q.molecule.scaffold && p.molecule.scaffold === q.molecule.scaffold;
  const sameTarget = p.targetHint && q.targetHint && p.targetHint === q.targetHint;
  const synergy = clamp01(0.3 + (sameScaffold ? 0 : 0.28) + (sameTarget ? 0 : 0.22) + (q.molecule.source === "reference-library" ? 0.08 : 0.05));
  const ratio = [1, 1]; // fixed 1:1 molar-style partner share default
  const hourly = primaryEval.pkpd.hourlyFree;
  // A mechanistically distinct partner keeps activity against mutants that
  // escape the primary compound; a same-scaffold partner shares the liability.
  const partnerResFold = sameScaffold ? partnerProfile.resistantFold : Math.min(partnerProfile.resistantFold, 1.2);
  const drugs = [
    { ec50MgL: primaryProfile.ec50MgL, kmax: primaryProfile.kmaxPerH, hill: 2, resistantFold: primaryProfile.resistantFold, synergy },
    { ec50MgL: partnerProfile.ec50MgL, kmax: partnerProfile.kmaxPerH, hill: 2, resistantFold: partnerResFold },
  ];
  const comboPd = runParasiteDynamics({ hourlyFree: hourly, drugs, parasite });
  const monoCure = p.pkpd.pd.sterileCureProbability;
  const monoResMin = p.pkpd.pd.minResistantBurden ?? 0;
  const comboResMin = comboPd.minResistantBurden ?? 0;
  const monoPeakRes = p.pkpd.pd.peakResistantFraction ?? 0;
  const comboPeakRes = comboPd.peakResistantFraction ?? 0;
  // Prefer absolute resistant-burden suppression; when monotherapy already
  // eradicates everything, use resistant-fraction enrichment and time-to-clear.
  let resistanceSuppression;
  if (monoResMin > 1e-12) resistanceSuppression = 1 - comboResMin / monoResMin;
  else if (comboPd.resistantClearanceTimeH != null && p.pkpd.pd.resistantClearanceTimeH != null) {
    // Both arms eradicate the resistant sub-population: measure how much
    // faster the combination drives resistant parasites below the threshold.
    resistanceSuppression = p.pkpd.pd.resistantClearanceTimeH > 0
      ? (p.pkpd.pd.resistantClearanceTimeH - comboPd.resistantClearanceTimeH) / p.pkpd.pd.resistantClearanceTimeH
      : 0;
  } else if (monoPeakRes > 1e-9) resistanceSuppression = 1 - comboPeakRes / monoPeakRes;
  else resistanceSuppression = (comboPd.sterileCureProbability - monoCure) * 0.5;
  resistanceSuppression = clamp01(resistanceSuppression);
  const monoClear = p.pkpd.pd.clearanceTimeH;
  const comboClear = comboPd.clearanceTimeH;
  const speedAdvantageHours = (monoClear != null && comboClear != null) ? Math.max(0, monoClear - comboClear) : 0;
  return {
    partnerId: q.id ?? q.molecule?.id ?? null,
    partnerName: q.molecule?.name ?? q.id ?? null,
    partnerTarget: q.targetHint ?? null,
    partnerScaffold: q.molecule?.scaffold ?? null,
    synergyScore: round(synergy, 3),
    doseRatio: ratio,
    monoCureProbability: round(monoCure, 4),
    comboPd: {
      sterileCureProbability: comboPd.sterileCureProbability,
      day28Clearance: comboPd.day28Clearance,
      finalLog10: comboPd.finalLog10,
      clearanceTimeH: comboPd.clearanceTimeH,
      minBurdenLog10: comboPd.minBurdenLog10,
      minResistantBurden: comboPd.minResistantBurden,
      resistantFractionEnd: comboPd.resistantFractionEnd,
      peakResistantFraction: comboPd.peakResistantFraction,
      resistanceSelected: comboPd.resistanceSelected,
    },
    monoMinResistantBurden: p.pkpd.pd.minResistantBurden ?? null,
    comboMinResistantBurden: comboPd.minResistantBurden,
    advantage: round(comboPd.sterileCureProbability - monoCure, 4),
    speedAdvantageHours,
    monoResistantClearanceTimeH: p.pkpd.pd.resistantClearanceTimeH ?? null,
    comboResistantClearanceTimeH: comboPd.resistantClearanceTimeH ?? null,
    resistanceSuppression: round(resistanceSuppression, 3),
    interpretation: "fixed-ratio combination approximation using the primary exposure curve; confirm with a dedicated combination PK model",
    rationale: sameScaffold
      ? "same scaffold — limited independence; pair with a mechanistically distinct partner"
      : sameTarget
        ? "same target — synergy modest; resistance suppression depends on distinct binding sites"
        : "distinct target/scaffold pair — independent killing and stronger resistance suppression",
  };
}

export default {
  predictADMET, buildRegimen, buildFreeCurve, runParasiteDynamics, simulatePKPD, modelCombination,
};
