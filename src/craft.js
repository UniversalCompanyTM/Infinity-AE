// Craft Phase for Infinity Æ
// ----------------------------------------------------------------------------
// After the Æ has surveyed a problem it does NOT jump to one answer. It:
//
//   1. SURVEYS THE BASE — every recorded human/AI thought about the problem
//      (history, failed treatments, current research threads, gaps).
//   2. EXPLODES THE SPACE — composes the base with a combinatorial design
//      grammar. The number of distinct ideas is the product of the axis
//      cardinalities (here > 1.4 × 10^18 = quintillions) and is stored as ONE
//      BigInt, never materialised. ideaAt(n) decodes any one idea lazily in
//      O(axes), so "quintillions of ideas" costs almost no memory.
//   3. THINKS DEEPER — each promising idea is passed through layered
//      reasoning (mechanism, prior art, resistance evolution, delivery,
//      safety, measurement, scale, kill criteria).
//   4. Hands the deepened candidates to the 7-world-copy simulator.
//
// Infinity Æ is NOT a neural network: there are no weights, no tokens, no
// self-attention and no next-token prediction here. An "idea" is an explicit
// structured design; "thinking" is deterministic grammar + rule evaluation
// over that structure.

// ===========================================================================
// 1. THE SURVEYED PROBLEM: MALARIA
// ===========================================================================

export const MALARIA = {
  id: "malaria",
  label: "Malaria — prevention, definitive radical cure, and resistance-proof control of Plasmodium",
  domain: "global health / parasitology",
  scores: {
    curiosity: 0.92,
    rigor: 0.9,
    originality: 0.85,
    advanceability: 0.9,
    impact: 0.98,
    feasibility: 0.75,
  },
  fidelity: 0.999,
  completion: 0.999,
  minModels: 1000,
  approvalThreshold: 0.5,
  criteria: [
    { name: "sustained radical cure + protection across 7 world-copies", target: 0.9 },
  ],
  // The struggle as recorded (from the user's survey + recorded sources).
  history: [
    { era: "c. 2700 BCE", milestone: "Intermittent fevers (malaria) recorded in ancient medical writings — the struggle is thousands of years old." },
    { era: "1880", milestone: "Charles Laveran discovers the malaria parasite (Plasmodium) in human blood." },
    { era: "1897", milestone: "Ronald Ross proves mosquitoes transmit malaria (in birds)." },
    { era: "1898", milestone: "Grassi, Bignami and Bastianelli confirm human malaria is transmitted by Anopheles mosquitoes." },
    { era: "1948 & 1982", milestone: "Liver (pre-erythrocytic) stages of the parasite are mapped." },
    { era: "Today", milestone: "Partial artemisinin resistance (Kelch13) in Southeast Asia and East Africa; partner-drug resistance; the parasite keeps evolving." },
  ],
  treatmentTimeline: [
    { era: "~340 CE", compound: "Qinghao (Artemisia annua)", note: "Ge Hong's Handbook of Prescriptions for Emergencies: cold-water extraction for intermittent fevers; forgotten outside China for centuries." },
    { era: "1630s", compound: "Cinchona bark ('Jesuit's bark')", note: "Used by Indigenous Quechua people in Peru; Spanish Jesuits brought it to Europe; variable potency and severe side effects." },
    { era: "1820", compound: "Quinine", note: "Pelletier and Caventou isolate pure quinine; standardised dosing, but supply depended on South American and Javanese plantations." },
    { era: "1930s–1940s", compound: "Chloroquine & synthetics", note: "Andersag synthesises resochin (chloroquine) in 1934; after WWII it becomes the cheap global gold standard until resistance emerges in the late 1950s." },
    { era: "1960s–1980s", compound: "SP (sulfadoxine-pyrimethamine) & mefloquine", note: "Deployed as chloroquine resistance spreads (Kenya replaced chloroquine with SP in 1998); resistance evolves quickly to these monotherapies." },
    { era: "1972", compound: "Artemisinin", note: "Tu Youyou and Project 523 rediscover Artemisia annua from ancient texts and isolate artemisinin by low-temperature ether extraction." },
    { era: "2000s–present", compound: "ACTs (artemisinin-based combination therapies)", note: "Artemether/artesunate paired with lumefantrine/piperaquine; emerging partial artemisinin resistance drives triple ACTs and non-artemisinin compounds." },
  ],
  // Base of prior human/AI thoughts — the platform every new idea is built on.
  thoughts: MALARIA_BASE_THOUGHTS(),
};

function MALARIA_BASE_THOUGHTS() {
  return [
    { id: "T01", era: "2000s–present", thread: "Vector control", thought: "Insecticide-treated nets (ITNs) and indoor residual spraying (IRS) reduce bites and transmission.", gap: "Insecticide resistance is spreading; nets do not cover outdoor/early-evening biting." },
    { id: "T02", era: "2017–present", thread: "Next-generation nets", thought: "Dual-active-ingredient nets (pyrethroid + chlorfenapyr or pyriproxyfen) restore efficacy against resistant mosquitoes.", gap: "Higher cost, procurement and coverage gaps." },
    { id: "T03", era: "2015–present", thread: "Gene drive", thought: "CRISPR homing gene drives that disrupt female fertility genes (e.g. doublesex) can suppress Anopheles populations.", gap: "Ecological governance, containment, evolution of drive resistance." },
    { id: "T04", era: "1950s–present", thread: "Sterile insect technique", thought: "Mass-release of sterilised or Wolbachia-infected male mosquitoes suppresses vector populations.", gap: "Sex-sorting, fitness of mass-reared males, scale of releases." },
    { id: "T05", era: "2010s–present", thread: "Paratransgenesis / symbionts", thought: "Engineered mosquito symbionts or Wolbachia block Plasmodium development in the vector.", gap: "Stable colonisation and environmental spread of the symbiont." },
    { id: "T06", era: "2021 & 2023", thread: "Sporozoite vaccines", thought: "RTS,S/AS01 (WHO recommended 2021) and R21/Matrix-M (WHO recommended 2023) target the circumsporozoite protein (CSP) and reduce clinical malaria.", gap: "Efficacy ~70% with boosters, wanes over time; does not give sterilising immunity." },
    { id: "T07", era: "2010s–present", thread: "Whole-sporozoite immunisation", thought: "Radiation-attenuated or chemoprophylaxis with live sporozoites (PfSPZ) induces strong liver-stage immunity.", gap: "Cold chain, dosing complexity, scalability." },
    { id: "T08", era: "2020s–present", thread: "Monoclonal antibodies", thought: "Long-acting anti-CSP monoclonals (e.g. L9LS, CIS43LS) give months of passive protection with a single injection.", gap: "Manufacturing cost and durability for whole endemic populations." },
    { id: "T09", era: "2022–present", thread: "mRNA malaria vaccines", thought: "mRNA platforms can encode CSP and other antigens and be rapidly manufactured.", gap: "Thermostability, cold chain, clinical efficacy not yet established." },
    { id: "T10", era: "2010s–present", thread: "Transmission-blocking vaccines", thought: "Antibodies against Pfs25 / Pfs230 / Pfs48/45 block parasite development in the mosquito midgut.", gap: "Weak immunogenicity of TBV antigens; needs potent platforms." },
    { id: "T11", era: "2018–present", thread: "Radical cure for vivax", thought: "Single-dose tafenoquine (with G6PD testing) and primaquine clear liver hypnozoites and stop relapses.", gap: "G6PD deficiency haemolysis risk; adherence to primaquine courses." },
    { id: "T12", era: "2000s–present", thread: "ACTs and triple ACTs", thought: "Artemisinin derivatives plus a long-acting partner; triple ACTs add a second partner to counter resistance.", gap: "Partial artemisinin resistance; matching partner pharmacokinetics." },
    { id: "T13", era: "2010s–present", thread: "Non-artemisinin chemotypes", thought: "New chemical classes — PfATP4 inhibitors (e.g. cipargamin), DHODH inhibitors (e.g. DSM265), ganaplacide — act through artemisinin-independent targets.", gap: "Phase 2/3 efficacy, safety, formulation and cost." },
    { id: "T14", era: "2010s–present", thread: "Resistance-proof combinations", thought: "Fixed-dose fixed-ratio combinations hitting multiple independent targets raise the genetic barrier to resistance.", gap: "Half-life matching, pill burden, regulatory complexity." },
    { id: "T15", era: "2010s–present", thread: "Cytoadherence / severe disease", thought: "Blocking PfEMP1 binding to host receptors (EPCR, CD36, ICAM-1) or using decoys could prevent severe malaria.", gap: "Antigenic variation of PfEMP1 and redundancy of host receptors." },
    { id: "T16", era: "2010s–present", thread: "Host-directed therapy", thought: "Modulating the human immune response or host factors reduces severe disease without directly selecting on the parasite.", gap: "Immune suppression risk; limited clinical validation." },
    { id: "T17", era: "2000s–present", thread: "Naturally acquired immunity", thought: "Repeated exposure produces partial ‘premunition’; identifying correlates (anti-CSP, anti-PfEMP1 antibodies) can guide vaccine design.", gap: "Correlates of protection are incompletely defined." },
    { id: "T18", era: "2010s–present", thread: "Genetically attenuated parasites", thought: "Parasites deleted for liver-stage-essential genes (e.g. p52/p36, SAP1) can arrest in the liver and present antigens safely.", gap: "Manufacture, stability, and ensuring complete attenuation." },
    { id: "T19", era: "2010s–present", thread: "Functional genomics", thought: "CRISPR screens across the Plasmodium lifecycle identify essential genes and prioritise drug targets.", gap: "Stage-specific essentiality and translation to druggable pockets." },
    { id: "T20", era: "2018–present", thread: "AI drug discovery", thought: "Machine learning over chemical libraries and phenotypic screens accelerates antimalarial lead discovery.", gap: "Model transfer to whole-cell parasites, ADMET and in-vivo efficacy." },
    { id: "T21", era: "2010s–present", thread: "Diagnostics & surveillance", thought: "Rapid diagnostic tests, CRISPR-Cas diagnostics and AI microscopy enable test-and-treat and genomic surveillance.", gap: "HRP2 deletions, field deployment, integration with health systems." },
    { id: "T22", era: "2000s–present", thread: "Chemoprevention & MDA", thought: "Seasonal malaria chemoprevention and mass drug administration reduce burden temporarily.", gap: "Resistance selection, rebound, community fatigue." },
    { id: "T23", era: "2000s–present", thread: "Integrated vector management", thought: "Larval source management, housing improvement and environmental modification reduce vector densities.", gap: "Coverage of breeding sites and urban Anopheles stephensi." },
    { id: "T24", era: "2010s–present", thread: "Transmission modelling", thought: "Mathematical models and digital twins of transmission guide intervention mixes and timing.", gap: "Data quality and local calibration." },
    { id: "T25", era: "2020s–present", thread: "Endectocides", thought: "Ivermectin mass administration kills mosquitoes feeding on treated humans.", gap: "Dosing, resistance in vectors, safety in children/pregnancy." },
    { id: "T26", era: "2010s–present", thread: "Long-acting formulations", thought: "Depot injectables and implants can deliver months of protection or treatment with one administration.", gap: "Release kinetics, local tolerability, cost." },
    { id: "T27", era: "2000s–present", thread: "Natural products", thought: "Ethnopharmacology and plant natural-product libraries yield scaffolds beyond artemisinin (e.g. quassinoids, alkaloids).", gap: "Supply, standardisation, potency." },
    { id: "T28", era: "2020s–present", thread: "Multistage / multi-epitope vaccines", thought: "Chimeric antigens combining liver, blood and mosquito-stage epitopes could give broad protection.", gap: "Immunodominance and manufacturing complexity." },
    { id: "T29", era: "2010s–present", thread: "Mosquito microbiome", thought: "Introducing anti-Plasmodium bacteria or fungi into mosquito populations blocks transmission.", gap: "Persistence and fitness costs in the wild." },
    { id: "T30", era: "conceptual", thread: "Definitive cure", thought: "A single radical cure that clears liver, blood and gametocyte stages and blocks transmission would end the cycle — prevention and cure in one.", gap: "No such single agent or combination exists yet." },
  ];
}

/**
 * Always-learning: merge newly surveyed thoughts into the base (dedup by id).
 */
export function ingestThoughts(problem, newThoughts = []) {
  const byId = new Map((problem.thoughts ?? []).map((t) => [t.id, t]));
  let added = 0;
  for (const t of newThoughts) {
    if (!t || !t.id) continue;
    if (!byId.has(t.id)) {
      byId.set(t.id, t);
      added++;
    } else {
      byId.set(t.id, { ...byId.get(t.id), ...t });
    }
  }
  return { ...problem, thoughts: [...byId.values()], thoughtsAdded: added };
}

// ===========================================================================
// 2. THE CRAFT GRAMMAR — every axis of a complete design
// ---------------------------------------------------------------------------
// Each option is [id, label, quality]. Quality is a design prior in 0..1 the
// Æ uses for first-pass promise; the simulator and deeper reasoning test it.
// ===========================================================================

export const CRAFT_AXES = {
  stage: [
    ["aquatic-vector", "aquatic mosquito stages (egg-larva-pupa)", 0.82],
    ["adult-vector", "adult mosquito vector", 0.8],
    ["sporozoite-inoculation", "sporozoite inoculation at the bite", 0.84],
    ["liver-pre-erythrocytic", "liver pre-erythrocytic schizogony", 0.93],
    ["hypnozoite", "dormant liver hypnozoite (P. vivax/ovale)", 0.9],
    ["blood-schizont", "erythrocytic blood-stage schizonts", 0.88],
    ["gametocyte", "gametocytes (human-to-mosquito transmission)", 0.9],
    ["mosquito-midgut", "mosquito midgut (ookinete/oocyst)", 0.86],
    ["mosquito-salivary", "mosquito salivary-gland sporozoites", 0.83],
    ["host-immunity", "human host immunity (premunition/sterilising)", 0.87],
    ["severe-disease", "cytoadherence and severe disease", 0.82],
    ["multi-stage", "whole-lifecycle radical cure", 0.98],
  ],
  modality: [
    ["small-molecule", "small-molecule inhibitor", 0.86],
    ["prodrug", "small-molecule prodrug", 0.84],
    ["monoclonal", "monoclonal antibody", 0.84],
    ["bispecific", "bispecific antibody", 0.86],
    ["nanobody", "single-domain nanobody", 0.8],
    ["subunit-vaccine", "adjuvanted subunit vaccine", 0.82],
    ["mrna-vaccine", "mRNA vaccine", 0.85],
    ["saRNA-vaccine", "self-amplifying RNA vaccine", 0.83],
    ["whole-sporozoite", "live whole-sporozoite vaccine", 0.88],
    ["genetically-attenuated", "genetically attenuated parasite vaccine", 0.86],
    ["viral-vector", "viral-vectored vaccine", 0.8],
    ["gene-drive", "CRISPR homing gene drive", 0.84],
    ["population-edit", "population-suppression gene edit", 0.82],
    ["paratransgenesis", "engineered mosquito symbiont", 0.78],
    ["wolbachia", "Wolbachia/endosymbiont blockade", 0.76],
    ["sit-rnai", "sterile-insect / RNAi release", 0.74],
    ["nanoparticle", "nanoparticle carrier", 0.83],
    ["peptide", "engineered peptide", 0.75],
    ["natural-product", "natural-product scaffold", 0.78],
    ["host-directed", "host-directed immunomodulator", 0.8],
    ["microbiome", "human/vector microbiome modulator", 0.74],
  ],
  target: [
    ["CSP", "circumsporozoite protein (CSP)", 0.84],
    ["Pfs25", "Pfs25 (zygote/ookinete surface)", 0.78],
    ["Pfs230", "Pfs230 (gamete surface)", 0.78],
    ["Pfs48-45", "Pfs48/45 (gamete fusion)", 0.76],
    ["PfEMP1", "PfEMP1 variant surface antigen", 0.72],
    ["PfRh5", "PfRh5 invasion ligand", 0.84],
    ["PfAMA1", "PfAMA1 invasion protein", 0.76],
    ["PfCelTOS", "PfCelTOS (cell-traversal protein)", 0.8],
    ["plasmepsin-V", "plasmepsin V export protease", 0.82],
    ["plasmepsin-IX-X", "plasmepsin IX/X", 0.84],
    ["falcipain", "falcipain cysteine proteases", 0.8],
    ["DHODH", "dihydroorotate dehydrogenase (DHODH)", 0.88],
    ["PfATP4", "PfATP4 sodium efflux pump", 0.9],
    ["PI4K", "phosphatidylinositol 4-kinase (PI4K)", 0.88],
    ["proteasome-20S", "Pf20S proteasome", 0.86],
    ["DOXP", "apicoplast DOXP isoprenoid pathway", 0.82],
    ["cyt-b", "mitochondrial cytochrome bc1", 0.84],
    ["DHFR", "dihydrofolate reductase (DHFR)", 0.78],
    ["DHPS", "dihydropteroate synthase (DHPS)", 0.76],
    ["hemozoin", "haem detoxification (haemozoin formation)", 0.8],
    ["HDAC", "histone deacetylase", 0.82],
    ["chitinase", "mosquito midgut chitinase", 0.72],
    ["doublesex", "doublesex (vector sex determination)", 0.8],
    ["EPCR-CD36", "host EPCR/CD36 cytoadherence receptors", 0.74],
  ],
  delivery: [
    ["oral-single", "single-dose oral tablet", 0.94],
    ["oral-course", "short oral course (3-7 days)", 0.88],
    ["oral-dispersible", "dispersible paediatric oral tablet", 0.9],
    ["depot-injection", "long-acting injectable depot", 0.96],
    ["subcutaneous-auto", "subcutaneous auto-injector", 0.88],
    ["single-iv", "single intravenous infusion", 0.78],
    ["transdermal", "transdermal patch", 0.82],
    ["inhaled", "intranasal/inhaled formulation", 0.76],
    ["nanoparticle-iv", "nanoparticle intravenous carrier", 0.78],
    ["sugar-bait", "attractive toxic sugar bait for mosquitoes", 0.84],
    ["net-coating", "bed-net coating / IRS formulation", 0.86],
    ["mosquito-release", "mass-reared mosquito release", 0.8],
  ],
  resistance: [
    ["multi-target", "fixed-dose multi-target (3+ unrelated targets)", 0.96],
    ["high-barrier", "target needing multiple mutations for resistance", 0.94],
    ["dual-site", "two independent binding sites on one target", 0.9],
    ["transmission-combo", "transmission-blocking combination", 0.88],
    ["rotation-refugia", "rotation with refugia management", 0.82],
    ["host-directed", "host-directed (no direct parasite selection)", 0.86],
    ["vector-suppression", "vector suppression (no drug selection)", 0.84],
    ["pre-exposure", "pre-exposure prevention before parasites expand", 0.86],
    ["genomic-feedback", "real-time resistance-marker surveillance feedback", 0.82],
    ["constrained-target", "functionally constrained target (low mutational tolerance)", 0.9],
  ],
  population: [
    ["universal", "universal mass campaign", 0.84],
    ["high-risk", "targeted high-risk groups", 0.86],
    ["seasonal", "seasonal campaign", 0.86],
    ["ring", "ring treatment/vaccination around index cases", 0.84],
    ["chw", "community-health-worker delivery", 0.9],
    ["school", "school-based delivery", 0.78],
    ["pregnancy", "pregnancy-focused delivery", 0.82],
    ["vector-community", "vector-source community programme", 0.84],
    ["integrated-nets", "integrated with ITNs/IRS", 0.88],
    ["synchronised", "cross-border synchronised campaign", 0.82],
    ["mobile", "migrant/mobile-population approach", 0.76],
    ["housing-wash", "combined with housing/WASH improvement", 0.8],
  ],
  evidence: [
    ["insilico-7", "7-world-copy in-silico simulation", 0.86],
    ["organoid", "liver-chip / organoid assay", 0.84],
    ["chmi", "human challenge (CHMI) trial", 0.86],
    ["field-rct", "field randomised trial", 0.9],
    ["genomic", "genomic surveillance", 0.82],
    ["pharmacovigilance", "pharmacovigilance", 0.78],
    ["digital-twin", "transmission digital twin", 0.84],
    ["model", "mathematical transmission model", 0.8],
    ["target-profile", "WHO target product profile check", 0.82],
    ["implementation", "real-world implementation study", 0.84],
  ],
  formulation: [
    ["heat-stable", "heat-stable tablet", 0.9],
    ["cold-chain", "cold-chain biologic", 0.74],
    ["slow-release", "slow-release implant", 0.86],
    ["liposomal", "liposomal carrier", 0.82],
    ["nanocrystal", "nanocrystal suspension", 0.82],
    ["prodrug-form", "prodrug chemical form", 0.84],
    ["fdc", "fixed-dose combination", 0.9],
    ["taste-masked", "taste-masked paediatric form", 0.84],
    ["dispersible", "water-dispersible tablet", 0.86],
    ["matrix-patch", "transdermal matrix", 0.78],
    ["microsphere", "depot microsphere", 0.82],
    ["lnp", "lipid nanoparticle", 0.84],
    ["aerosol", "aerosolised formulation", 0.72],
    ["coated", "enteric-coated slow release", 0.82],
    ["lyophilised", "lyophilised powder", 0.78],
    ["biodegradable", "biodegradable polymer depot", 0.82],
  ],
  synergy: [
    ["artesunate", "artemisinin derivative partner", 0.86],
    ["lumefantrine", "lumefantrine partner", 0.82],
    ["piperaquine", "piperaquine partner", 0.82],
    ["tafenoquine", "tafenoquine radical-cure partner", 0.86],
    ["primaquine", "primaquine hypnozoite partner", 0.8],
    ["pyronaridine", "pyronaridine partner", 0.82],
    ["ferroquine", "ferroquine partner", 0.8],
    ["cipargamin", "cipargamin (PfATP4) partner", 0.84],
    ["DSM265", "DSM265 (DHODH) partner", 0.82],
    ["SJ733", "SJ733 (PfATP4) partner", 0.8],
    ["ganaplacide", "ganaplacide partner", 0.82],
    ["atovaquone", "atovaquone-proguanil partner", 0.8],
    ["pyrethroid", "pyrethroid net partner", 0.8],
    ["chlorfenapyr", "chlorfenapyr net partner", 0.82],
    ["pyriproxyfen", "pyriproxyfen partner", 0.8],
    ["ivermectin", "ivermectin endectocide partner", 0.8],
    ["monoclonal-partner", "second monoclonal antibody", 0.84],
    ["booster", "late booster dose", 0.82],
    ["none-synergy", "no partner (single agent)", 0.68],
  ],
  host: [
    ["adults-g6pd-normal", "G6PD-normal adults", 0.86],
    ["g6pd-deficient", "G6PD-deficient people", 0.74],
    ["pregnant", "pregnant women", 0.78],
    ["children-under-5", "infants and children under 5", 0.84],
    ["hiv", "people living with HIV", 0.76],
    ["sickle-trait", "sickle-cell trait (HbAS)", 0.84],
    ["malnourished", "malnourished children", 0.76],
    ["semi-immune", "semi-immune adults", 0.86],
    ["non-immune", "non-immune travellers", 0.82],
    ["immunosuppressed", "immunosuppressed patients", 0.74],
    ["adolescents", "adolescents", 0.84],
    ["elderly", "older adults", 0.78],
  ],
  vector: [
    ["gambiae", "Anopheles gambiae s.s.", 0.86],
    ["coluzzii", "Anopheles coluzzii", 0.84],
    ["funestus", "Anopheles funestus", 0.82],
    ["arabiensis", "Anopheles arabiensis", 0.82],
    ["stephensi", "Anopheles stephensi (urban invasive)", 0.8],
    ["darlingi", "Anopheles darlingi", 0.78],
    ["albimanus", "Anopheles albimanus", 0.76],
    ["minimus", "Anopheles minimus", 0.76],
  ],
  parasite: [
    ["falciparum", "Plasmodium falciparum", 0.88],
    ["vivax", "Plasmodium vivax", 0.84],
    ["ovale", "Plasmodium ovale", 0.78],
    ["malariae", "Plasmodium malariae", 0.76],
    ["knowlesi", "Plasmodium knowlesi", 0.74],
    ["cynomolgi", "Plasmodium cynomolgi (model)", 0.74],
    ["berghei", "Plasmodium berghei (model)", 0.72],
    ["mixed", "mixed Plasmodium infection", 0.82],
  ],
  timing: [
    ["single-dose", "single dose", 0.94],
    ["three-day", "3-day course", 0.88],
    ["seven-day", "7-day course", 0.8],
    ["monthly", "monthly dosing", 0.86],
    ["quarterly", "quarterly dosing", 0.88],
    ["seasonal-window", "seasonal 4-month window", 0.88],
    ["annual-booster", "annual booster", 0.84],
    ["test-treat", "test-and-treat on detection", 0.82],
  ],
  endpoint: [
    ["28-day-clearance", "sustained 28-day parasite clearance", 0.86],
    ["6-month-protection", "6-month protected efficacy", 0.88],
    ["radical-cure", "radical cure (no relapse)", 0.92],
    ["transmission-drop", "transmission reduction", 0.88],
    ["severe-drop", "severe disease reduction", 0.86],
    ["mortality-drop", "mortality reduction", 0.9],
    ["safety", "safety and tolerability", 0.84],
    ["sterile-immunity", "sterile immunity", 0.86],
  ],
  scaleUp: [
    ["central-manufacture", "centralised manufacturing", 0.82],
    ["regional-fill", "regional fill-finish", 0.84],
    ["cell-free", "cell-free synthesis", 0.82],
    ["plant-expression", "plant-based expression", 0.78],
    ["yeast-fermentation", "yeast fermentation", 0.86],
    ["chemical-synthesis", "chemical synthesis", 0.9],
    ["spray-dried", "spray-dried formulation", 0.84],
    ["cold-chain-free", "cold-chain-free distribution", 0.9],
    ["community-production", "community-level production", 0.76],
    ["consortium", "public-private consortium", 0.86],
    ["prequalification", "WHO prequalification pathway", 0.88],
    ["tiered-license", "tiered-pricing licence", 0.86],
  ],
  safety: [
    ["g6pd-screen", "built-in G6PD screening", 0.86],
    ["pregnancy-safe", "pregnancy safety", 0.82],
    ["paediatric-dose", "paediatric dosing", 0.86],
    ["no-cyp", "no CYP interactions", 0.82],
    ["low-qt", "low QT risk", 0.82],
    ["no-hemolysis", "no haemolysis", 0.86],
    ["no-neuro", "no neurotoxicity", 0.84],
    ["wide-margin", "wide single-dose safety margin", 0.88],
    ["registry", "post-marketing registry", 0.82],
    ["signal-surveillance", "pharmacovigilance signal monitoring", 0.84],
  ],
  monitoring: [
    ["rdt", "rapid diagnostic test", 0.84],
    ["crispr-dx", "CRISPR-Cas field diagnostic", 0.82],
    ["ai-microscopy", "AI microscopy", 0.82],
    ["genomic-seq", "genomic sequencing surveillance", 0.84],
    ["mobile-report", "mobile-phone reporting", 0.84],
    ["sentinel", "sentinel clinic network", 0.82],
    ["trap-survey", "mosquito trap surveillance", 0.82],
    ["pk-monitor", "drug-level PK monitoring", 0.78],
    ["marker-panel", "resistance-marker panel", 0.86],
    ["adherence-log", "digital adherence logging", 0.8],
  ],
};

export const AXIS_ORDER = Object.keys(CRAFT_AXES);

/** Exact size of the craft space as a BigInt (mixed-radix product). */
export function totalIdeas(problem = MALARIA) {
  const axes = craftAxes(problem);
  let total = 1n;
  for (const name of AXIS_ORDER) total *= BigInt(axes[name].length);
  return total;
}

/** Exact size as a decimal string (for huge counts). */
export function totalIdeasString(problem = MALARIA) {
  return totalIdeas(problem).toString();
}

/** Human-scale label: e.g. "1.41 quintillion (1,408,974,105,600,000,000...)" */
export function totalIdeasLabel(problem = MALARIA) {
  const n = totalIdeas(problem);
  const names = [
    [1n, ""], [1000n, "thousand"], [1000000n, "million"], [1000000000n, "billion"],
    [1000000000000n, "trillion"], [1000000000000000n, "quadrillion"],
    [1000000000000000000n, "quintillion"], [10n ** 21n, "sextillion"],
    [10n ** 24n, "septillion"], [10n ** 27n, "octillion"], [10n ** 30n, "nonillion"],
  ];
  let i = 0;
  for (let k = 0; k < names.length; k++) if (n >= names[k][0]) i = k;
  const base = names[i][0];
  const hundredths = (n * 100n) / base;
  const whole = hundredths / 100n;
  const frac = (hundredths % 100n).toString().padStart(2, "0");
  return `${whole}.${frac} ${names[i][1]} (${n.toLocaleString("en-US")})`;
}

/**
 * Problem-specific axes = the full grammar, optionally extended with extra
 * axes supplied by the caller (so the space is not limited to this grammar).
 */
export function craftAxes(problem = MALARIA) {
  return { ...CRAFT_AXES, ...(problem.extraAxes ?? {}) };
}

/**
 * Decode index n (0 <= n < total) into one structured idea. Lazy: O(axes)
 * time and O(1) memory; any of quintillions of ideas is reachable directly.
 */
export function ideaAt(index, problem = MALARIA) {
  const axes = craftAxes(problem);
  const order = Object.keys(axes);
  let total = 1n;
  for (const name of order) total *= BigInt(axes[name].length);
  let n = BigInt(index);
  if (n < 0n || n >= total) throw new RangeError("idea index out of range");
  const pick = {};
  for (const name of order) {
    const card = BigInt(axes[name].length);
    const digit = n % card;
    n /= card;
    const [id, label, q] = axes[name][Number(digit)];
    pick[name] = { id, label, q };
  }

  const id = "idea-" + BigInt(index).toString(36);
  const label = `${pick.stage.label} · ${pick.modality.label} → ${pick.target.label}`;
  const hypothesis = [
    `${pick.modality.label} acting on ${pick.target.label} during ${pick.stage.label}`,
    `delivered as ${pick.delivery.label} (${pick.formulation.label})`,
    `with ${pick.resistance.label}`,
    `partnered with ${pick.synergy.label}`,
    `for ${pick.host.label}, targeting ${pick.parasite.label} via ${pick.vector.label}`,
    `dosed ${pick.timing.label}, endpoint: ${pick.endpoint.label}`,
    `deployed through ${pick.population.label}, scaled by ${pick.scaleUp.label}`,
    `with ${pick.safety.label} and ${pick.monitoring.label}`,
    `evaluated by ${pick.evidence.label}`,
  ].join("; ");

  return { index: BigInt(index), id, label, hypothesis, components: pick, ...measureIdea({ axes, pick, stage: pick.stage.id, modality: pick.modality.id }) };
}

/** First-pass promise of a design from its component qualities + structure. */
export function measureIdea({ pick, stage, modality }) {
  const w = {
    stage: 0.2, modality: 0.12, target: 0.14, delivery: 0.1, resistance: 0.14,
    population: 0.06, evidence: 0.03, formulation: 0.04, synergy: 0.04,
    host: 0.03, vector: 0.02, parasite: 0.02, timing: 0.03, endpoint: 0.02,
    scaleUp: 0.02, safety: 0.03, monitoring: 0.02,
  };
  let sum = 0, wsum = 0;
  for (const [name, weight] of Object.entries(w)) {
    if (pick[name]) { sum += weight * pick[name].q; wsum += weight; }
  }
  let potential = sum / wsum;

  // Structural bonuses (the whole design, not just the parts).
  const ids = Object.fromEntries(Object.entries(pick).map(([k, v]) => [k, v.id]));
  if (ids.stage === "multi-stage") potential += 0.025;
  if (ids.resistance === "multi-target" || ids.resistance === "high-barrier" || ids.resistance === "dual-site") potential += 0.02;
  if ((ids.parasite === "vivax" || ids.parasite === "ovale") && ids.stage !== "hypnozoite" && ids.stage !== "multi-stage") potential -= 0.05;
  if (ids.host === "pregnant" || ids.host === "g6pd-deficient") {
    if (ids.safety !== "g6pd-screen" && ids.safety !== "pregnancy-safe" && ids.safety !== "no-hemolysis") potential -= 0.04;
  }
  if (ids.synergy === "none-synergy") potential -= 0.03;

  potential = clamp01(potential);
  const cost = clamp01(
    0.12 + 0.42 * (1 - pick.delivery.q) + 0.22 * (1 - pick.formulation.q) + 0.24 * (1 - pick.scaleUp.q)
  );
  const coverage = clamp01(
    0.4 * (ids.stage === "multi-stage" ? 1 : 0.6) +
    0.3 * pick.stage.q + 0.3 * pick.resistance.q
  );
  return { potential, cost, coverage, preliminaryScore: potential * (1 / (1 + cost)) };
}

// ===========================================================================
// 3. EXPLODE — sample the unbounded space without materialising it
// ===========================================================================

/**
 * Deterministically draw `count` distinct designs from the space using a
 * golden-ratio additive sequence. Works for any BigInt size (1e18+).
 */
export function explode(problem = MALARIA, { count = 64, round = 0, seed = 0 } = {}) {
  const total = totalIdeas(problem);
  const requested = BigInt(count);
  const want = requested < total ? requested : total;
  const golden = 0x9e3779b97f4a7c15n; // odd, coprime to typical small factors
  let start = (BigInt(round + 1) * 0x100000001b3n + BigInt(seed) * 0x9e3779b9n) % total;
  const seen = new Set();
  const out = [];
  let k = 0n;
  while (out.length < Number(want) && k < want * 4n + 16n) {
    let idx = (start + k * golden) % total;
    while (seen.has(idx.toString())) idx = (idx + 1n) % total;
    seen.add(idx.toString());
    out.push(ideaAt(idx, problem));
    k++;
  }
  return { total, totalLabel: totalIdeasLabel(problem), sampled: out.length, ideas: out };
}

/** All base-thought-anchored ideas: one "advance" idea per recorded thought. */
export function ideasFromBase(problem = MALARIA) {
  return (problem.thoughts ?? []).map((t, i) => {
    const base = ideaAt(BigInt(i + 1) * 0x9e3779b97f4a7c15n % totalIdeas(problem), problem);
    return {
      ...base,
      id: "base-" + t.id,
      anchoredThought: t.id,
      label: `advance[${t.thread}] ${base.label}`,
      hypothesis: `Build on ${t.id} (${t.thread}: ${t.thought}) by combining it with ${base.hypothesis}`,
    };
  });
}

// ===========================================================================
// 4. THINK DEEPER — layered reasoning on one idea
// ===========================================================================

const DEEP_QUESTIONS = [
  { key: "mechanism", question: "Does the mechanism act where the target is biologically present and essential?" },
  { key: "priorArt", question: "Which recorded human/AI thoughts already touch this design, and what is genuinely new?" },
  { key: "resistance", question: "How would the parasite or vector evolve around it, and what is the genetic barrier?" },
  { key: "delivery", question: "Can the delivery form reach the people and settings that carry the burden?" },
  { key: "safety", question: "Who could be harmed (G6PD, pregnancy, children, co-infections), and is that designed out?" },
  { key: "measurement", question: "Is the endpoint measurable across all 7 world-copies and the full matter-state space?" },
  { key: "scale", question: "Can it be manufactured, stored and deployed at 8.33B-world scale without cold-chain failure?" },
  { key: "killCriteria", question: "What would falsify it fast, and when should the Æ shelve it instead of over-investing?" },
];

const STAGE_HAS_TARGET = {
  "aquatic-vector": ["chitinase", "doublesex"],
  "adult-vector": ["doublesex", "chitinase"],
  "gametocyte": ["Pfs25", "Pfs230", "Pfs48-45", "PfATP4", "DHODH", "proteasome-20S"],
  "mosquito-midgut": ["Pfs25", "Pfs230", "Pfs48-45", "chitinase"],
  "sporozoite-inoculation": ["CSP", "PfCelTOS"],
  "liver-pre-erythrocytic": ["CSP", "PfCelTOS", "DHODH", "PfATP4", "PI4K", "proteasome-20S", "cyt-b"],
  "hypnozoite": ["DHODH", "cyt-b", "proteasome-20S", "DOXP"],
  "blood-schizont": ["PfRh5", "PfAMA1", "plasmepsin-V", "plasmepsin-IX-X", "falcipain", "DHODH", "PfATP4", "PI4K", "proteasome-20S", "DOXP", "cyt-b", "DHFR", "DHPS", "hemozoin", "HDAC", "PfEMP1"],
  "severe-disease": ["PfEMP1", "EPCR-CD36", "PfRh5"],
  "host-immunity": ["CSP", "PfCelTOS", "PfRh5", "Pfs25", "Pfs230", "PfEMP1"],
};

const VECTOR_TARGETS = new Set(["doublesex", "chitinase"]);
const ANTIGEN_TARGETS = new Set(["CSP", "Pfs25", "Pfs230", "Pfs48-45", "PfEMP1", "PfRh5", "PfAMA1", "PfCelTOS"]);
const ANTIBODY_TARGETS = new Set([...ANTIGEN_TARGETS, "EPCR-CD36"]);
const VECTOR_MODALITIES = new Set(["gene-drive", "population-edit", "paratransgenesis", "wolbachia", "sit-rnai"]);
const VACCINE_MODALITIES = new Set(["subunit-vaccine", "mrna-vaccine", "saRNA-vaccine", "whole-sporozoite", "genetically-attenuated", "viral-vector"]);
const ANTIBODY_MODALITIES = new Set(["monoclonal", "bispecific", "nanobody"]);
const DIRECT_ACTING = new Set(["small-molecule", "prodrug", "nanoparticle", "peptide", "natural-product"]);

/** Does the chosen modality make biological sense against the chosen target? */
export function modalityTargetValidity(modalityId, targetId) {
  if (VECTOR_MODALITIES.has(modalityId)) return VECTOR_TARGETS.has(targetId) ? 0.95 : 0.42;
  if (VACCINE_MODALITIES.has(modalityId)) return ANTIGEN_TARGETS.has(targetId) ? 0.95 : 0.55;
  if (ANTIBODY_MODALITIES.has(modalityId)) return ANTIBODY_TARGETS.has(targetId) ? 0.95 : 0.58;
  if (DIRECT_ACTING.has(modalityId) || modalityId === "prodrug") {
    if (VECTOR_TARGETS.has(targetId) || targetId === "EPCR-CD36") return 0.6;
    if (ANTIGEN_TARGETS.has(targetId)) return 0.8;
    return 0.95;
  }
  if (modalityId === "host-directed" || modalityId === "microbiome") return 0.88;
  return 0.82;
}

/** Is the chosen target biologically plausible at the chosen stage? */
export function targetStageValidity(stageId, targetId, modalityId) {
  let stageV;
  if (stageId === "multi-stage") stageV = 0.94;
  else {
    const list = STAGE_HAS_TARGET[stageId];
    stageV = !list ? 0.82 : (list.includes(targetId) ? 0.95 : 0.58);
  }
  if (!modalityId) return stageV;
  const modV = modalityTargetValidity(modalityId, targetId);
  return Math.min(stageV, modV);
}

/**
 * Reason more deeply about an idea. Each layer asks a real question, checks
 * the idea's own components, and adjusts a refined promise. Returns the idea
 * annotated with its reasoning trace; it does not mutate the input.
 */
export function thinkDeeper(idea, { depth = 4, problem = MALARIA } = {}) {
  const layers = [];
  const c = idea.components;
  let refined = idea.potential;
  let confidence = 0.5;
  const openQuestions = [];

  const maxDepth = Math.min(depth, DEEP_QUESTIONS.length);
  for (let d = 0; d < maxDepth; d++) {
    const { key, question } = DEEP_QUESTIONS[d];
    let finding = "";
    let delta = 0;
    let verdict = "supports";

    if (key === "mechanism") {
      const validity = targetStageValidity(c.stage.id, c.target.id, c.modality.id);
      finding = validity >= 0.9
        ? `${c.target.label} is essential and expressed during ${c.stage.label}; ${c.modality.label} can engage it there.`
        : validity >= 0.65
          ? `${c.modality.label} can plausibly act on ${c.target.label}, but the link to ${c.stage.label} needs evidence.`
          : `${c.modality.label} does not naturally engage ${c.target.label} at ${c.stage.label} — the mechanism is biologically mismatched.`;
      delta = (validity - 0.8) * 0.08;
      if (validity < 0.7) { verdict = "concern"; openQuestions.push("Re-pair the modality with a target it can actually engage at this stage."); }
      confidence = Math.max(confidence, 0.62);
    } else if (key === "priorArt") {
      const related = relatedThoughts(idea, problem);
      finding = related.length
        ? `Builds on ${related.length} recorded thought(s): ${related.map((t) => t.id + " " + t.thread).join("; ")}. Novelty comes from the full combination, not any single component.`
        : "No recorded human/AI thought covers this combination; it is genuinely unexplored territory.";
      delta = related.length ? 0.004 : 0.012;
      confidence = Math.max(confidence, 0.66);
    } else if (key === "resistance") {
      const barrier = resistanceBarrier(c);
      finding = barrier >= 0.85
        ? `Resistance barrier is high (${c.resistance.label}): ${barrierNote(c)} — the parasite would need multiple independent changes.`
        : `Resistance barrier is modest (${c.resistance.label}): ${barrierNote(c)} — single-step escape is plausible without reinforcement.`;
      delta = (barrier - 0.8) * 0.05;
      if (barrier < 0.72) { verdict = "concern"; openQuestions.push("Reinforce with a second independent target or transmission-blocking partner."); }
      confidence = Math.max(confidence, 0.72);
    } else if (key === "delivery") {
      const access = accessNote(c);
      finding = access.finding;
      delta = access.delta;
      if (access.delta < 0) { verdict = "refine"; openQuestions.push("Simplify delivery for low-adherence, low-healthcare settings."); }
      confidence = Math.max(confidence, 0.76);
    } else if (key === "safety") {
      const concern = safetyNote(c);
      finding = concern.finding;
      delta = concern.delta;
      if (concern.delta < 0) { verdict = "refine"; openQuestions.push("Add a safety mitigation for the vulnerable group."); }
      confidence = Math.max(confidence, 0.8);
    } else if (key === "measurement") {
      const ok = ["insilico-7", "chmi", "field-rct", "digital-twin"].includes(c.evidence.id);
      finding = ok
        ? `${c.evidence.label} gives a clear readout for ‘${c.endpoint.label}’, testable on 7 world-copies and 3D-and-above matter states.`
        : `${c.evidence.label} is informative but slower to yield a decisive readout for ‘${c.endpoint.label}’.`;
      delta = ok ? 0.01 : -0.01;
      confidence = Math.max(confidence, 0.84);
    } else if (key === "scale") {
      const sc = c.scaleUp.q;
      finding = sc >= 0.86
        ? `Manufacturing via ${c.scaleUp.label} with ${c.formulation.label} is compatible with 8.33B-world deployment.`
        : `Manufacturing via ${c.scaleUp.label} (${c.formulation.label}) is feasible but cost or cold-chain could limit coverage.`;
      delta = (sc - 0.84) * 0.05;
      confidence = Math.max(confidence, 0.88);
    } else if (key === "killCriteria") {
      const kill = killCriteria(c);
      finding = kill;
      delta = 0.006;
      confidence = Math.max(confidence, 0.92);
    }

    refined = clamp01(refined + delta);
    layers.push({ depth: d + 1, key, question, finding, verdict, delta: +delta.toFixed(5), confidence: +confidence.toFixed(3) });
  }

  return {
    ...idea,
    depth: layers.length,
    layers,
    refinedPotential: refined,
    reasoningConfidence: confidence,
    openQuestions,
  };
}

function relatedThoughts(idea, problem) {
  const c = idea.components;
  const ids = new Set(problem.thoughts.map((t) => t.id));
  void ids;
  const threads = [];
  const s = `${c.stage.id} ${c.modality.id} ${c.target.id} ${c.delivery.id}`;
  const match = (t) => {
    const txt = (t.thread + " " + t.thought + " " + t.gap).toLowerCase();
    if (c.modality.id.includes("gene") && /gene|vector|mosquito|drive/.test(txt)) return true;
    if (/vaccine|mrna|sporozoite|monoclonal/.test(s) && /vaccin|antibod|immun|sporozoite/.test(txt)) return true;
    if (/resistance|multi-target|high-barrier|dual-site/.test(s) && /resistance|combination|artemisinin/.test(txt)) return true;
    if (/delivery|depot|oral/.test(c.delivery.id) && /long-acting|adherence|delivery|formulation/.test(txt)) return true;
    if (/gametocyte|Pfs|mosquito-midgut/.test(s) && /transmission|Pfs|gamet/.test(txt)) return true;
    if (/hypnozoite|vivax|tafenoquine/.test(s) && /vivax|hypnozoite|radical|tafenoquine/.test(txt)) return true;
    if (/diagnostic|monitoring|genomic/.test(c.monitoring.id + c.safety.id) && /diagnostic|surveillance|genomic/.test(txt)) return true;
    return false;
  };
  for (const t of problem.thoughts) if (match(t)) threads.push(t);
  return threads.slice(0, 4);
}

function resistanceBarrier(c) {
  const base = c.resistance.q;
  const synergy = c.synergy.id === "none-synergy" ? 0 : 0.08;
  const stageBonus = c.stage.id === "multi-stage" ? 0.06 : 0;
  return clamp01(base + synergy + stageBonus);
}

function barrierNote(c) {
  if (c.synergy.id === "none-synergy") return "single-agent pressure";
  return `paired with ${c.synergy.label}`;
}

function accessNote(c) {
  const d = c.delivery.q;
  const pop = c.population.q;
  const access = 0.6 * d + 0.25 * pop + 0.15 * c.formulation.q;
  if (access >= 0.85) {
    return { finding: `${c.delivery.label} with ${c.population.label} reaches low-healthcare and low-adherence groups directly.`, delta: 0.012 };
  }
  if (access >= 0.76) {
    return { finding: `${c.delivery.label} is workable through ${c.population.label}, though remote settings need support.`, delta: 0.004 };
  }
  return { finding: `${c.delivery.label} + ${c.population.label} depends on health-system capacity that is weakest where malaria burden is highest.`, delta: -0.012 };
}

function safetyNote(c) {
  const vuln = ["pregnant", "children-under-5", "g6pd-deficient", "malnourished", "immunosuppressed", "elderly"].includes(c.host.id);
  const designed = ["g6pd-screen", "pregnancy-safe", "paediatric-dose", "no-hemolysis", "wide-margin"].includes(c.safety.id);
  if (vuln && !designed) {
    return { finding: `${c.host.label} are vulnerable but ${c.safety.label} does not directly mitigate the risk.`, delta: -0.015 };
  }
  if (vuln && designed) {
    return { finding: `${c.host.label} are protected by ${c.safety.label}; the risk is designed out.`, delta: 0.01 };
  }
  return { finding: `${c.safety.label} plus ${c.monitoring.label} gives acceptable safety monitoring for ${c.host.label}.`, delta: 0.006 };
}

function killCriteria(c) {
  const fast = ["insilico-7", "chmi", "organoid"].includes(c.evidence.id);
  return `Falsify quickly via ${c.evidence.label}: shelve if ${c.endpoint.label} fails in the 7-world-copy simulation, if resistant mutants arise at >1% in ${c.parasite.label}, or if ${c.host.label} show safety signals; otherwise promote to ${fast ? "field validation" : "confirmatory trials"}.`;
}

// ===========================================================================
// 5. SIMULATOR FOR A CRAFTED IDEA
// ---------------------------------------------------------------------------
// The mechanism is evaluated per character and matter state, exactly like a
// drug in the existing 7-world-copy simulator. Design quality changes the
// base efficacy; vector-stage ideas depend on the character's climate and
// environment; host-directed ideas depend on host immunity/genes; delivery
// quality buffers low adherence and weak healthcare access.
// ===========================================================================

export function simulatorForIdea(idea) {
  const c = idea.components;
  const potential = idea.refinedPotential ?? idea.potential;
  // Nonlinear efficacy curve: the gap between a good design and an excellent
  // one is decisive in the clinic. Ordinary designs (p ~ 0.80-0.88) clear
  // parasites only partially; designs that survive deep reasoning (p >= 0.90)
  // approach radical cure.
  const efficacy = potential >= 0.9
    ? 0.95 + (potential - 0.9) * (0.999 - 0.95) / 0.06
    : potential >= 0.7
      ? 0.7 + (potential - 0.7) * (0.95 - 0.7) / 0.2
      : 0.3 + (potential - 0.3) * 0.4 / 0.4;
  const baseEfficacy = Math.max(0, Math.min(0.999, efficacy)) * (0.6 + 0.4 * targetStageValidity(c.stage.id, c.target.id, c.modality.id));
  const vectorStage = ["aquatic-vector", "adult-vector", "mosquito-midgut", "mosquito-salivary", "gametocyte"].includes(c.stage.id)
    || ["gene-drive", "population-edit", "paratransgenesis", "wolbachia", "sit-rnai"].includes(c.modality.id);
  const hostStage = c.stage.id === "host-immunity" || c.modality.id === "host-directed";
  const adherenceSensitive = c.timing.id === "seven-day" || c.timing.id === "three-day" || c.delivery.id === "oral-course";

  return (input) => ({
    accuracy: Math.min(0.999, potential),
    cost: idea.cost,
    mechanism: (char, matter) => {
      let v = baseEfficacy;

      // Climate / vector ecology: vector-stage ideas work best where the
      // vector and transmission are intense (tropical/equatorial climates).
      if (vectorStage) {
        const clim = char.climate ?? "temperate";
        const tropical = clim === "tropical" || clim === "hot-humid";
        v *= tropical ? 1.0 : 0.88;
        if (char.geology === "tropical-rural" || char.geology === "equatorial-urban") v = Math.min(0.999, v * 1.01);
      }

      // Delivery & adherence: a single-dose/depot design buffers weak access
      // and low adherence; a 3-7 day oral course does not.
      if (adherenceSensitive) {
        v *= 0.86 + 0.14 * (char.behavior?.adherence ?? 0.8);
        v *= 0.88 + 0.12 * (char.healthcare ?? 0.5);
      } else if (c.delivery.id === "oral-single" || c.delivery.id === "depot-injection") {
        v *= 0.985 + 0.015 * (char.healthcare ?? 0.5);
      } else {
        v *= 0.94 + 0.06 * (char.healthcare ?? 0.5);
      }

      // Host-directed / host-immunity designs depend on the person's immune
      // robustness; direct-acting drugs do not.
      if (hostStage) {
        v *= 0.82 + 0.18 * (char.ability ?? 0.6);
        if (char.gene === "HLA-B*57" || char.gene === "CCR5Δ32") v = Math.min(0.999, v * 1.02);
      }

      // Protective host factors give a small real-world bump for prevention.
      if (c.stage.id === "liver-pre-erythrocytic" || c.stage.id === "sporozoite-inoculation") {
        v += (1 - (char.susceptibility ?? 0.5)) * 0.015;
      }

      // 3D-and-above matter states: exotic conditions slightly reduce
      // biochemical efficacy, never below a floor set by the design.
      if (matter && matter.dim > 3) v -= 0.004 * (matter.dim - 3);

      return Math.max(0, Math.min(0.999, v));
    },
  });
}

// helpers
function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

export default {
  MALARIA, CRAFT_AXES, AXIS_ORDER, totalIdeas, totalIdeasLabel, totalIdeasString,
  craftAxes, ideaAt, measureIdea, explode, ideasFromBase, thinkDeeper,
  ingestThoughts, simulatorForIdea, targetStageValidity,
};
