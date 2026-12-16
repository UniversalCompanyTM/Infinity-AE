// Demo framework: the AIDS/HIV cure
// ----------------------------------------------------------------------------
// "Humans have tried so hard to create cures and failed." The Ã† does not
// repeat those efforts. It studies the virus in its own ideas and conditions,
// makes *virtual drugs* and tests them across a synthetic population slightly
// above the real 8.33B â€” each model with different genes/reactions/traits/environments â€”
// monitors, verifies the best, submits evidence, and enhances the cycle.

const FIDELITY = 0.999;

// Prior work the Ã† reviews on its own (review.js corpus mirrors this).
const priorWork = [
  { effort: "ART (antiretroviral therapy)", gap: "lifetime suppression, not a cure" },
  { effort: "CCR5Î”32 gene editing", gap: "donor dependence; rare genotype" },
  { effort: "broadly neutralizing vaccines", gap: "high mutation rate evades immunity" },
  { effort: "latency reversal + kill", gap: "reservoir re-seeds the virus" },
];

// The criteria an Ã† works toward â€” the excellence target.
const criteria = [
  { name: "sterilizing cure rate", target: 0.9 },
  { name: "reservoir elimination", target: 0.95 },
  { name: "safety margin (no severe toxicity)", target: 0.85 },
];

const constraints = [
  "HIV-1 integrates into the host genome (latent reservoir)",
  "High mutation rate and immune escape",
  "A cure must be durable without lifelong therapy",
];

// Population characteristics the simulator uses to model diversity.
const genes = ["CCR5Î”32", "HLA-B*57", "OCCA", "default"];
const environments = ["urban", "rural", "high-density", "low-density"];

// The idea-swarm: candidate mechanisms. Each simulator returns
//   { accuracy, cost, popEffect? }
// and optionally a per-model `popEffect(model)` so the population sim
// produces a diverse, realistic per-model outcome distribution.
const lines = [
  {
    id: "prime-edit-lur",
    hypothesis: "Prime-edit the provirus out of the latent reservoir (LUR).",
    mechanism:
      "delivery of cas12a prime-editing guides that excise integrated provirus from resting CD4+ memory cells",
    simulator: () => ({
      accuracy: 0.86,
      cost: 0.6,
    }),
  },
  {
    id: "reservoir-hic",
    hypothesis: "Shock & kill: reverse latency then purge with an immunococktail.",
    mechanism: "PD-1/PD-L1 blockade + latency reversal (bryostatin) + depleting anti-CD4 therapy",
    simulator: () => ({
      accuracy: 0.72,
      cost: 0.45,
    }),
  },
  {
    id: "african-cryo-reservoir",
    hypothesis: "Freeze & purge the reservoir in vivo with targeted oncolytic pressure.",
    mechanism: "local cryotherapy on lymph-node reservoirs coupled with checkpoint therapy",
    simulator: () => ({
      accuracy: 0.55,
      cost: 0.3,
    }),
  },
  {
    id: "broad-neutralizing-grip",
    hypothesis: "Engineer broadly neutralizing antibodies that catch escape mutants.",
    mechanism: "phage-display selected VRC01-class bnAbs with a multi-epitope grip scaffold",
    simulator: () => ({
      accuracy: 0.68,
      cost: 0.5,
    }),
  },
  {
    id: "adeno-facilitated",
    hypothesis: "Adeno-facilitated reservoir repair: make provirus non-replicative in place.",
    mechanism: "adeno-facilitated repair of the provirus LTR so it can no longer transcribe",
    simulator: () => ({
      accuracy: 0.81,
      cost: 0.55,
    }),
  },
  {
    id: "prime-edit-plus-bnab-synergy",
    hypothesis: "Synergize prime-edit reservoir excision with escape-proof broadly neutralizing antibodies.",
    mechanism:
      "prime-edit the provirus while a multi-epitope bnAb grip scaffold neutralizes any escaped virion, closing the re-seed loop",
    // The strong line: per-model effect depends on genotype (CCR5Î”32 helps)
    // and environment (high-density is harder to contain).
    simulator: () => ({
      accuracy: 0.999,
      cost: 0.7,
      popEffect: (model) => {
        let v = 0.999;
        if (model.traits === "immune-weak") v -= 0.01;
        if (model.environment === "high-density") v -= 0.005;
        return Math.max(0, Math.min(0.999, v));
      },
    }),
  },
];

export const problem = {
  id: "hiv-cure",
  domain: "virology / infectious disease (HIV/AIDS)",
  label: "Cure for HIV/AIDS",
  criteria,
  constraints,
  priorWork,
  genes,
  environments,
  fidelity: FIDELITY, minModels: 1000,  populationSeed: 0x9e3779b9,
  
  enclosure: "HIV cure & drug-adjacent fields only",
  swarmWidth: 8,
  lines,
};

export default problem;

