// Life Database – Biological Classification & Organism Models
// ----------------------------------------------------------------------------
// The Ã† needs a "biological knowledge base" to reason about organisms in
// simulation. This module defines:
//
//   1. The CLASSIFICATION HIERARCHY:
//        Kingdom → Phylum → Class → Order → Family → Genus → Species
//      Each level carries a name + the distinguishing traits at that level.
//      Species are identified by BINOMIAL NOMENCLATURE (genus + species).
//
//   2. A CATALOG of "the possible number of living things you can find."
//      This is not just animals. It spans every kingdom of life:
//        - Animalia   (mammals, birds, reptiles, insects, fish, etc.)
//        - Plantae    (trees, flowers, grasses, algae, fungi-adjacent)
//        - Fungi      (mushrooms, yeasts, molds)
//        - Protista   (algae, protozoa, diatoms, slime molds)
//        - Monera/Bacteria (bacteria, archaea, cyanobacteria)
//        - plus: viruses (strictly not "living" but the Ã† must model them),
//                  lichens (symbioses), biofilms, etc.
//
//   3. The CELL-LEVEL ORGANISM BUILD that the user asked for:
//        cell → tissues → organs → organ-systems → the whole organism
//      Every organism in this catalog is described at the cell level so the
//      Ã† can "build" it the same way it builds the two human prototypes:
//        bones → vessels (veins, nerves, lymph) → tissues → fluids.
//      The more detailed entries (the two humans + a handful of model
//      organisms) carry a full "organs" tree; the rest carry a compact
//      summary that still names the systems present.
//
//   4. The TWO HUMAN PROTOTYPES the user asked to build first:
//        - "protomale"   → a male *Homo sapiens*
//        - "protofemale" → a female *Homo sapiens*
//      These are the reference organisms the Ã† uses to derive every other
//      character in its simulation.

import { mulberry32 } from "./rng.js";

// ---------------------------------------------------------------------------
// 1. CLASSIFICATION HIERARCHY
// ---------------------------------------------------------------------------
export const HIERARCHY = [
  {
    level: "Kingdom",
    note: "Broadest division of life. The Ã† builds every organism from here down.",
  },
  {
    level: "Phylum",
    note: "Body plan. (Animalia) chordate vs. arthropod vs. mollusc; (Plantae) angiosperm vs. fern; (Fungi) basidiomycete vs. ascomycete.",
  },
  {
    level: "Class",
    note: "Mammalia, Aves, Insecta, Liliopsida, Basidiomycota, etc.",
  },
  {
    level: "Order",
    note: "Primates, Carnivora, Passeriformes, Poales, Agaricales …",
  },
  {
    level: "Family",
    note: "Hominidae, Felidae, Muscidae, Poaceae …",
  },
  {
    level: "Genus",
    note: "The first word of the binomial. Homo, Felis, Pan, Oryza, Saccharomyces …",
  },
  {
    level: "Species",
    note: "BINOMIAL: genus + species (italicised). Homo sapiens, Felis catus, Oryza sativa …",
  },
];

// C helper for rank objects: C(kingdom, phylum, class, order, family, genus)
const C = (k, p, cl, o, f, g) => ({ kingdom: k, phylum: p, class: cl, order: o, family: f, genus: g });

// ---------------------------------------------------------------------------
// 2. LIVING-THINGS CATALOG
//    Each entry: binomial, rank, traits, cellLevel, weight, plus now:
//      nutrition, respiration, gaseousExchange, excretion,
//      growthDevelopment, reproduction, irritability, movement
//      plus deeper knowledge: cellPhysiology, homeostasis, ecology,
//      genetics, evolution, reception, responseCoordination, supportMovement.
// ---------------------------------------------------------------------------

export const LIVING_THINGS = [

// ============ MONERA (BACTERIA + ARCHAEA) ============
{
  binomial: "Escherichia coli",
  rank: C("Monera", "Proteobacteria", "Gammaproteobacteria", "Enterobacterales", "Enterobacteriaceae", "Escherichia"),
  traits: [
    "ubiquitous gut bacterium; model organism",
    "aerobic/anaerobic; 4.6 Mb genome",
    "~20% genes shared with humans",
    "biofilm-forming; fimbriae; flagella",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; organic matter in gut; absorbs nutrients from intestinal content",
  respiration: "anaerobic/facultative aerobic; respiratory metabolism; adapts to oxygen availability",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; facultative anaerobic",
  excretion: "no dedicated excretory organs; cellular metabolite export + diffusion; waste in fecal matter",
  growthDevelopment: "binary fission; rapid division under optimal conditions; cell cycle regulated",
  reproduction: "binary fission; asexual; population expands rapidly by division",
  irritability: "sensory-driven; chemosensing + quorum sensing; responds to environmental chemicals",
  movement: "flagellum-mediated swimming; directional movement toward nutrients; biofilm formation",
  // Deeper biological knowledge
  cellPhysiology: "prokaryote; cell wall (peptidoglycan) + outer membrane; no mitochondria; aerobic/anaerobic metabolism",
  homeostasis: "ion + pH homeostasis; osmotic balance; membrane fluidity regulation",
  ecology: "gut microbiome; global distribution in human intestines; mutualist + pathobiont; biofilm formation on mucosa",
  genetics: "prokaryote; circular chromosome ~4.6 Mb; ~20% genes shared with humans; horizontal gene transfer; plasmid exchange",
  evolution: "billions of years of bacterial evolution; model organism for genetics; adaptability + antibiotic resistance development",
  reception: "no nervous; chemosensing + quorum sensing; gene regulation responds to environment",
  responseCoordination: "no neural; signaling molecules + quorum sensing; population-density-dependent behavior",
  supportMovement: "flagellum + rotary motor; directional swimming; biofilm spread colony expansion",
  cellLevel: [
    "no bones; cell wall (peptidoglycan) + outer membrane",
    "no vascular; cell-to-cell diffusion + chemotaxis",
    "no nervous; chemosensing + quorum sensing",
    "tissues: unicellular prokaryote; fluids: cytoplasm, periplasm",
  ],
  weight: 1e-12,
},
{
  binomial: "Mycobacterium tuberculosis",
  rank: C("Monera", "Actinobacteria", "Actinomycetia", "Corynebacteriales", "Mycobacteriaceae", "Mycobacterium"),
  traits: [
    "Tuberculosis; ~1 billion humans carry it",
    "~20% genes shared with humans",
    "acid-fast; latent infection; 4-6 week culture",
  ],
  // Fundamental life processes
  nutrition: "obligate aerobe; grows in alveolar macrophages; parasitizes human host tissue",
  respiration: "obligate aerobic; respiratory metabolism requires constant oxygen; slow-growing",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; aerobic metabolism requires O₂",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste secreted into host tissue",
  growthDevelopment: "slow division; doubling time 15-20 hours; forms colonies after 2-3 weeks; persistent infection",
  reproduction: "binary fission; asexual; slow-growing mycobacterium replicates gradually",
  irritability: "host immune evasion; latent + active infection states; responds to host immune pressure",
  movement: "no locomotion; surface adhesion + host tissue colonization; biofilm formation in lungs",
  // Deeper biological knowledge
  cellPhysiology: "mycobacterial; waxy cell wall (mycolic acid) resists phagocytosis; pathogenic adaptation; acid-fast staining property",
  homeostasis: "osmotic balance; mycolic acid layer maintains integrity; adapts to host environment",
  ecology: "human pathogen; tuberculosis disease; airborne transmission; latent infection in one-third of humanity",
  genetics: "prokaryote; ~4.4 Mb genome; ~20% genes shared with humans; drug resistance mutations arise; genome stability",
  evolution: "mycobacterium; tuberculosis co-evolution with humans; zoonotic + human-adapted lineages; drug resistance evolution",
  reception: "no nervous; chemosensing; responds to host chemical signals; immune modulation",
  responseCoordination: "no neural; virulence factor regulation; host interaction pathways; persisters form under stress",
  supportMovement: "no locomotion; host tissue adhesion + colonization; biofilm formation in lung tissue",
  cellLevel: [
    "no bones; waxy cell wall (mycolic acid)",
    "no vascular; cell-to-cell diffusion + chemotaxis",
    "no nervous; chemosensing",
    "tissues: unicellular prokaryote; fluids: cytoplasm, periplasm",
  ],
  weight: 1e-12,
},
{
  binomial: "Bacillus subtilis",
  rank: C("Monera", "Firmicutes", "Bacilli", "Bacillales", "Bacillaceae", "Bacillus"),
  traits: [
    "soil bacterium; model for prokaryotic development",
    "spore-forming; ~1.5 Mb genome",
    "~15% genes shared with humans",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; soil organic matter; decomposes plant + animal material",
  respiration: "aerobic; respiratory metabolism; forms endospores under stress",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; aerobic when oxygen available",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste into soil",
  growthDevelopment: "binary fission; sporulation under stress; endospore formation protects DNA",
  reproduction: "binary fission; asexual; spore formation ensures survival",
  irritability: "stress-response; nutrient depletion; sporulation triggered by adverse conditions",
  movement: "motile via flagellum; chemotaxis toward nutrients; surface translocation",
  // Deeper biological knowledge
  cellPhysiology: " Firmicutes; endospore formation; bipolar location of spores; cell wall peptidoglycan; sporulation gene regulation",
  homeostasis: "ion + pH balance; osmotic regulation; spore coat protects DNA during dormancy",
  ecology: "soil bacterium; plant root association; model for sporulation + development; widespread in soil",
  genetics: "prokaryote; ~4.2 Mb genome; ~15% genes shared with humans; sporulation genes well-studied; plasmid-mediated transfer",
  evolution: "bacillus; soil bacterium; sporulation evolution; model for developmental biology; environmental adaptation",
  reception: "no nervous; chemosensing; sporulation response to environmental cues",
  responseCoordination: "no neural; sporulation gene regulatory network; population response to stress",
  supportMovement: "flagellum + rotary motor; swimming; surface translocation; biofilm spread",
  cellLevel: [
    "no bones; thick peptidoglycan + spore coat",
    "no vascular; cell-to-cell diffusion + chemotaxis",
    "no nervous; chemosensing",
    "tissues: unicellular prokaryote; fluids: cytoplasm, spore core",
  ],
  weight: 1e-12,
},
{
  binomial: "Staphylococcus aureus",
  rank: C("Monera", "Firmicutes", "Bacilli", "Bacillales", "Staphylococcaceae", "Staphylococcus"),
  traits: [
    "skin + wound pathogen; MRSA is a major concern",
    "~15% genes shared with humans",
    "biofilm-forming; toxin-producing",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; skin surface organic matter; wound exudate; parasitizes host tissue",
  respiration: "facultative anaerobic; respiratory metabolism + fermentative metabolism; switches based on oxygen",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; facultative anaerobic metabolism",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste into/onto host skin",
  growthDevelopment: "binary fission; rapid division; forms clusters (grape-like); colony established quickly",
  reproduction: "binary fission; asexual; rapid population growth on host tissue",
  irritability: "host immune evasion; toxin production; antibiotic resistance; surface adhesion",
  movement: "no locomotion; surface adhesion + host colonization; biofilm formation on skin + wounds",
  // Deeper biological knowledge
  cellPhysiology: " Firmicutes; pathogenic strain; protein A + protein A mimicry; toxin production genes; surface protein regulation",
  homeostasis: "ion + pH balance; biofilm formation; antibiotic resistance determinants",
  ecology: "skin + wound pathogen; hospital-acquired infection; MRSA major concern; commensal on skin normally",
  genetics: "prokaryote; ~2.8 Mb genome; ~15% genes shared with humans; toxin genes + antibiotic resistance plasmids; horizontal transfer",
  evolution: "staphylococcus; pathogen evolution; antibiotic resistance emergence; hospital-associated + community-associated MRSA lineages",
  reception: "no nervous; chemosensing; surface protein recognition; antibiotic resistance triggers",
  responseCoordination: "no neural; virulence factor regulation; quorum sensing; biofilm formation coordination",
  supportMovement: "no locomotion; surface adhesion + host colonization; biofilm formation on skin + wounds",
  cellLevel: [
    "no bones; thick peptidoglycan + S-layer",
    "no vascular; cell-to-cell diffusion + chemotaxis",
    "no nervous; chemosensing",
    "tissues: unicellular prokaryote; fluids: cytoplasm, periplasm",
  ],
  weight: 1e-12,
},
{
  binomial: "Deinococcus radiodurans",
  rank: C("Monera", "Deinococcus-Thermus", "Deinococci", "Deinococcales", "Deinococcaceae", "Deinococcus"),
  traits: [
    "conan-one; extremely radiation-resistant",
    "DNA repair machinery; ~15% genes shared with humans",
    "desiccation + high-temperature tolerant",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; soil + water; radiotolerant metabolism decomposes organic compounds",
  respiration: "aerobic; respiratory metabolism; extreme radiotolerance protects DNA from radiation",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; radioresistant metabolism",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste into environment",
  growthDevelopment: "binary fission; radioresistant; forms tetrads + clusters under favorable conditions",
  reproduction: "binary fission; asexual; radiation-resistant survival ensures persistence",
  irritability: "radioresistance; desiccation tolerance; environmental stress response activates defense",
  movement: "no locomotion; surface colonization; biofilm formation; aggregated colonies",
  // Deeper biological knowledge
  cellPhysiology: "Deinococcus-Thermus; exceptional DNA repair mechanisms; multiple chromosome copies; radioresistance proteins protect genetic material",
  homeostasis: "ion + pH balance; desiccation protection; radioresistance mechanisms maintain integrity",
  ecology: "soil + water; extreme radiation resistance; potable water treatment; bioremediation candidate",
  genetics: "prokaryote; ~2.6 Mb genome; ~15% genes shared with humans; DNA repair proteins multi-copy; genome stability extreme",
  evolution: "deinococcus; radiation resistance evolution; extreme DNA repair; bioremediation + waste treatment applications",
  reception: "no nervous; chemosensing; radiation stress response; environmental cue detection",
  responseCoordination: "no neural; DNA repair regulation; stress response pathways; persister cell formation",
  supportMovement: "no locomotion; surface colonization; biofilm formation; aggregated colonies form",
  cellLevel: [
    "no bones; thick peptidoglycan + S-layer",
    "no vascular; cell-to-cell diffusion",
    "no nervous; chemosensing",
    "tissues: unicellular prokaryote; fluids: cytoplasm, periplasm",
  ],
  weight: 1e-12,
},
{
  binomial: "Halobacterium salinarum",
  rank: C("Monera", "Archaea", "Euryarchaeota", "Halobacteriales", "Halobacteriaceae", "Halobacterium"),
  traits: [
    "extremophilic archaeon; lives in high-salt environments",
    "retinal-binding photoreceptors",
    "~10% genes shared with humans",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; high-salt aquatic; light-driven energy metabolism bacteriorhodopsin generates proton gradient",
  respiration: "anaerobic; bacteriorhodopsin + phototrophy; light-driven proton pumps generate ATP without oxygen",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; light-driven energy metabolism",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste into high-salt environment",
  growthDevelopment: "binary fission; halophilic; optimal growth at high salt concentration 2-5M NaCl",
  reproduction: "binary fission; asexual; halophilic conditions maintain population",
  irritability: "phototaxis; light-driven movement; environmental stress response",
  movement: "no locomotion; phototaxis toward light; surface adhesion in salt crust",
  // Deeper biological knowledge
  cellPhysiology: "archaeon; halophilic; bacteriorhodopsin membrane protein; retinal + pigment generates energy; salt-adapted membrane composition",
  homeostasis: "ionic balance; extreme salt tolerance; membrane composition adapts to high NaCl concentration",
  ecology: "extremophile; salt ponds + saline lakes; high-density populations; blooms in saturated salt",
  genetics: "archaea; ~2.17 Mb genome; ~10% genes shared with humans; halobacterial-specific genes; unique replication",
  evolution: "archaea; halophile evolution; extreme environment adaptation; saline habitat specialization",
  reception: "no nervous; bacteriorhodopsin + phototaxis; light detection + environmental cues",
  responseCoordination: "no neural; light-driven signaling; environmental stress response coordinates population",
  supportMovement: "no locomotion; phototaxis + surface adhesion in salt environments",
  cellLevel: [
    "no bones; S-layer (no peptidoglycan)",
    "no vascular; diffusion + chemotaxis",
    "no nervous; chemical signaling",
    "tissues: unicellular prokaryote (archaeon); fluids: cytoplasm, periplasm",
  ],
  weight: 1e-12,
},
{
  binomial: "Prochlorococcus marinus",
  rank: C("Monera", "Cyanobacteria", "Oxycoccus", "Prochlorococcales", "Prochlorococcaceae", "Prochlorococcus"),
  traits: [
    "smallest free-living organism; most abundant on Earth",
    "photosynthetic; ~7% genes shared with humans",
    "oceanic; primary producer",
  ],
  // Fundamental life processes
  nutrition: "photoautotrophic; cyanobacterial photosynthesis; uses light + CO₂; primary producer oceanic",
  respiration: "anaerobic/facultative; respiratory metabolism; gill-like structure not applicable; oxygen from photosynthesis",
  gaseousExchange: "no specialized respiratory organs; gas exchange across cell membrane; photosynthetic O₂ production",
  excretion: "no dedicated excretory organs; cellular metabolite export; waste into ocean",
  growthDevelopment: "binary fission; rapid division; optimal light + nutrient conditions trigger division",
  reproduction: "binary fission; asexual; rapid population expansion in optimal conditions",
  irritability: "phototaxis; light-driven movement; optimal light intensity range",
  movement: "no locomotion; ocean currents + diffusion; buoyancy regulation positions in water column",
  // Deeper biological knowledge
  cellPhysiology: "cyanobacterium; thylakoid membranes + S-layer; oxygenic photosynthesis; smallest free-living genome streamlined",
  homeostasis: "ionic balance; osmotic tolerance; marine osmoregulation in ocean salinity",
  ecology: "oceanic; most abundant photosynthetic organism on Earth; primary producer + carbon fixation base of food web",
  genetics: "cyanobacterium; ~2.4 Mb genome; ~7% genes shared with humans; picoplankton genome streamlined; horizontal gene transfer",
  evolution: "cyanobacterium; marine evolution; oceanic adaptation; primary producer origin of oxygenic photosynthesis",
  reception: "no nervous; phototaxis; light sensor + spectral adaptation; oceanic environmental cues",
  responseCoordination: "no neural; light-sensing + circadian; population dynamics + growth response to light/nutrients",
  supportMovement: "no locomotion; ocean currents + diffusion; buoyancy regulation positions in water column",
  cellLevel: [
    "no bones; thylakoid membranes + S-layer",
    "no vascular; diffusion + phototaxis",
    "no nervous; chemical signaling",
    "tissues: unicellular prokaryote; fluids: cytoplasm, thylakoid lumen",
  ],
  weight: 1e-15,
},

// ============ ANIMALIA — CHORDATA ============
{
  binomial: "Homo sapiens",
  rank: C("Animalia", "Chordata", "Mammalia", "Primates", "Hominidae", "Homo"),
  traits: [
    "bipedal, fully upright",
    "fully developed neocortex",
    "opposable thumb, tool use, language",
    "broad diet (omnivore)",
    "viviparous, ~9-month gestation",
    "two sex forms: protomale, protofemale (see PROTOTYPES below)",
  ],
  // Fundamental life processes — all living things have these
  nutrition: "omnivorous diet; diverse plant + animal matter; cooking & food processing",
  respiration: "pulmonary gaseous exchange; lungs with alveolar surface area ~70 m²",
  gaseousExchange: "alveolar-capillary diffusion O₂/CO₂; breath rate ~12-20/min",
  excretion: "renal + integumentary; kidneys + skin + lungs + fecesis",
  growthDevelopment: "postnatal growth + puberty; ~20-year full maturity; bone growth plates close ~age 20-25",
  reproduction: "viviparous; sexual reproduction; ~9-month gestation; biparental care",
  irritability: "high; rapid neural response to stimuli; pain, touch, temperature sensing",
  movement: "bipedal locomotion; fine manipulative dexterity; ~30 km/h sprint; endurance walking",
  // Deeper biological knowledge — positive descriptions only
  cellPhysiology: "40 trillion cells; eukaryotic; specialized organelles; mitotic renewal + differentiated tissues",
  homeostasis: "thermoregulation (hypothalamic); osmoregulation (renal); glucose homeostasis (pancreatic)",
  ecology: "global distribution; habitat: all terrestrial biomes; keystone species impact",
  genetics: "diploid 46,XX/46,XY; ~3.2 Gb genome; ~20,000 protein-coding genes; epigenetics active",
  evolution: "Hominidae ~20 Mya; Homo ~2.8 Mya; anatomically modern ~300 kya; culture + technology acceleration",
  reception: "5 special senses (vision, hearing, smell, taste, touch); proprioception; interoception",
  responseCoordination: "neural (∼100 m/s conduction) + hormonal (minutes-hours); endocrine + nervous integration",
  supportMovement: "skeletal (206 bones) + muscular (>600 muscles) + integumentary; leverage + posture + gait",
  cellLevel: [
    "skeleton (206 bones in adult)",
    "cardiovascular (arteries, veins, capillaries, heart)",
    "nervous (brain, spinal cord, peripheral nerves, ganglia)",
    "lymphatic (vessels + nodes + thymus + spleen)",
    "tissues: 4 basic types + all organs",
    "fluids: blood, lymph, CSF, urine, sweat, saliva, mucus, pericardial/pleural/peritoneal",
  ],
  weight: 1.0,
},

// ============ ANIMALIA — MAMMALIA (PAN TROGLODYTES) ============
{
  binomial: "Pan troglodytes",
  rank: C("Animalia", "Chordata", "Mammalia", "Primates", "Hominidae", "Pan"),
  traits: [
    "great ape; closest non-human relative to Homo",
    "no language but rich gestural communication",
    "tool use (leaf sponges, hammering)",
    "frugivore/omnivore; ~98.7% DNA shared with humans",
  ],
  // Fundamental life processes
  nutrition: "frugivore/omnivore; fruit, leaves, insects, small vertebrates",
  respiration: "pulmonary gaseous exchange; similar lung structure to humans but smaller relative size",
  gaseousExchange: "alveolar diffusion; breath rate higher than humans proportionally",
  excretion: "renal + integumentary; similar kidney function; urine production",
  growthDevelopment: "juvenile dependency ~3-4 years; sexual maturity ~12-13 years; slower overall growth than humans",
  reproduction: "viviparous; single offspring typically; 8-month gestation; mother-infant bonding",
  irritability: "high; complex emotional behaviors; response to social stimuli",
  movement: "quadrupedal knuckle-walking + bipedal; arboreal; maximum speed ~35 km/h; strong arm swing",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; ~98.7% DNA shared with humans; similar cell types but smaller brain, larger jaw muscles",
  homeostasis: "similar thermoregulation; behavioral thermoregulation (nesting, grooming); seasonal weight fluctuation",
  ecology: "tropical/subropical African forests; primary consumer + occasional predator; social group (fission-fusion)",
  genetics: "diploid ~24 chromosomes; ~2.8 Gb genome; high genetic similarity to humans; similar gene regulation",
  evolution: "Pan-Homo divergence ~6-7 Mya; bipedalism antecedent; retained arboreal adaptations",
  reception: "similar special senses; acute hearing; color vision dichotomy; tactile sensitivity",
  responseCoordination: "neural + hormonal; social coordination critical; grooming + vocalizations",
  supportMovement: "musculoskeletal adapted for knuckle-walking + climbing; shoulder mobility + arm strength; bipedal capability retained but inefficient",
  cellLevel: [
    "skeleton (chimpanzee-like)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types as humans",
    "fluids: blood, lymph, CSF, urine, sweat",
  ],
  weight: 0.9,
},

// ============ ANIMALIA — MAMMALIA (PAN PANISCIBUS) ============
{
  binomial: "Pan paniscus",
  rank: C("Animalia", "Chordata", "Mammalia", "Primates", "Hominidae", "Pan"),
  traits: [
    "bonobo; highly social, matriarchal",
    "uses sex in social conflict resolution",
    "frugivore; ~98.7% DNA shared with humans",
  ],
  // Fundamental life processes
  nutrition: "frugivore; primarily fruit, supplemented with leaves, insects, honey",
  respiration: "pulmonary gaseous exchange; similar to chimpanzee but adapted to forest canopy",
  gaseousExchange: "alveolar diffusion; efficient oxygen uptake in humid forest environment",
  excretion: "renal; similar pattern to chimpanzees; adapted to fruit-rich diet water content",
  growthDevelopment: "juvenile dependency similar to chimpanzees; sexual maturity ~11-12 years; bonobo society influences development",
  reproduction: "viviparous; single offspring; gestation ~8 months; strong mother-infant bond central to bonobo social structure",
  irritability: "high; emotional expressivity; bonobos show empathy and conflict resolution via sex",
  movement: "primarily quadrupedal; arboreal; less knuckle-walking than chimpanzees; more upright posture frequent",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; ~98.7% DNA shared with humans; bonobo-specific epigenetic patterns; similar cell types but finer motor control",
  homeostasis: "similar to chimpanzee; emotional homeostasis important in bonobo social conflict resolution",
  ecology: "tropical/subropical African forests (south of Congo River); primary consumer; fission-fusion social groups; highly peaceful conflict resolution",
  genetics: "diploid ~24 chromosomes; ~2.8 Gb genome; ~98.7% DNA shared with humans; bonobo-specific regulatory differences",
  evolution: "Pan paniscus/Pan troglodytes divergence ~1-2 Mya; bonobo lineage south of Congo River; ecological isolation drove divergence",
  reception: "similar to chimpanzee; acute hearing; color vision; bonobo-specific vocal repertoire for social coordination",
  responseCoordination: "neural + hormonal; bonobo social structure depends on vocal + gestural coordination; grooming networks",
  supportMovement: "musculoskeletal adapted for upright posture + arboreal; less forearm loading than chimpanzee; wrist mobility adapted for manipulation",
  cellLevel: [
    "skeleton (bonobo-like)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types as humans",
    "fluids: blood, lymph, CSF, urine, sweat",
  ],
  weight: 0.9,
},

// ============ ANIMALIA — MAMMALIA (FELIS CATUS) ============
{
  binomial: "Felis catus",
  rank: C("Animalia", "Chordata", "Mammalia", "Carnivora", "Felidae", "Felis"),
  traits: [
    "obligate carnivore; obligate taurine diet",
    "crepuscular hunter; retractable claws",
    "lactose-intolerant as adult; ~90% DNA shared with humans",
  ],
  // Fundamental life processes — positive descriptions only
  nutrition: "obligate carnivore; whole prey; taurine-dependent; cannot synthesize certain amino acids internally",
  respiration: "pulmonary gaseous exchange; efficient lung capacity for high-oxygen pursuit hunting",
  gaseousExchange: "tracheal-bronchial diffusion; rapid breath rate during chase enables sustained oxygen delivery",
  excretion: "renal; concentrated urine; adapted for meat-rich diet nitrogen load processing",
  growthDevelopment: "rapid juvenile growth to adult size; sexual maturity ~5-6 months; full size ~1 year",
  reproduction: "viviparous; seasonal breeding; litter size ~1-8 kittens; altricial young",
  irritability: "high; predatory alertness; startle response; territorial defense",
  movement: "digitigrade locomotion; predatory stalk + chase; rapid acceleration; retractable claws for grip + climb",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; ~90% DNA shared with humans; feline-specific metabolic pathways; obligate carnivore organ adaptations",
  homeostasis: "thermoregulation via panting + grooming; renal water conservation concentrated urine; high-protein metabolism waste processing",
  ecology: "domestic synanthropic; global distribution with humans; predator of small mammals + birds; commensal of human habitation",
  genetics: "diploid 38 chromosomes; ~2.4 Gb genome; ~90% DNA shared with humans; breed-specific diversity extensive",
  evolution: "Felis catus ~10,000 years domestication from Felis lybica; commensal pathway; brain size reduction neoteny",
  reception: "superior low-frequency hearing; whisker tactile system; night vision; olfactory receptor diversity > humans",
  responseCoordination: "neural + hormonal; predatory focus + stalk + chase motor program; rapid reflex arcs",
  supportMovement: "digitigrade musculoskeletal; lumbar spine flexibility; clavicle free for scapular motion; retractable claws + tendon elasticity",
  cellLevel: [
    "skeleton (cat-like; 230 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types; obligate carnivore gut",
    "fluids: blood, lymph, CSF, urine, sweat (minimal), saliva",
  ],
  weight: 0.04,
},

// ============ ANIMALIA — MAMMALIA (CANIS LUPUS FAMILIARIS) ============
{
  binomial: "Canis lupus familiaris",
  rank: C("Animalia", "Chordata", "Mammalia", "Carnivora", "Canidae", "Canis"),
  traits: [
    "domesticated from grey wolf",
    "social pack animal; 42 chromosomes (vs. 46 in humans)",
    "olffactory epithelium 10-100x human",
    "broad omnivore in modern domestic forms",
  ],
  // Fundamental life processes
  nutrition: "broad omnivore; commercial + table food; canine-specific nutrient requirements",
  respiration: "pulmonary gaseous exchange; endurance respiration for sustained activity",
  gaseousExchange: "tracheal-bronchial system; increased respiratory rate during exercise/exertion supports stamina",
  excretion: "renal; adapted to varied diet protein loads; higher water consumption than felids processes nitrogen",
  growthDevelopment: "rapid puppy growth; socialization period 3-16 weeks; sexual maturity ~6-12 months",
  reproduction: "viviparous; dogs can breed year-round; litter size ~3-12 puppies; altricial with maternal care critical",
  irritability: "variable; breed-dependent; alert + responsive to stimuli; trainability varies",
  movement: "digitigrade quadruped; trot + gallop + sprint; endurance locomotion; paw pads + claws for traction",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; 42 chromosomes; canine-specific metabolic pathways; omnivore adaptation from carnivore ancestor",
  homeostasis: "thermoregulation via panting; seasonal coat changes; high activity energy expenditure",
  ecology: "domestic synanthropic; global distribution with humans; pack predator of mammals + birds; working roles (herding, hunting, assistance)",
  genetics: "diploid 42 chromosomes; genome size ~2.8 Gb; breed-specific diversity; selected traits intense artificial selection",
  evolution: "Canis lupus familiaris ~15,000-30,000 years domestication from Canis lupus; commensal pathway; neoteny + neoteny-driven morphology",
  reception: "extreme olfactory acuity (10-100x human); auditory range broader than humans; whisker tactile system; vision motion-sensitive",
  responseCoordination: "neural + hormonal; pack coordination social structure; scent-tracking motor programs; human-collaboration trained behaviors",
  supportMovement: "digitigrade musculoskeletal; thoracic limb free for running + forelimb manipulation; paw pads + claws; social motor coordination",
  cellLevel: [
    "skeleton (canine; 320 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types; carnivore/omnivore gut",
    "fluids: blood, lymph, CSF, urine, sweat (limited), saliva",
  ],
  weight: 0.15,
},

// ============ ANIMALIA — MAMMALIA (ORYCTOLAGUS CUNICULUS) ============
{
  binomial: "Oryctolagus cuniculus",
  rank: C("Animalia", "Chordata", "Mammalia", "Lagomorpha", "Leporipidae", "Oryctolagus"),
  traits: [
    "model organism for pharmacology",
    "herbivore (rabbit); continuous dental growth",
    "coprophagic (re-ingests soft cecotrope)",
  ],
  // Fundamental life processes
  nutrition: "herbivore; grass, leaf, bark, root; continuous tooth growth adapts to abrasive diet",
  respiration: "pulmonary gaseous exchange; nasal respiratory turbinates warm + humidify + conserve water",
  gaseousExchange: "turbinate-mediated heat/moisture exchange; efficient O₂/CO₂ exchange in small body preserves hydration",
  excretion: "renal; concentrated urine; coprophagy re-ingests nutrients + vitamins (B vitamins, cecotropes) recycles essentials",
  growthDevelopment: "precocial at birth; rapid growth; sexual maturity ~4-5 months; lifelong tooth growth continues",
  reproduction: "viviparous; gestation ~31 days; litter size 4-12; altricial young develop in nest",
  irritability: "high; prey animal vigilance; startle + flight response; social grooming bonds maintain group cohesion",
  movement: "digitigrade quadruped; rapid acceleration + zigzag escape; powerful hindleg hop; vertical leap significant for predator avoidance",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; lagomorph-specific metabolic pathways; continuous tooth growth enamel adaptation; cecal fermentation specialization",
  homeostasis: "electrolyte balance critical (high-fiber diet); thermoregulation via ear vasodilation; water conservation via concentrated urine + cecotrope retention preserves fluids",
  ecology: "grassland + meadow; prey species; high reproductive rate; predator (foxes, stoats, birds of prey); burrowing behavior",
  genetics: "diploid 44 chromosomes; genome ~2.7 Gb; similar gene count to humans; litter-associated genetic diversity",
  evolution: "Oryctolagus cuniculus ~4,000 years domestication from wild European rabbit; selected for tameness + coat color; behavioral neoteny",
  reception: "large pinnae (ears) + mobile; high-frequency hearing; olfactory sensitivity; whisker tactile system; panoramic vision (predator detection) scans surroundings",
  responseCoordination: "neural + hormonal; alarm thumping + flight motor program; social grooming + hierarchy coordination",
  supportMovement: "digitigrade hindlimb specialization; powerful quadriceps + Achilles tendon; lumbar spine flexible for hopping; scapula free for forelimb reach",
  cellLevel: [
    "skeleton (lagomorph; 250 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types; herbivore gut with cecum",
    "fluids: blood, lymph, CSF, urine, minimal sweat",
  ],
  weight: 0.02,
},

// ============ ANIMALIA — MAMMALIA (MUS MUSCULUS) ============
{
  binomial: "Mus musculus",
  rank: C("Animalia", "Chordata", "Mammalia", "Rodentia", "Muridae", "Mus"),
  traits: [
    "primary lab model for human genetics",
    "99% genome alignment with humans",
    "nocturnal, omnivore, rapid breeding",
  ],
  // Fundamental life processes
  nutrition: "omnivore; grain + pellet + occasional protein; laboratory chow formulation provides balanced nutrients",
  respiration: "pulmonary gaseous exchange; high metabolic rate supports rapid breathing frequency matches metabolism",
  gaseousExchange: "tracheal-bronchial; minute ventilation high per body mass to support metabolic rate oxygen demand",
  excretion: "renal; rapid urine production; nitrogen waste from high-protein lab diet processes nitrogenous compounds",
  growthDevelopment: "precocial at birth; rapid growth to adult; sexual maturity ~6 weeks; short lifespan accelerates life-stage development",
  reproduction: "viviparous; polyestrous breeding season; litter size ~6-12; multiple litters per year; precocial pups",
  irritability: "high; nocturnal activity + startle response; social ultrasonic vocalizations; curiosity-driven exploration",
  movement: "quadrupedal + vertical climbing; rapid sprint + burrowing; hindlimb jumping; tail balance",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; rapid cell cycle; mouse-specific DNA repair pathways; laboratory inbred strains reduce genetic diversity limits variation",
  homeostasis: "high metabolic rate demands constant nutrient + oxygen supply; temperature regulation via behavioral thermoregulation + huddling",
  ecology: "cosmopolitan synanthropic; grain stores + human habitats; prey species (reptiles, birds, cats); nocturnal niche exploits darkness",
  genetics: "diploid 40 chromosomes; ~2.5 Gb genome; 99% alignment with humans; rapid inbreeding fixation in lab strains",
  evolution: "Mus musculus ~0.5 Mya divergence from other murine; lab strains derived from few founders; artificial selection for docility + disease susceptibility",
  reception: "nocturnal adaptations; ultrasonic vocalizations (songs >20 kHz); whisker tactile system; olfactory bulbs large; nocturnal vision",
  responseCoordination: "neural + hormonal; rapid reflexes + exploratory motor programs; social ultrasonic communication",
  supportMovement: "quadrupedal + vertical climbing; small body + light skeleton; rapid acceleration; tail for balance; whiskers as tactile sensors",
  cellLevel: [
    "skeleton (210 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types",
    "fluids: blood, lymph, CSF, urine, minimal sweat",
  ],
  weight: 0.0003,
},

// ============ ANIMALIA — MAMMALIA (RATTUS NORVEGICUS) ============
{
  binomial: "Rattus norvegicus",
  rank: C("Animalia", "Chordata", "Mammalia", "Rodentia", "Muridae", "Rattus"),
  traits: [
    "brown rat; high disease-carrier risk",
    "continuous dental growth; strong olfactory",
    "urban + wild; highly adaptable",
  ],
  // Fundamental life processes
  nutrition: "omnivore; grain + human waste + protein; adaptable to available food sources exploits whatever available",
  respiration: "pulmonary gaseous exchange; nocturnal + burrow-adapted lung capacity withstands low-oxygen environments",
  gaseousExchange: "tracheal-bronchial; efficient gas exchange in low-oxygen burrow environments where oxygen may be limited",
  excretion: "renal; concentrated urine; adaptable nitrogen waste load to varied diet processes flexibly",
  growthDevelopment: "rapid growth; sexual maturity ~5-6 weeks; continuous adaptation to environment",
  reproduction: "viviparous; prolific breeder; year-round in warm conditions; litter size 6-12; rapid post-natal development accelerates population",
  irritability: "high; neophobic + cautious; sensory-dependent response; auditory + olfactory-driven",
  movement: "quadrupedal + climbing; burrowing + rapid escape; swimming; cautious + exploratory pathing navigates complex spaces",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; rodent-specific metabolic pathways; continuous tooth growth adaptation; biofilm formation genes",
  homeostasis: "osmoregulation adaptation to varied water availability; thermoregulation via behavioral burrowing + huddling",
  ecology: "cosmopolitan synanthropic; urban + wild niches; scavenger + predator; disease vector potential; commensal of humans lives alongside",
  genetics: "diploid 42 chromosomes; ~2.75 Gb genome; high genetic diversity outbred strains; lab selected inbred",
  evolution: "Rattus norvegicus ~3 Mya divergence from other murines; commensal speciation with human expansion; selection for urban adaptability",
  reception: "highly acute olfaction; nocturnal auditory range; vibrissae (whiskers) tactile system; caution-driven sensory processing avoids danger",
  responseCoordination: "neural + hormonal; cautious exploratory motor programs; social huddling + alarm behaviors",
  supportMovement: "plantigrade-to-digitigrade transition; robust locomotion + climbing; spinal flexibility for burrowing; strong incisors + gnawing adaptation",
  cellLevel: [
    "skeleton (~230 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types",
    "fluids: blood, lymph, CSF, urine, minimal sweat",
  ],
  weight: 0.003,
},

// ============ ANIMALIA — INSECTA ============
{
  binomial: "Drosophila melanogaster",
  rank: C("Animalia", "Arthropoda", "Insecta", "Diptera", "Drosophilidae", "Drosophila"),
  traits: [
    "fruit fly; model for genetics",
    "~80% disease-gene homologues with humans",
    "holometabolous life cycle (egg, larva, pupa, adult)",
  ],
  // Fundamental life processes — positive descriptions only
  nutrition: "liquid + semi-liquid fermentation; sugar + yeast; proboscis feeding; model for metabolic pathways processes sugars",
  respiration: "tracheal system; atmospheric oxygen directly via spiracles distributed throughout body",
  gaseousExchange: "spiracles (typically 10 pairs) → tracheae → tracheoles; direct O₂/CO₂ diffusion to tissues; no hemoglobin",
  excretion: "malpighian tubules; nitrogenous waste (uric acid) + osmoregulation; no kidneys; ionic balance",
  growthDevelopment: "holometabolous: egg → larva (3 instars) → pupa → adult; complete metamorphosis; larval growth rapid on rich medium",
  reproduction: "oviparous; egg laying ~10-50 eggs; 8-12 days at 25°C; external fertilization; short reproductive lifespan ~30 days",
  irritability: "sensory-driven response; avoidance learning; phototaxis + thermotaxis; simple nociception",
  movement: "leg locomotion; flight (two wings + halteres); jumping; grooming motor programs",
  // Deeper biological knowledge
  cellPhysiology: "prokaryote-like simplicity + eukaryotic organization; no mitochondria (use aerobic glycolysis); 8 homologous chromosomes; rapid cell cycle; holometamorphic tissue remodeling",
  homeostasis: "water balance via malpighian tubules + cuticular permeability control; osmotic regulation in hemolymph; ion pumps in gut/ tubules",
  ecology: "synanthropic; decaying organic matter + fruit; nutrient recycling; model for population genetics + evolutionary experiments investigates adaptation",
  genetics: "diploid? no — haploid genome sequenced; 4 pairs of chromosomes (X,Y,2,3); ~165 Mb genome; 15,000 protein-coding genes; RNA interference discovered here breakthrough",
  evolution: "Drosophila ~50 Mya radiation; model for speciation + adaptive evolution; pesticide resistance + laboratory evolution experiments tracks change",
  reception: "compound eyes + ocelli; Johnston's organ (antennae) auditory; chemosensory hairs + gustatory sensilla; olfactory receptor repertoire ~60 families detects chemicals",
  responseCoordination: "neural ganglion + ventral nerve cord; segmental ganglia; hormonal + juvenile hormone regulation; behavior genetic dissection analyzes neural circuits",
  supportMovement: "exoskeleton (chitin + protein) + hydrostatic pressure; 3 pairs of legs + 1 pair wings + 2 halteres; muscle tendon system leveraged for flight + jump",
  cellLevel: [
    "exoskeleton (chitin); no internal bones",
    "open circulatory system (hemolymph, no RBCs)",
    "nervous (brain + ventral nerve cord)",
    "tracheal respiratory system; no lymphatic",
    "tissues: 4 basic types; fluids: hemolymph, tracheal fluid",
  ],
  weight: 1e-5,
},

// ============ ANIMALIA — AVES ============
{
  binomial: "Gallus gallus",
  rank: C("Animalia", "Chordata", "Aves", "Galliformes", "Phasianidae", "Gallus"),
  traits: [
    "chicken; primary food + lab model",
    "~60% DNA shared with humans",
    "pneumatic skeleton; air sacs; beak, no teeth",
  ],
  // Fundamental life processes
  nutrition: "omnivore + granivore; grain + seed + insect + vegetable matter; gizzard grinding processes food without teeth",
  respiration: "avian pulmonary gaseous exchange; lungs + air sacs (9+) unidirectional airflow moves air one-way",
  gaseousExchange: "parabronchial lung system; continuous unidirectional airflow; countercurrent gas exchange; highly efficient O₂ extraction maximizes oxygen from each breath",
  excretion: "uricotelic; uric acid paste + minimal water loss; no liquid urine; salt gland optional conserves water",
  growthDevelopment: "precocial chicks; rapid growth; sexual maturity ~4-5 months; downy + feather development sequential matures stepwise",
  reproduction: "oviparous; clutch size 5-12 eggs; 21-day incubation; altricial? precocial chicks hatch mobile; parental care variable depends on conditions",
  irritability: "social alertness; predator alarm calls; hierarchal pecking-order responses; fear + stress behaviors react to environment",
  movement: "terrestrial bipedal + flight; takeoff + landing; flock maneuvering; roosting perches uses perches to rest",
  // Deeper biological knowledge
  cellPhysiology: "avian-specific metabolic pathways; pneumatic bone (air sac extension) lightweight bones have internal air spaces; high metabolic rate for flight + endothermy sustains warm-blooded activity",
  homeostasis: "thermoregulation (feathers + posture); salt/water balance uricotelic; evaporative cooling limited; gape-limited drinking adapts to water availability",
  ecology: "global domestic distribution; omnivore + granivore; agricultural pest + food source; jungle fowl Gallus gallus original habitat SE Asia forests ancestral habitat",
  genetics: "diploid 78 chromosomes; ~1.2 Gb genome; ~60% DNA shared with humans; sex determination ZZ/ZW; prolific layer selection breeds for egg production",
  evolution: "Gallus gallus ~8,000 years domestication from Gallus gallus spadiceus; selected for meat + egg production; flight reduction neoteny reduces flight muscle proportion",
  reception: "uv vision + color; auditory range broader low-freq; visual motion detection; food + predator calls; vocal repertoire ~30 calls communicates",
  responseCoordination: "neural + hormonal; flock coordination alarm calls; maternal vocalizations pre-hatch; endocrinal broodiness regulation hormones trigger sitting",
  supportMovement: "bipedal locomotion + flight; keeled sternum + pectoral muscles (flight) powers wing strokes; pneumatic bones light reduces weight; hindlimb scales + perching adaptation grips perches",
  cellLevel: [
    "skeleton (pneumatic; ~140 fused bones)",
    "cardiovascular (4-chambered), nervous, lymphatic",
    "same 4 tissue types; beak + air sacs",
    "fluids: blood, lymph, CSF, urine (uric acid), mucus",
  ],
  weight: 0.03,
},

// ============ ANIMALIA — AVES (TAENIOPYGIA GUTTATA) ============
{
  binomial: "Taeniopygia guttata",
  rank: C("Animalia", "Chordata", "Aves", "Passeriformes", "Estrildidae", "Taeniopygia"),
  traits: [
    "zebra finch; model for vocal learning",
    "small passerine; omnivore",
    "song learning similar to human speech development",
  ],
  // Fundamental life processes
  nutrition: "omnivore; seed + insect + green plant material; bill-based foraging picks up small items",
  respiration: "avian pulmonary gaseous exchange; lungs + air sacs; unidirectional airflow scaled to small size",
  gaseousExchange: "parabronchial system scaled to small body; continuous unidirectional airflow; efficient O₂ for high metabolic song production energizes vocal muscles",
  excretion: "uricotelic; uric acid paste; minimal water loss essential for small desert-adapted bird conserves every drop",
  growthDevelopment: "altricial hatchlings; parental care + brooding; fledging ~2-3 weeks; sexual maturity ~3 months matures stepwise",
  reproduction: "oviparous; clutch size 4-6 eggs; 12-14 day incubation; biparental care; altricial young hatch naked helpless",
  irritability: "high; social flock behavior; song learning critical period; response to conspecific song recognizes neighbors",
  movement: "perching + hopping + short flights; flock migratory patterns; acrobatic maneuvering navigates complex airspace",
  // Deeper biological knowledge
  cellPhysiology: "avian scaled; song-control neural circuit specialized (HVc, RA, LMAN); metabolic investment in vocal learning; mitochondrial density for sustained song production energizes display",
  homeostasis: "water conservation uricotelic; feather-based thermoregulation; high surface-area-to-volume demands small bird constant foraging never stops eating",
  ecology: "Australian open grassland + scrub; granivore + insectivore; social flocks; song learning cultural transmission passes songs between individuals",
  genetics: "diploid 80 chromosomes; ~1.1 Gb genome; song-learning genes FOXP2 + ESR; vocal learning convergent with humans parallels human speech evolution",
  evolution: "Taeniopygia guttata domesticated + laboratory model; song-learning phylogeny; convergent evolution with human speech pathways parallels human language development",
  reception: "uv vision; auditory frequency + song learning; conspecific song discrimination; vocal learning critical period forms during development",
  responseCoordination: "song-control circuit basal ganglia-thalamo-cortical; mirror-neuron-like vocal learning; motor learning + consolidation during sleep strengthens neural pathways",
  supportMovement: "perching tarsal adaptation; hindlimd toe arrangement anisodactyl; flight muscle pectoral + pelvic specialization adapted for perching and flight",
  cellLevel: [
    "skeleton (passerine; ~180 bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types",
    "fluids: blood, lymph, CSF, urine, mucus",
  ],
  weight: 0.0001,
},

// ============ ANIMALIA — REPTILIA / AMPHIBIA ============
{
  binomial: "Panthera onca",
  rank: C("Animalia", "Chordata", "Reptilia", "Squamata", "Viperidae", "Panthera"),
  traits: [
    "leopard; obligate carnivore; ambush predator",
    "scaly skin (no fur); ectothermic",
    "venomous (in serpentine relatives); no sweat glands",
  ],
  // Fundamental life processes — positive descriptions only
  nutrition: "obligate carnivore; stalk + ambush predation; large prey (vertebrates up to medium-size ungulates) captures and consumes",
  respiration: "pulmonary gaseous exchange; ectothermic metabolic rate modulates breath frequency adjusts to activity level",
  gaseousExchange: "lung ventilation scaled to ambush predator; breath rate modulated by activity + temperature regulates gas exchange",
  excretion: "renal; uricotelic + nitrogenous waste; conserved water in arid environments; no sweat glands prevents water loss retains what's available",
  growthDevelopment: "juvenile growth rate temperature-dependent; sexual maturity ~2-3 years; slow compared to endotherms develops at organism pace",
  reproduction: "viviparous; gestation ~3 months; litter 2-4 cubs; maternal care extensive mother rears offspring extensively",
  irritability: "stimulus-driven; ambush predator vigilance; territory defense; solitary except mating + rearing isolates when not breeding",
  movement: "stalking + ambush predator; powerful locomotive bursts; quadrupedal locomotion; climbing + swimming capability navigates terrain",
  // Deeper biological knowledge
  cellPhysiology: "reptilian metabolic pathways; ectotherm regulation; spotted rosette melanocyte pattern genetics pigment patterns develop genetically; large organ adaptations for intermittent feasting",
  homeostasis: "thermoregulation behavioral (basking + shade); ectotherm temperature dependence; water conservation kidney + skin; no sweat glands prevents water loss retains internal balance",
  ecology: "ambush predator; tropical/sub tropical Americas; solitary stalking territory; keystone predator regulation maintains ecosystem balance",
  genetics: "diploid 38 chromosomes; felid-sized genome; leopard-specific patterns (melanism + rosettes) pigment genetics determines coat pattern",
  evolution: "Panthera onca ~3-3.8 Mya divergence from Panthera lineage; New World dispersal; spotted + melanistic polymorphism adaptive traits survive environments",
  reception: "visual + auditory + vibrissae; nocturnal adaptation; prey detection via movement + scent; territory advertisement scent marking communicates boundaries",
  responseCoordination: "neural + hormonal; solitary stalking motor program; ambush strike + constriction (if applicable) + escape executes hunting sequence",
  supportMovement: "musculoskeletal locomotor predator; retractable claws + climbing; spinal flexibility + powerful limb propulsion drives movement",
  cellLevel: [
    "skeleton (reptilian; ~200+ bones)",
    "cardiovascular, nervous, lymphatic",
    "same 4 tissue types; keratin scales",
    "fluids: blood, lymph, CSF, urine (uric acid)",
  ],
  weight: 0.5,
},

// ============ ANIMALIA — AMPHIBIA (RANA TEMPORARIA) ============
{
  binomial: "Rana temporaria",
  rank: C("Animalia", "Chordata", "Amphibia", "Anura", "Ranidae", "Rana"),
  traits: [
    "common toad; ectothermic, permeable skin",
    "aquatic larval stage + terrestrial adult",
    "no amnion; breathes via skin + lungs",
  ],
  // Fundamental life processes
  nutrition: "carnivore/omnivore; invertebrates (insects, worms) + amphibian eggs; opportunistic predation aquatic + terrestrial hunts both environments",
  respiration: "cutaneous + pulmonary; skin + lungs dual gaseous exchange; skin moisture critical",
  gaseousExchange: "cutaneous surface diffusion O₂/CO₂ (primary); lungs accessory + seasonal; buccal pumping when aerial supplements gas exchange mouth movements move air",
  excretion: "renal + cutaneous; urea + uric acid + skin water loss osmoregulation balances fluids both routes excrete wastes",
  growthDevelopment: "amphibian metamorphosis: aquatic larva (tadpole) + terrestrial adult; limb development + tail resorption ammetamorphosis completes transition",
  reproduction: "oviparous; external fertilization; aquatic egg masses; gelatinous clutch; water-dependent spawning; spring breeding",
  irritability: "stimulus-responsive; prey capture reflex; predator escape; terrestrial + aquatic sensitivity",
  movement: "saltatorial hindlimb hopping + swimming tail; terrestrial quadrupedal + aquatic propulsion; terrestrial hibernation + estivation dormancy seasonal survives extremes",
  // Deeper biological knowledge
  cellPhysiology: "amphibian-specific osmoregulation; permeable skin + mucous glands; metamorphosis-driven tissue remodeling transforms body from aquatic to terrestrial",
  homeostasis: "water balance critical permeable skin; urea + uric acid nitrogen waste; cutaneous + renal compensation compensates both routes maintains balance",
  ecology: "temperate + humid; pond + woodland ecotone; predator (herons, otters) + prey (insects); hibernation/estivation dormancy seasonal survives extremes",
  genetics: "diploid 26 chromosomes; ~3.3 Gb genome; amphibian genome size large; conserved vertebrate gene sets",
  evolution: "Rana temporaria ~5 Mya diversification; holarctic distribution; cold-adaptation + freeze-tolerance adaptations survive cold",
  reception: "lateral line (aquatic) + auditory; visual + chemoreceptive prey detection; vocalizations territorial + mating calls communicate",
  responseCoordination: "neural + hormonal; metamorphosis thyroid-driven; hibernation/estivation hormonal (corticotropin); predator escape circuit activates survival response",
  supportMovement: "saltatorial hindlimb specialization; ankle joint for jumping; spinal flexion + tail propulsion in water; terrestrial gait quadrupedal walks on land",
  cellLevel: [
    "skeleton (anuran; ~60+ bones)",
    "cardiovascular (3-chambered heart), nervous, lymphatic",
    "same 4 tissue types; permeable skin",
    "fluids: blood, lymph, CSF, urine (urea)",
  ],
  weight: 0.001,
},

// ============ ANIMALIA — INSECTA / ARTHROPODA ============
{
  binomial: "Apis mellifera",
  rank: C("Animalia", "Arthropoda", "Insecta", "Hymenoptera", "Apidae", "Apis"),
  traits: [
    "honey bee; eusocial colony",
    "~62% DNA shared with humans",
    "honeycomb wax; stinger; compound eyes",
    "colony superorganism: queen, workers, drones",
  ],
  // Fundamental life processes
  nutrition: "nectar + pollen; proboscis feeding; trophallaxis worker-to-worker + worker-to-larva; carbohydrate + protein division allocates resources",
  respiration: "tracheal system; atmospheric oxygen via spiracles distributed throughout body",
  gaseousExchange: "spiracles (10 pairs) → tracheae → tracheoles; direct O₂/CO₂ diffusion; no hemoglobin; flight metabolic elevation supports flight muscle oxygen demand",
  excretion: "malpighian tubules; nitrogenous waste (uric acid) + osmoregulation; no kidneys; ionic balance in hemolymph maintains internal fluid stability",
  growthDevelopment: "holometabolous: egg → larva (5 instars) → pupa → adult; complete metamorphosis; larval duration 5-6 days on royal jelly/jelly rich nutrition",
  reproduction: "eusocial; queen lays ~1500-2000 eggs/day; mating flight; stored sperm lifetime; workers sterile; colony perennial persists",
  irritability: "eusocial sensitivity; alarm pheromone response; guard behavior; defensive sting; provocable defends colony",
  movement: "walking (6 legs); flight (2 wings + halteres); trophallaxis contact; propolis + comb manipulation processes hive tasks",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; ~62% DNA shared; caste-specific developmental pathways; royal jelly epigenetics; ovarian activation hormonal",
  homeostasis: "water balance via cuticle + malpighian tubules; ionic hemolymph regulation; colony-level water collection + storage shares resources across colony",
  ecology: "global synanthropic; pollinator mutualism; floral resource + crop dependence; colony seasonal cycle; invasive ranges expands into new areas",
  genetics: "diploid queens/workers; haploid drones; 32 chromosomes; ~236 Mb genome; ~62% DNA shared with humans; recombination landscape",
  evolution: "Apis mellifera ~30 Mya radiation; eusociality convergent with termites + aphids; human agriculture coevolution + crop pollination dependency mutualism with humans shapes evolution",
  reception: "compound eyes + ocelli; antennae olfactory + mechanosensory; Johnston's organ auditory + wind; 170 olfactory receptors; magnetoreception studied navigates using Earth's field",
  responseCoordination: "neural ganglion + ventral nerve cord; colony pheromone + vibration + trophallaxis communication; division of labor age-polyethism assigns tasks by age",
  supportMovement: "exoskeleton (chitin + apodemes); 6 legs + 2 wings + 2 halteres; tarsal claws + arolium adhesion; flight muscle indirect + direct powers movement",
  cellLevel: [
    "exoskeleton (chitin); no internal bones",
    "open circulatory (hemolymph); dorsal heart",
    "nervous (brain + subesophageal ganglia)",
    "tracheal respiratory system; no lymphatic",
    "tissues: 4 basic types; fluids: hemolymph, tracheal fluid",
  ],
  weight: 1e-5,
},

// ============ ANIMALIA — ARTHROPODA (ANOPHELES GAMBIAE) ============
{
  binomial: "Anopheles gambiae",
  rank: C("Animalia", "Arthropoda", "Insecta", "Diptera", "Culicidae", "Anopheles"),
  traits: [
    "malaria-transmitting mosquito",
    "~60% DNA shared with humans",
    "proboscis; blood-feeding female; aquatic larvae",
  ],
  // Fundamental life processes
  nutrition: "female blood-feeding (vertebrate); male nectar + plant sugars; blood meal for egg development provides nutrients",
  respiration: "tracheal system; atmospheric oxygen via spiracles distributed throughout body",
  gaseousExchange: "spiracles (10 pairs) → tracheae → tracheoles; direct O₂/CO₂ diffusion; no hemoglobin; aquatic larval respiratory siphon adapted to water",
  excretion: "malpighian tubules; nitrogenous waste (uric acid) + osmoregulation; no kidneys; larval aquatic waste excretes in water",
  growthDevelopment: "holometabolous: egg → larva (4 instars) → pupa → adult; complete metamorphosis; aquatic larval stages 7-14 days develops in water",
  reproduction: "oviposition; aquatic egg laying; 50-200 eggs per batch; standing water; semiterrestrial larva; adult lifespan 2-4 weeks completes cycle",
  irritability: "host-seeking sensitivity; visual + olfactory + thermal attraction; nocturnal host-seeking behavior; insecticide resistance behavior avoids threats",
  movement: "walking (6 legs); flight (2 wings); aquatic larval swimming + siphon respiration; adult host-seeking flight + hopping navigates between hosts",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; mosquito-specific osmoregulation blood meal; detoxification enzymes (P450) insecticide resistance mechanisms process toxins",
  homeostasis: "water balance blood meal large + ionic; humidity-dependent activity; desiccation avoidance; salt balance maintains internal environment",
  ecology: "vector species; malaria transmission tropical/sub tropical; aquatic larval habitat stagnant water; adult human-seeking crepuscular; insecticide resistance evolutionary arms race persists",
  genetics: "diploid 6 chromosomes; ~230 Mb genome; ~60% DNA shared with humans; gene drive research platform enables genetic modification",
  evolution: "Anopheles gambiae complex ~3-5 Mya speciation; malaria parasite co-evolution; insecticide resistance evolutionary arms race persists escalates",
  reception: "compound eyes + ocelli; antennae olfactory + blood-host detection (CO2 + heat + sweat); Johnston's organ auditory; 79 olfactory receptor families detects chemical cues",
  responseCoordination: "neural ganglion + ventral nerve cord; host-seeking motor program; blood-feeding + egg-laying behavioral sequences; insecticide avoidance",
  supportMovement: "exoskeleton (chitin); 6 legs + 2 wings; tarsal claws + aquatic larval siphon; flight musculature + wing kinematics blood-feeding posture positions for feeding",
  cellLevel: [
    "exoskeleton (chitin)",
    "open circulatory (hemolymph)",
    "nervous; proboscis + compound eyes",
    "tracheal system; no lymphatic",
    "tissues: 4 basic types; fluids: hemolymph",
  ],
  weight: 1e-8,
},

// ============ ANIMALIA — ARTHROPODA (AEDES AEGYPTI) ============
{
  binomial: "Aedes aegypti",
  rank: C("Animalia", "Arthropoda", "Insecta", "Diptera", "Culicidae", "Aedes"),
  traits: [
    "dengue / Zika / chikungunya / yellow-fever vector",
    "day-biting mosquito; container-breeder",
    "proboscis; ~60% DNA shared with humans",
  ],
  // Fundamental life processes
  nutrition: "female blood-feeding (vertebrate); male nectar + plant sugars; blood meal for egg development provides nutrients",
  respiration: "tracheal system; atmospheric oxygen via spiracles distributed throughout body",
  gaseousExchange: "spiracles (10 pairs) → tracheae → tracheoles; direct O₂/CO₂ diffusion; no hemoglobin; container-breeder adapted respiratory tolerance handles variable conditions",
  excretion: "malpighian tubules; nitrogenous waste (uric acid) + osmoregulation; no kidneys; larval aquatic waste excretes in water",
  growthDevelopment: "holometabolous: egg → larva (4 instars) → pupa → adult; complete metamorphosis; aquatic larval stages in standing water develops in water",
  reproduction: "oviposition; container-breeder egg laying; 100-300 eggs total; rafting on water surface; adult lifespan 2-4 weeks urban domestic completes cycle",
  irritability: "day-biting sensitivity; host-seeking visual + olfactory + thermal; insecticide resistance behavioral avoidance avoids threats; artificial container preference selects habitats",
  movement: "walking (6 legs); flight (2 wings, limited range ~200m); aquatic larval swimming; adult domestic flight host-seeking navigates human environments",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic; mosquito-specific detoxification enzymes; insecticide resistance mechanisms; viral vector midgut escape adaptation facilitates infection",
  homeostasis: "water balance blood meal + desiccation avoidance; container-breeder adaptation; humidity-dependent activity; salt balance maintains internal environment",
  ecology: "urban domestic vector; dengue/Zika/chikungunya/yellow-fever transmission; container breeder around human habitation; day-biting diurnal adaptation active during day",
  genetics: "diploid 6 chromosomes; ~230 Mb genome; ~60% DNA shared with humans; viral vector genetic modification platform enables manipulation",
  evolution: "Aedes aegypti ~5 Mya divergence; urban domestication container-breeder; arthropod-borne virus co-evolution; insecticide resistance arms race persists escalates",
  reception: "compound eyes + ocelli; antennae olfactory + host detection (CO2 + heat + sweat); Johnston's organ auditory; 62 olfactory receptor families detects chemical signals",
  responseCoordination: "neural ganglion + ventral nerve cord; host-seeking motor program; blood-feeding + egg-laying sequences; insecticide avoidance learning modifies behavior",
  supportMovement: "exoskeleton (chitin); 6 legs + 2 wings; tarsal claws; flight muscle + wing kinematics limited-range domestic; blood-feeding posture adaptation positions for feeding",
  cellLevel: [
    "exoskeleton (chitin)",
    "open circulatory (hemolymph)",
    "nervous; proboscis + compound eyes",
    "tracheal system; no lymphatic",
    "tissues: 4 basic types; fluids: hemolymph",
  ],
  weight: 1e-8,
},

// ============ ANIMALIA — CNIDARIA / MOLLUSCA ============
{
  binomial: "Octopus vulgaris",
  rank: C("Animalia", "Mollusca", "Cephalopoda", "Octopodiformes", "Octopodidae", "Octopus"),
  traits: [
    "common octopus; ~85% DNA shared with humans",
    "distributed nervous system (2/3 of neurons in arms)",
    "chromatophores; three hearts; copper hemocyanin",
  ],
  // Fundamental life processes
  nutrition: "carnivore; crustaceans + mollusks + fish; beak + radula drilling + predation; intelligent problem-solving hunting captures prey",
  respiration: "gill-based gaseous exchange; three hearts (2 branchial, 1 systemic) + mantle cavity water flow moves water over gills",
  gaseousExchange: "gill lamellae + countercurrent exchange; mantle cavity water flow + siphon; active ventilation moves water over gas-exchange surface",
  excretion: "renal + diffuse; excretory organs at gill base + ammonia diffusion + mantle cavity; ammonotelic + osmoregulation marine excretes nitrogen wastes",
  growthDevelopment: "juvenile arm development + chromatophore patterning; lifelong arm growth + regeneration; indirect development larvae have larval stage",
  reproduction: "oviparous; female deposits eggs (clusters ~50K-200K); male fertilization; brooding female guards; large eggs",
  irritability: "high; problem-solving; maze navigation; tool use; observational learning; escape + predator avoidance demonstrates intelligence",
  movement: "jet propulsion (mantle + siphon); arm crawl + locomotion; sucker grip + distributed neural control; camouflage + posture change changes appearance",
  // Deeper biological knowledge
  cellPhysiology: "cephalopod-specific; large neurons + giant axon conduction; chromatophore neuromuscular; RNA editing extensive (A-to-I) neural protein diversification recodes proteins",
  homeostasis: "osmoregulation marine ionic balance gill + kidney; ammonia nitrogen waste diffuse + renal; pigment chromatophore dynamic control maintains color display",
  ecology: "coral reef + rocky bottom benthic predator; solitary + territorial; intelligent curious prey generalist + cannibalistic interacts with environment",
  genetics: "diploid ~33 chromosomes; ~3.0 Gb genome; ~85% DNA shared with humans; cephalopod-specific gene expansions; neuronal RNA editing recoding",
  evolution: "Cephalopod ~500 Mya divergence; molluscan intelligence convergent; camera-eye independent evolution; RNA editing acceleration pushes complexity",
  reception: "camera eye (vertically oriented pupil); chemotactile arms + suckers; mechanoreception + vibrations; mechanosensory + hydrophonic detects water movements",
  responseCoordination: "distributed nervous system (2/3 arms); central brain + vertical lobe learning memory; motor program + arm autonomy problem-solving circuit coordinates movement",
  supportMovement: "hydrostatic skeleton arms + muscular hydrostat; jet propulsion + arm crawl + sucker grip; no bones soft body extreme flexibility arm regeneration regenerates lost limbs",
  cellLevel: [
    "no bones; internal shell (pen) in some relatives",
    "cardiovascular: 3 hearts (2 branchial, 1 systemic)",
    "nervous: distributed; large brain",
    "tissues: 4 basic types; fluids: hemolymph (copper)",
  ],
  weight: 0.5,
},

// ============ ANIMALIA — ECHINODERMATA ============
{
  binomial: "Strongylocentrotus purpuratus",
  rank: C("Animalia", "Echinodermata", "Echinoidea", "Strongylocentrotidae", "Strongylocentrotus"),
  traits: [
    "purple sea urchin; model for developmental biology",
    "~70% DNA shared with humans",
    "radial symmetry as adult; water-vascular system",
  ],
  // Fundamental life processes
  nutrition: "detritivore/omnivore; benthic algae + biofilm + small invertebrates; Aristotle's lantern grinding grinds food",
  respiration: "water-vascular system gaseous exchange; tube feet + body wall diffusion O₂/CO₂ exchange across surfaces",
  gaseousExchange: "tube feet + body wall thin diffusion; water-vascular system water flow + gas exchange moves water and gases through the system",
  excretion: "renal + diffuse; coelomic fluid + ammonia diffusion; marine water osmolarity regulation maintains internal environment",
  growthDevelopment: "larval bilateral + radial metamorphosis; pluteus larva + benthic radial adult; lifelong growth + spine development continues throughout life",
  reproduction: "oviparous + external fertilization; water-column gamete release; spawning aggregation; larval pluteus dispersal spreads offspring",
  irritability: "stimulus-response; light + chemical + tactile; tube foot + spine reaction; model for developmental biology responds to cues",
  movement: "tube foot + spine; slow benthic crawling; Aristotle's lantern + grazing; jet escape via water-vascular pulse pulses water-vascular system for escape",
  // Deeper biological knowledge
  cellPhysiology: "echinoderm-specific; water-vascular system hydraulic + tube feet; genomic duplication + developmental gene regulatory networks; purple urchin model system enables research",
  homeostasis: "osmoregulation marine isotonic; coelom + water-vascular fluid balance; calcium + spine mineralization regulation controls skeleton strength",
  ecology: "benthic rocky + kelp forest; grazer + detritivore; predator (sea otters, crabs) + prey (algae); model developmental biology supports research",
  genetics: "diploid 2n=40; ~830 Mb genome; ~70% DNA shared with humans; developmental biology model; gene regulatory network mapping",
  evolution: "Echinodermata ~550 Mya Cambrian radiation; bilateral larva + radial adult evolution; Aristotle's lantern convergent independently evolves",
  reception: "statocysts balance + gravity; tube foot + spine tactile + chemosensory; light sensitive pigment (ocelli); water-chemical cues detects environment",
  responseCoordination: "water-vascular system neural + hydraulic; tube foot + spine motor; Aristotle's lantern + grazing circuit; developmental signaling",
  supportMovement: "water-vascular system hydraulic + tube feet + spines; Aristotle's lantern jaw + grazing; flexible tube foot + pedicellaria maneuverability adjusts position",
  cellLevel: [
    "no bones; calcareous endoskeleton (plates)",
    "no closed cardiovascular (water vascular + diffusion)",
    "nervous (nerve ring + radial nerves; no central brain)",
    "tissues: 4 basic types; fluids: coelomic fluid",
  ],
  weight: 0.01,
},

// ============ ANIMALIA — CNIDARIA ============
{
  binomial: "Hydra viridissima",
  rank: C("Animalia", "Cnidaria", "Hydrozoa", "Hydrozoa", "Obeliidae", "Hydra"),
  traits: [
    "freshwater polyp; ~50% DNA shared with humans",
    "bilateral (no true symmetry in cnidarians)",
    "nerve net, no brain; stinging nematocysts",
  ],
  // Fundamental life processes
  nutrition: "carnivore; small invertebrates + zooplankton + water fleas; nematocyst capture + gastrovascular digestion captures and digests prey",
  respiration: "diffuse body-wall gaseous exchange; no specialized respiratory organs; cutaneous O₂/CO₂ exchanges across body surface",
  gaseousExchange: "simple diffusion across body wall + gastrovascular cavity; no gills + lungs + tracheae; hydration-dependent maintains surface for gas exchange",
  excretion: "diffuse + contractile; gastrovascular cavity egestion + body wall water loss osmoregulation freshwater; ammonia diffusion across surface excretes wastes",
  growthDevelopment: "regeneration-competent; budding asexual + sexual reproduction; basal disc + hypostome budding; whole-body remodeling restructures body",
  reproduction: "budding asexual (primary); sexual (seasonal) gamete release + zygote; freshwater cyst + resting egg; high regeneration potential regenerates from small pieces",
  irritability: "nematocyst discharge + touch; bending response; gradient orientation; light phototaxis orient toward light source",
  movement: "basal disc gliding + looping; tentacle capture + contraction; somersault translocation; 1-2 cm/day moves slowly",
  // Deeper biological knowledge
  cellPhysiology: "cnidarian-specific; nematocyst discharge mechanism; extracellular matrix + mesoglea; stem-cell-like interstitial cells continuous renewal maintains cell population",
  homeostasis: "water balance freshwater + osmoregulation; nematocyst discharge energy + ionic; body column contraction + basal disc adhesion maintains structure",
  ecology: "freshwater pond + slow stream; benthic polyp + free-swimming medusa absent; predator (larger invertebrates) + prey (zooplankton); model regeneration investigates potential",
  genetics: "diploid ~2n=40; ~240 Mb genome; ~50% DNA shared with humans; cnidarian-specific gene families; stem cell/pluripotency genes",
  evolution: "Cnidaria ~600 Mya oldest animal phylum; polyp + medusa life-cycle evolution; nerve net + cnidocyte innovation first nervous system origins",
  reception: "nerve net + diffused; nematocyst discharge stimulus; phototaxis eyespot ocelli; tactile tentacle contact senses environment",
  responseCoordination: "nerve net + diffuse; burst firing + coordinated contraction; budding hormonal + environmental cue triggers development",
  supportMovement: "hydrostatic skeleton body column + basal disc; tentacle + nematocyst discharge; peristaltic looping + somersault gliding undulates movement",
  cellLevel: [
    "no bones; mesenchyme between two tissue layers",
    "no cardiovascular; gastrovascular cavity",
    "nervous: diffuse nerve net; no central brain",
    "tissues: 2 basic types; fluids: coelom fluid, gastrovascular",
  ],
  weight: 1e-6,
},

// ============ PLANTAE ============
{
  binomial: "Arabidopsis thaliana",
  rank: C("Plantae", "Tracheophyta", "Magnoliopsida", "Brassicales", "Brassicaceae", "Arabidopsis"),
  traits: [
    "model plant; ~50% DNA shared with humans",
    "fast lifecycle (6 weeks); 135 Mb genome",
    "root + shoot + flower + seed",
  ],
  // Fundamental life processes
  nutrition: "photoautotrophic; photosynthesis + CO₂ fixation; root absorption mineral nutrients + water takes in minerals and water from soil",
  respiration: "gas exchange stomata; O₂ release + CO₂ uptake; daytime diffuse + nightly respiratory release takes in O₂ and releases CO₂",
  gaseousExchange: "statal pores (stoma) regulation; diurnal opening/closing; CO₂ diffusion + O₂ release vascular xylem + phloem stream transports gases through vascular tissue",
  excretion: "nitrogen waste assimilation; amino acid + organic nitrogen remobilization; vacuolar storage + redistribution; no dedicated excretory organs; metabolic byproducts incorporate into tissues",
  growthDevelopment: "post-embryonic organogenesis root + shoot apical meristems; photomorphogenesis + skotomorphogenesis; flowering induction photoperiod + vernalization",
  reproduction: "flowering + seed set; self-incompatible + self-compatible; seed dispersal; perennial lifecycle rosette + bolting",
  irritability: "phototropism + gravitropism + thigmotropism; hormone-mediated response auxin + gibberellin + ethylene plant hormones mediate responses",
  movement: "no locomotion; growth-directed tropisms + nastic motions (leaf folding + seed dispersal) grows toward or away from stimuli",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic plant-specific; cell wall cellulose + lignin; chloroplast photosynthesis + plastid differentiation; vacuole + tonoplast homeostasis maintains turgor and internal environment",
  homeostasis: "water potential + turgor regulation stomatal + vascular; ion homeostasis xylem + phloem + vacuolar; pH + osmotic across membranes maintains internal balance",
  ecology: "model laboratory + field; global distribution; primary producer + carbon fixation; mycorrhizal association soil fungal symbiosis partners with fungi for mutual benefit",
  genetics: "diploid ~10 chromosomes; ~135 Mb genome; ~50% DNA shared with humans; lab reference ecotype Col-0; transformation-enabled enables genetic engineering",
  evolution: "Brassicaceae family; apex model for plant developmental genetics; domestication + crop breeding pathways have shaped cultivated forms",
  reception: "light photoreceptors phytochrome + cryptochrome; touch thigmomorphogenesis; chemical + hormone signaling; systemic acquired resistance whole-plant defense signals",
  responseCoordination: "hormonal signaling auxin + cytokinin + gibberellin + abscisin + ethylene; vascular + long-distance communication; systemic stress response whole-plant coordinates response",
  supportMovement: "no locomotion; turgor-driven growth motions; cell expansion + organ tropisms; whole-plant reorientation",
  cellLevel: [
    "no bones; cellulose cell walls",
    "xylem + phloem vascular system (no heart)",
    "no nervous system; hormonal + electrical signaling",
    "tissues: dermal, vascular, ground, meristematic",
    "fluids: xylem sap, phloem sap, cell sap, nectar, pollen",
  ],
  weight: 1e-4,
},

// ============ PLANTAE (ZEA MAYS) ============
{
  binomial: "Zea mays",
  rank: C("Plantae", "Tracheophyta", "Liliopsida", "Poales", "Poaceae", "Zea"),
  traits: [
    "maize/corn; major global crop",
    "~45% DNA shared with humans",
    "monocot; tassel + ear + kernel; C4 photosynthesis",
  ],
  // Fundamental life processes
  nutrition: "photoautotrophic C4 photosynthesis; corn-specific leaf anatomy + bundle sheath; root mineral + water uptake absorbs minerals and water",
  respiration: "gas exchange stomata; O₂ release + CO₂ uptake; C4 spatial separation + bundle sheath Kranz anatomy separates chemistry spatially",
  gaseousExchange: "statal pores (stoma) C4-optimized; bundle sheath CO₂ fixation + mesophyll initial fixation; diurnal opening closes when not needed",
  excretion: "nitrogen waste assimilation C4 amino acids; vacuolar storage + redistribution; no dedicated excretory organs; silicon accumulation leaf tissue deposits silica for structure",
  growthDevelopment: "monocot embryonic coleoptile + coleoptile emergence; vegetative phase tassel + ear initiation; photoperiod-sensitive flowering + kernel development progresses through stages",
  reproduction: "monocot panicle inflorescence tassel + ear + kernel; wind pollination + silk + ovule fertilization; seed set + dormancy; C4 metabolic pathway processes carbohydrates",
  irritability: "photoperiodic flowering + shade avoidance; hormonal auxin + ethylene stress; wound + pathogen response activates defense",
  movement: "no locomotion; C4 growth optimization + phototropic stalk + root gravitropism; stalk elongation + ear development grows toward light and anchors",
  // Deeper biological knowledge
  cellPhysiology: "C4 Kranz anatomy mesophyll + bundle sheath chloroplast differentiation; photorespiration suppression + NADPH + ATP partitioning; silicon deposition leaf epidermal cells deposits silica for structural support",
  homeostasis: "water potential + turgor C4 metabolism + reduced photorespiration; ion homeostasis vascular bundles + bundle sheath; silicon + structural integrity maintains plant architecture",
  ecology: "global crop distribution + human agriculture; C4 photosynthetic advantage warm + dry; corn as staple + feed + industrial feedstock; soil nutrient cycling returns nutrients to soil",
  genetics: "diploid ~20 chromosomes; ~2.5 Gb genome; ~45% DNA shared with humans; transposon-driven + domestication selection; reference B73 line is reference genome",
  evolution: "Zea mays ~9,000 years domestication from teosinte Zea diploperennis + Zea mays ssp. parviglumis; C4 pathway selection + kernel + stalk traits have been selected",
  reception: "light phytochrome + cryptochrome + phototropin; mechanical touch + wind shading; chemical hormone + pathogen MAMP perception detects threats",
  responseCoordination: "hormonal auxin + cytokinin + gibberellin + ethylene + ABA inter-organ signaling; source-sink + sink-source sink partitioning; flowering + kernel set endocrine triggers development",
  supportMovement: "no locomotion; turgor-driven stalk + leaf angle + root gravitropism; bundle sheath + mesophyll compartmentation separates tissue types",
  cellLevel: [
    "no bones; cellulose + lignin",
    "xylem + phloem vascular",
    "no nervous; hormonal signaling",
    "tissues: dermal, vascular, ground, meristematic",
    "fluids: xylem sap, phloem sap, cell sap",
  ],
  weight: 0.1,
},

// ============ PLANTAE (ORYZA SATIVA) ============
{
  binomial: "Oryza sativa",
  rank: C("Plantae", "Tracheophyta", "Liliopsida", "Poales", "Poaceae", "Oryza"),
  traits: [
    "rice; feeds >50% of humanity",
    "~45% DNA shared with humans",
    "flood-tolerant; panicle inflorescence",
  ],
  // Fundamental life processes
  nutrition: "photoautotrophic; C3 photosynthesis paddy field; root rhizosphere + mycorrhizal association mineral + water uptake absorbs minerals and water; flooding adaptation aerenchyma creates internal air channels",
  respiration: "gas exchange stomata; O₂ release + CO₂ uptake; aerenchyma internal gas-filled tissue + intercellular diffusion aerenchyma facilitates gas exchange internally",
  gaseousExchange: "statal pores (stoma) + aerenchyma; flooding-adapted lacunae + intercellular + aerenchyma gas exchange O₂/CO₂;퀵 root hypoxia tolerance handles low-oxygen conditions",
  excretion: "nitrogen waste assimilation + amino acid remobilization; vacuolar storage; no dedicated excretory organs; anaerobic + aerobic metabolic shift flooding switches metabolism",
  growthDevelopment: "paddy field + upland dual morphology; seedling aerenchyma + adventitious root; tillering + panicle initiation; flooding + drought developmental switch adapts to conditions",
  reproduction: "paddy field self-pollination + cross-pollination; panicle inflorescence + spikelet + seed; flooded seed germination + seedling establishment; perennial in tropics annual in temperate adapts to climate",
  irritability: "flooding + drought stress hormone ABA; submergence elongation + escape + anoxia tolerance; pathogen defense chemical activates defenses",
  movement: "no locomotion; aerenchyma + adventitious root radial growth + shoot elongation; flooding quiescence + escape hypertrophied internode elongates to reach surface",
  // Deeper biological knowledge
  cellPhysiology: "aerenchyma large intercellular + gas-filled; flooding adaptive metabolic shift glycolysis + ethanol fermentation + lactate; carbohydrate quiescence storage reserves carbohydrates for low-energy periods",
  homeostasis: "water + ion homeostasis aerenchyma + adventitious root + shoot; sodium + potassium flooding tolerance; energy ATP + fermentation end-products maintains energy balance",
  ecology: "global food security staple; paddy field + rainfed + upland + deepwater ecotypes; flood-tolerant + submergence survival + drought avoidance; human cultural co-evolution has shaped cultivation",
  genetics: "diploid ~2n=24; ~389 Mb (varies cultivar) genome; ~45% DNA shared with humans; submergence QTL + flood tolerance genes (Sub1); reference IR64 is reference line",
  evolution: "Oryza sativa ~10,000 years domestication from Oryza rufipogon + Oryza nivara; flood-tolerant + C3 rice; Green Revolution semi-dwarf alleles have been selected",
  reception: "light phytochrome + cryptochrome + phototropin; mechanical touch + water flow + flooding perception; chemical hormone + microbial MAMP PAMP perception detects microbes and conditions",
  responseCoordination: "hormonal ABA + ethylene + auxin + gibberellin + strigolactone inter-organ + source-sink; flooding + drought + pathogen systemic response; rice immune signaling activates defense",
  supportMovement: "no locomotion; aerenchyma + adventitious root radial growth + shoot elongation; flooding quiescence + escape internode elongation + hyponasty lifts leaves toward surface",
  cellLevel: [
    "no bones; cellulose + lignin",
    "xylem + phloem vascular",
    "no nervous; hormonal signaling",
    "tissues: dermal, vascular, ground, meristematic",
    "fluids: xylem sap, phloem sap, cell sap",
  ],
  weight: 0.1,
},

// ============ PLANTAE (QUERCUS ROBUR) ============
{
  binomial: "Quercus robur",
  rank: C("Plantae", "Tracheophyta", "Magnoliopsida", "Fagales", "Fagaceae", "Quercus"),
  traits: [
    "oak; woody angiosperm; 40-90% DNA shared with humans",
    "long-lived (centuries); acorn; leaf deciduous",
    "mycorrhizal associations with soil fungi",
  ],
  // Fundamental life processes
  nutrition: "photoautotrophic woody perennial; C3 photosynthesis; mycorrhizal fungal symbiosis root + soil mineral + water uptake absorbs minerals and water; canopy carbon assimilation seasonal captures carbon annually",
  respiration: "gas exchange stomata; O₂ release + CO₂ uptake; woody stem lenticel + bark gas exchange seasonal; maintenance respiration large perennial constantly respirs",
  gaseousExchange: "statal pores (stoma) C3; bark lenticel + cambial gas exchange; seasonal leaf-on vs leaf-off canopy conductance + transpiration varies by season",
  excretion: "nitrogen waste remobilization + protein resorption perennials; no dedicated excretory organs; secondary metabolite accumulation + seasonal leaf drop nutrient cycling returns nutrients to soil",
  growthDevelopment: "woody secondary growth vascular cambium + cork periderm; annual ring + diameter + height + root expansion; juvenile + mature + senescent phase + acorn maturation 1-2 years develops over decades",
  reproduction: "mast seeding acorn + autumn drop; wind pollination + catkin; seasonal flowering + acorn maturation 1-2 years + seed dispersal animal + gravity; vegetative + root sprouting regenerates from roots",
  irritability: "shade avoidance + phototropism; mechanical wind + herbivore defense + tannin + phenolic induction; seasonal phenology + dormancy",
  movement: "no locomotion; secondary growth radial + longitudinal + root + canopy reorientation; acorn ballistic dispersal + animal dispersal scatter-hoarding",
  // Deeper biological knowledge
  cellPhysiology: "woody perennial secondary growth vascular cambium + cork periderm; heartwood + sapwood differentiation + tylosis + resin + phenolic defense compounds; cambial zone meristem + xylem + phloem differentiation",
  homeostasis: "water potential + turgor woody + seasonal dormancy + leaf-drop adaptation; ion homeostasis xylem + phloem + mycorrhizal exchange; phenolic + tannin seasonal accumulation + turnover maintains defense compounds",
  ecology: "temperate + Mediterranean forest; keystone species + habitat + biodiversity support; mycorrhizal fungal network + carbon sequestration + soil stabilization + longevity + centuries provides ecosystem services",
  genetics: "diploid ~2n=24; ~750 Mb genome; ~40-90% DNA shared with humans; outcrossing + long-lived + vegetative propagation; oak wilt resistance QTL identifies resistance genes",
  evolution: "Fagaceae + Fagales + Cenozoic + temperate forest expansion; oak + beech + chestnut + castanopsis global; fire + drought + pathogen co-evolution has shaped species over time",
  reception: "light phytochrome + cryptochrome + phototropin; mechanical wind + touch + thigmomorphogenesis; chemical + mycorrhizal fungal signal + root exudate + pathogen MAMP perception detects microbes and environment",
  responseCoordination: "hormonal auxin + cytokinin + gibberellin + abscisin + ethylene + jasmonate + salicyylate + systemin + systemic acquired resistance + long-distance vascular signal + mycorrhizal communication coordinates whole-plant responses",
  supportMovement: "no locomotion; secondary growth vascular cambium + cork periderm + annual ring + root + canopy reorientation; acorn dispersal animal scatter-hoarding + ballistic",
  cellLevel: [
    "no bones; cellulose + lignin + wood (xylem)",
    "xylem + phloem vascular",
    "no nervous; hormonal signaling",
    "tissues: dermal, vascular, ground, meristematic",
    "fluids: xylem sap, phloem sap, cell sap, sap",
  ],
  weight: 1e6,
},

// ============ FUNGI ============
{
  binomial: "Saccharomyces cerevisiae",
  rank: C("Fungi", "Dikarya", "Ascomycota", "Saccharomycetales", "Saccharomycetaceae", "Saccharomyces"),
  traits: [
    "brewer's/baker's yeast; ~50% disease-gene homologues with humans",
    "unicellular; 12-hr lifecycle",
    "fermentation (ethanol + CO2)",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; glucose + sucrose + maltose fermentation; ethanol + CO2 production; organic nutrient absorption absorbs nutrients from environment",
  respiration: "anaerobic + facultative aerobic; respiratory fermentation + oxidative phosphorylation oxygen-dependent; Crabtree effect high-glucose repression prioritizes fermentation when glucose abundant",
  gaseousExchange: "no specialized respiratory organs; CO₂ + O₂ diffusion across cell membrane + cell wall; extracellular + intracellular exchanges gases across membrane",
  excretion: "nitrogen waste ammonia + ethanol + glycerol excretion; cellular metabolite export + diffusion; no dedicated organelles; metabolites exit cell",
  growthDevelopment: "unicellular budding + binary fission asexual; diploid under stress; cell cycle G1 + S + G2 + M; 2-hour doubling rich medium proliferates quickly",
  reproduction: "unicellular budding asexual; diploid under environmental stress meiosis + spore formation; diploid spore germination + haploid vegetative regenerates",
  irritability: "stress-response; ethanol + osmotic + heat shock; nutrient depletion + metabolic checkpoint senses and responds to conditions",
  movement: "no locomotion; swarming motility some strains; budding site selection + polarised growth positions daughter cells",
  // Deeper biological knowledge
  cellPhysiology: "eukaryotic unicellular; cell wall chitin + β-glucan; organelles mitochondria + ER + Golgi + nucleus; budding polarity + septin ring; ER stress + unfolded protein response manages protein folding",
  homeostasis: "ion + pH homeostasis vacuole + plasma membrane; osmotic + ethanol tolerance membrane fluidity + trehalose + trehalase protects against stress",
  ecology: "saprotrophic global; fermentation industrial + bakery + brewing + waste degradation; model organism + synthetic biology chassis; CO₂ recycling captures carbon",
  genetics: "diploid/ haploid; ~12-16 Mb genome; ~50% disease-gene homologues with humans; laboratory strains S288C + SACE; plasmid + transient integration enables manipulation",
  evolution: "Saccharomyces cerevisiae ~5000 years human domestication; baking + brewing + industrial fermentation; lab evolution + adaptive laboratory evolution (ALE) + domestication bottlenecks has shaped laboratory lines",
  reception: "no nervous; chemical + nutrient sensing + pheromone (a-factor + α-factor) + mating response; filamentous invasive growth pheromone signaling induces developmental changes",
  responseCoordination: "no neural; environmental + metabolic + pheromone + mating pheromone signaling + filamentous invasive growth filamentation FUS1 + KAR4 pathways; cell cycle + stress response manages transitions",
  supportMovement: "no locomotion; budding site polarity + septin ring + polarized actin + polarized growth; colony expansion + biofilm formation",
  cellLevel: [
    "no bones; chitin cell wall",
    "no vascular; cell-to-cell diffusion",
    "no nervous; chemical signaling",
    "tissues: unicellular; fluids: cytoplasm, cell sap, extracellular matrix",
  ],
  weight: 1e-12,
},

// ============ FUNGI (AGARICUS BISPORUS) ============
{
  binomial: "Agaricus bisporus",
  rank: C("Fungi", "Dikarya", "Basidiomycota", "Agaricales", "Agaricaceae", "Agaricus"),
  traits: [
    "button mushroom; edible; ~45% DNA shared with humans",
    "multicellular mycelium; fruiting body",
    "heterotrophic; decomposes organic matter",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; decomposer organic matter + lignin + cellulose; mycelial extracellular digestion + nutrient absorption; fruiting body basidiocarp production generates reproductive structure",
  respiration: "aerobic; oxygen diffusion across mycelial surface + gill + pore structure; respiratory surface area basidioma provides surface for gas exchange",
  gaseousExchange: "no specialized respiratory organs; surface diffusion + gill/pore structure O₂/CO₂; high surface-area mycelial + fruiting body maximizes gas exchange surface area",
  excretion: "nitrogen waste urea + ammonia + organic excretion; mycelial + fruiting body metabolite export; no dedicated excretory organs; metabolites diffuse out",
  growthDevelopment: "mycelial vegetative expansion + hyphal network + substrate colonization; fruiting body induction environmental cue + resource depletion + temperature + humidity; basidioma + cap + gill + spore development forms reproductive structure",
  reproduction: "spore dissemination basidiospores + gill surface; basidium meiosis + spore discharge; mycelial fragmentation + vegetative propagule; sexual + asexual mixed produces next generation",
  irritability: "response + substrate + light + chemical + touch; mycelial growth direction + fruiting body primordia; competitive + antagonistic interactions",
  movement: "no locomotion; mycelial radial expansion + substrate colonization; spore dispersal aerial + wind + water; fruiting body emergence pushes upward toward surface",
  // Deeper biological knowledge
  cellPhysiology: "filamentous mycelium + cellular mushroom fruiting body; cell wall chitin + β-glucan + lectin; basidium + basidiospore development + clamp connections; secondary metabolite biosynthesis produces compounds",
  homeostasis: "water potential + turgor mycelial + fruiting body; ionic + pH homeostasis across membrane + vacuole; desiccation avoidance + humidity maintenance maintains internal conditions",
  ecology: "saprotrophic global; wood + soil decomposition + nutrient recycling; carbon + nitrogen cycle + mycelial network + mushroom fruiting body seasonality; cultivated + wild interacts with environment",
  genetics: "diploid Basidiomycota; ~30-40 Mb genome; ~45% DNA shared with humans; Basidiomycota-specific gene families; mushroom development regulation controls formation",
  evolution: "Basidiomycota diversification; mushroom fruiting body evolution + basidiospore dispersal; saprotrophic wood decay + litter decomposition; cultivated domestication has selected forms",
  reception: "no nervous; chemical + environmental sensing + light + touch + mycelial contact + interspecific signaling; competitive + antagonistic recognition identifies competitors and environment",
  responseCoordination: "no neural; environmental + chemical + mechanical + mycelial network + electrical-like signaling + reactive oxygen species + hormonal-like fungal",
  supportMovement: "no locomotion; mycelial radial expansion + substrate colonization; spore dispersal aerial + wind + water; fruiting body emergence upward + surface",
  cellLevel: [
    "no bones; chitin + cellulose walls",
    "no vascular; mycelial hyphae + plasmodesmata",
    "no nervous; chemical signaling",
    "tissues: multicellular; fluids: cytoplasm, cell sap, extracellular matrix",
  ],
  weight: 1e-3,
},

// ============ FUNGI (NEUROSPORA CRASSA) ============
{
  binomial: "Neurospora crassa",
  rank: C("Fungi", "Dikarya", "Ascomycota", "Eurotiales", "Onygenaceae", "Neurospora"),
  traits: [
    "red bread mold; model for genetics",
    "circadian clock discovered here (1980)",
    "spore-forming; multicellular hyphae",
  ],
  // Fundamental life processes
  nutrition: "saprotrophic; bread + carbohydrate decomposition; glucose + sucrose + ammonium source; aerial hyphae + aerial sporulation produces spores in air",
  respiration: "aerobic; oxygen diffusion across hyphal surface + aerial conidiophore; no specialized respiratory organs; gas exchange across surface",
  gaseousExchange: "no specialized respiratory organs; surface diffusion + aerial conidiophore O₂/CO₂; colony surface gas exchange exposes surface to air",
  excretion: "nitrogen waste ammonia + organic metabolite excretion; hyphal tip + conidiophore tip excretion; no dedicated organs; metabolites exit through tips",
  growthDevelopment: "vegetative hyphal expansion + subculture; conidiophore + aerial conidia development + circadian clock regulation; 24-hr cycle times activity",
  reproduction: "spore-forming aerial conidiation + sexual cross; perithecium + ascospore; haploid + diploid life-cycle; light + dark cycle",
  irritability: "circadian rhythm light + dark; stress response + nutrient depletion; chemical + environmental cue triggers responses",
  movement: "no locomotion; hyphal tip growth polarized + exploratory; colony radial expansion spreads outward",
  // Deeper biological knowledge
  cellPhysiology: "filamentous ascomycete; circadian clock gene frequency + white-collar + developmental regulation; conidiophore + aerial conidia + developmental timing controls timing",
  homeostasis: "ion + pH hyphal tip + vacuole; osmotic + light + circadian regulation; metabolic rhythm + NAD+ + circadian maintains internal clock",
  ecology: "saprotrophic global; bread + grain storage + food spoilage; model circadian biology + genetics + secondary metabolite; indoor + storage-associated lives in stored foods",
  genetics: "diploid under stress; ~40 Mb genome; circadian clock genetics discovered 1980; mutant library + molecular toolkit enables research",
  evolution: "Neurospora ~500 Mya Ascomycota divergence; circadian clock conservation +; genetics model + secondary metabolite diversity has been studied extensively",
  reception: "no nervous; light photoreception frequency + wc-1 + wc-2; chemical + nutrient + environmental cue; circadian entrainment",
  responseCoordination: "no neural; circadian clock frequency + white-collar + developmental signaling + light-entrained + metabolic rhythm coordinates processes",
  supportMovement: "no locomotion; hyphal tip polarized growth + exploratory; colony radial expansion + aerial conidiophore elevation raises spores into air",
  cellLevel: [
    "no bones; chitin + cellulose",
    "no vascular; hyphal network",
    "no nervous; chemical signaling",
    "tissues: multicellular; fluids: cytoplasm, cell sap",
  ],
  weight: 1e-8,
},

// ============ PROTISTA (TOXOPLASMA GONDII) ============
{
  binomial: "Toxoplasma gondii",
  rank: C("Protista", "Alveolata", "Apicomplexa", "Eucoccidiorida", "Sarcocystidae", "Toxoplasma"),
  traits: [
    "toxoplasmosis; cat is definitive host",
    "~40% genes shared with humans",
    "tachyzoite + bradyzoite life-cycle",
  ],
  // Fundamental life processes
  nutrition: "intracellular heterotrophic; tachyzoite rapid division + host cell bradyzoite cyst formation; protease + host nutrient acquisition acquires nutrients from host",
  respiration: "intracellular mitochondrial; apicoplast + host mitochondrion respiration; facultative anaerobic + host cell metabolic state uses host energy metabolism",
  gaseousExchange: "no specialized respiratory organs; apicoplast + mitochondrial membrane + host cytosol gas exchange O₂/CO₂; passive diffusion across membranes allows gas exchange",
  excretion: "intracellular + apicoplast; apical complex excretion + host cell export + parasitophorous vacuole membrane; no dedicated organelles; excretes through export mechanisms",
  growthDevelopment: "tachyzoite rapid mitotic division + bradyzoite slow cyst formation + tissue encapsulation; acute + chronic infection cycle progresses through stages",
  reproduction: "tachyzoite asexual + bradyzoite cyst; sexual cycle definitive host felid + oocyst shedding + environmentally resistant sporozoite completes cycle in cat",
  irritability: "host cell manipulation + immune evasion; cytokine + host modulation; bradyzoite + tissue cyst stress response adapts to host conditions",
  movement: "active host cell egress + gliding motility (conoid + adhesins) + invasion + peripheral dissemination; intracellular vesicular transport moves within host cell",
  // Deeper biological knowledge
  cellPhysiology: "apicomplexan-specific; apical complex + rhoptry + microneme + invasin + lectin + host cell receptor binding; parasitophorous vacuole + host membrane manipulation; egress + egress protease + egress machinery executes exit",
  homeostasis: "host nutrient + oxygen + iron homeostasis; apicoplast + mitochondrial metabolic interplay; iron-sulfur cluster + host-derived; drug target vulnerability identifies targets for intervention",
  ecology: "obligate intracellular parasite; felid definitive host + oocyst shedding + environmental sporulation + intermediate host + tissue cyst; zoonosis + pregnancy risk spreads through environment",
  genetics: "diploid under stress; ~80 Mb genome; ~40% genes shared with humans; apical complex gene family expansion; antigenic variation VSG-like varies surface antigens",
  evolution: "Apicomplexa ~500 Mya + alveolate divergence; Plasmodium + Toxoplasma + Cryptosporidium; host adaptation + immune evasion arms race has shaped relationships",
  reception: "host cell surface + receptor recognition + egress trigger; chemical + temperature + host-derived cue; host immune modulation sensing detects host state",
  responseCoordination: "apicomplexan-specific; calcium + egress + invasion + motility + host egress protease cascade; host cell invasion + vacuole formation signaling coordinates entry and exit",
  supportMovement: "apicoconus + adhesins + myosin-A + gliding motor; substrate + host cell + vacuole traversal; actinomyosin + motility + invasion + dissemination propels through host",
  cellLevel: [
    "no bones; apicoplast + apical complex + mitochondrion + nucleus + nucleoplast",
    "no vascular; endomembrane + apical complex",
    "no nervous; chemical + motile signaling",
    "tissues: acellular (in vitro); fluids: parasitophorous vacuole + host cytoplasm",
  ],
  weight: 1e-15,
},

// ============ V I R O L O G Y (strictly not "living" but the Ã† must model them) ============
{
  binomial: "HIV-1",
  rank: C("Viroids (uncultured)", "Retroviruses", "Retroviridae", "Orthoretrovirinae", "Lentivirinae", "Lentivirus"),
  traits: [
    "human immunodeficiency virus; retrovirus",
    "~30% genes shared with humans (endogenous retroviruses)",
    "integrates into host genome; latent reservoir",
    "T4 (CD4+) T-cell tropic",
  ],
  // Fundamental life processes — acellular virus description
  nutrition: "no metabolism acellular; host-cell obligate + replication machinery + reverse transcriptase + integrase + protease provided by host cell",
  respiration: "no metabolic gaseous exchange acellular; host-cell endocytosis + membrane fusion + entry; no respiration occurs outside host cell",
  gaseousExchange: "no gaseous exchange acellular; capsid + envelope + host endosomal trafficking + membrane fusion entry; no respiration occurs outside host cell",
  excretion: "no metabolic excretion acellular; host-cell degradation + proteasomal + lysosomal host-pathway; viral particle release exits host cell",
  growthDevelopment: "no development acellular; virion assembly + maturation + reverse transcription + integration + protease processing matures within host cell",
  reproduction: "no reproduction acellular; single-cycle + multi-cycle + host-cell lysis + budding + reverse transcription + integration multiplies inside host cell",
  irritability: "no sensitivity acellular; host-cell + environmental + stress induction + viral entry + defense RNAi + immune response interacts with host defenses",
  movement: "no locomotion acellular; virion release + host-cell egress + extracellular + vector-mediated + cell-to-cell spreads between cells",
  // Deeper biological knowledge
  cellPhysiology: "acellular virion + RNA + reverse transcriptase + integrase + protease + capsid + envelope (gp120/gp41) + RNA genome; host-range determinant + tropism + entry receptor CD4 + CCR5 specifies which cells can infect",
  homeostasis: "no homeostasis acellular; virion stability + environmental persistence + host-cell entry competence + formulation buffer + cryoprotectant preserves infectivity",
  ecology: "global human pandemic; tissue tropism CD4+ T-cells + macrophages + dendritic cells; zoonosis + SIV ancestor + recombination + escape mutant evolves within hosts",
  genetics: "diploid RNA genome; ~9.7 kb; ~30% genes shared with humans (endogenous retroviruses); high mutation rate + reverse transcription errors; protease inhibitor resistance mutations arise under drug pressure",
  evolution: "Lentivirus + SIVcpz + chimpanzee + cross-species + HIV-1 M/N/O groups + recombinant + vaccine escape + drug resistance changes under selective pressure",
  reception: "no nervous; host-cell surface receptor + proteoglycan + heparan sulfate + entry receptor + species-specific tropism; RNAi + immune defense evasion interacts with host immune system",
  responseCoordination: "no neural; host-cell entry + replication + assembly + egress + release + extracellular + vector-mediated + cell-to-cell programmed + viral regulatory pathways controls cycle within host",
  supportMovement: "no locomotion acellular; virion release + host-cell egress + extracellular + vector-mediated + cell-to-cell spreads between cells",
  cellLevel: [
    "no bones; capsid + envelope (gp120/gp41) + RNA + reverse transcriptase + integrase + protease",
    "no vascular; endocytosis + membrane fusion",
    "no nervous; chemotaxis + host cell signaling",
    "tissues: acellular; fluids: viral RNA + capsid lumen + envelope",
  ],
  weight: 1e-15,
},

{
  binomial: "SARS-CoV-2",
  rank: C("Viroids (uncultured)", "Coronaviruses", "Coronaviridae", "Coronavirinae", "Betacoronavirinae", "Betacoronavirus"),
  traits: [
    "coronavirus; RNA + envelope + spike protein",
    "~30% genes shared with humans (endogenous + viral)",
    "ACE2-receptor entry; latency + reactivation",
  ],
  // Fundamental life processes — acellular virus description
  nutrition: "no metabolism acellular; host-cell obligate + replication machinery + spike + RdRp + protease provided by host cell",
  respiration: "no metabolic gaseous exchange acellular; host-cell endocytosis + membrane fusion + entry; no respiration occurs outside host cell",
  gaseousExchange: "no gaseous exchange acellular; capsid + envelope + spike + host endosomal trafficking + membrane fusion entry; no respiration occurs outside host cell",
  excretion: "no metabolic excretion acellular; host-cell degradation + proteasomal + lysosomal host-pathway; viral particle release exits host cell",
  growthDevelopment: "no development acellular; virion assembly + maturation + spike + RdRp + packaging signal + protease processing matures within host cell",
  reproduction: "no reproduction acellular; single-cycle + multi-cycle + host-cell lysis + budding + reverse transcription + integration multiplies inside host cell",
  irritability: "no sensitivity acellular; host-cell + environmental + stress induction + viral entry + defense RNAi + immune response interacts with host defenses",
  movement: "no locomotion acellular; virion release + extracellular + vector-mediated + cell-to-cell spreads between cells",
  // Deeper biological knowledge
  cellPhysiology: "acellular virion + RNA + envelope + spike protein + RdRp + protease + host-range determinant + ACE2-receptor binding + furin cleavage site; virion size ~50-200 nm + genomic RNA ~30 kb physical characteristics",
  homeostasis: "no homeostasis acellular; virion stability + environmental persistence + host-cell entry competence + formulation buffer + cryoprotectant preserves infectivity",
  ecology: "global pandemic + zoonosis + bat + intermediate host + human-to-human transmission + airborne + fomite + superspreader events spreads through populations",
  genetics: "positive-sense RNA genome; ~29.9 kb; ~30% genes shared with humans (endogenous + viral); spike mutations + immune escape + vaccine updates evolve under selection",
  evolution: "SARS-CoV-2 + SARS-CoV-1 + MERS + betacoronavirus + zoonotic + recombination + variant emergence + immune escape + vaccine updates evolve continuously",
  reception: "no nervous; host-cell surface receptor ACE2 + protease + entry + species-specific tropism; RNAi + immune defense evasion interacts with host immune defenses",
  responseCoordination: "no neural; host-cell entry + replication + assembly + egress + release + extracellular + vector-mediated + cell-to-cell programmed + viral regulatory pathways controls cycle within host",
  supportMovement: "no locomotion acellular; virion release + extracellular + vector-mediated + cell-to-cell spreads between cells",
  cellLevel: [
    "no bones; capsid + envelope + spike + RNA + RdRp + protease",
    "no vascular; endocytosis + membrane fusion",
    "no nervous; chemotaxis + host signaling",
    "tissues: acellular; fluids: viral RNA + capsid lumen + envelope",
  ],
  weight: 1e-15,
},

{
  binomial: "Baculovirus",
  rank: C("Viroids (uncultured)", "Baculoviruses", "Baculoviridae", "Alphabaculovirinae", "Betaletovirus", "Betabaculovirus"),
  traits: [
    "insect pathogen; model for recombinant protein production",
    "~10% genes shared with humans",
    "occlusion body; polyhedrin + budded virus",
  ],
  // Fundamental life processes — acellular virus description
  nutrition: "no metabolism acellular; host-cell obligate + recombinant protein production machinery; baculovirus expression vector system uses host cell machinery",
  respiration: "no metabolic gaseous exchange acellular; host-cell endocytosis + membrane fusion + entry; no respiration occurs outside host cell",
  gaseousExchange: "no gaseous exchange acellular; capsid + envelope + host endosomal trafficking + membrane fusion entry; no respiration occurs outside host cell",
  excretion: "no metabolic excretion acellular; host-cell degradation + proteasomal + lysosomal host-pathway; viral particle release exits host cell",
  growthDevelopment: "no development acellular; virion assembly + maturation + occlusion body formation + polyhedrin encapsulation matures within host cell",
  reproduction: "no reproduction acellular; single-cycle + multi-cycle + host-cell lysis + budding + occlusion body release + environmental persistence spreads outside host",
  irritability: "no sensitivity acellular; host-cell + environmental + stress induction + viral entry + defense RNAi + immune response interacts with host defenses",
  movement: "no locomotion acellular; virion release + occlusion body dispersal + environmental transmission + vector-mediated spreads between hosts and environment",
  // Deeper biological knowledge
  cellPhysiology: "acellular virion + capsid + envelope + double-stranded DNA + RNA polymerase + protease + lepidopteran-specific tropism; occlusion body + polyhedrin + budded virus envelope + budding",
  homeostasis: "no homeostasis acellular; virion stability + environmental persistence + host-cell entry competence + formulation buffer + cryoprotectant preserves infectivity",
  ecology: "insect pathogen + recombinant protein production system; baculovirus expression vector system lepidopteran + Sf9 + High5 cells; agricultural biocontrol + gene delivery applications use the system",
  genetics: "diploid? no — circular dsDNA; ~100-150 kb genome; lepidopteran-specific; occlusion body + polyhedrin + budded virus; recombinant transgene insertion enables manipulation",
  evolution: "Baculoviridae ~400-500 Mya insect + co-evolution; viral + host genome integration + domesticated + recombinant derivative; expression vector system development has been engineered",
  reception: "no nervous; host-cell surface receptor + proteoglycan + heparan sulfate + entry receptor + species-specific tropism; RNAi + immune defense evasion interacts with host defenses",
  responseCoordination: "no neural; host-cell entry + replication + assembly + egress + occlusion body + release + environmental persistence programmed + viral regulatory pathways controls cycle",
  supportMovement: "no locomotion acellular; virion release + occlusion body dispersal + environmental transmission + vector-mediated spreads between hosts and environment",
  cellLevel: [
    "no bones; capsid + envelope + occlusion body + DNA + RNA pol + protease",
    "no vascular; endocytosis + host endosomal trafficking",
    "no nervous; chemotaxis + host signaling",
    "tissues: acellular; fluids: viral DNA + capsid lumen + envelope",
  ],
  weight: 1e-15,
},

// ============ SYMBIOSIS / COMPLEX COMMUNITIES ============
{
  binomial: "Lichen (symbiosis)",
  rank: C("Fungi + Plantae", "Dikarya + Tracheophyta", "Basidiomycota + Magnoliopsida", "–", "–", "Lecanora / Cladina / etc."),
  traits: [
    "symbiosis of fungus + photosynthetic partner (alga/cyanobacterium)",
    "not a single organism; the Ã† models it as a community",
    "pioneer on bare rock; extreme environments",
  ],
  // Fundamental life processes — dual-organism description
  nutrition: "dual symbiont nutrition; fungal partner saprotrophic + decomposer + fungal enzyme + lignin cellulose breaks down organic matter; photosynthetic partner photoautotrophic + CO₂ fixation + carbohydrate + O₂ production generates sugars and oxygen",
  respiration: "dual gaseous exchange; fungal partner cutaneous + mycelial surface O₂/CO₂; photosynthetic partner stomatal + chloroplast + light-dependent O₂ release produces oxygen from light",
  gaseousExchange: "partner-dependent; fungal hyphae diffusion + cyanobacterial heterocyst + algal stomatal + leaf-like structure; O₂/CO₂ exchange across symbiotic interface gas exchange between two organisms",
  excretion: "dual waste management; fungal ammonia + metabolic + fungal partner; photosynthetic carbohydrate + O₂ release balance + cyanobacterial nitrogen fixation assimilation balances nitrogen between partners",
  growthDevelopment: "symbiotic thallus + colony expansion; lichen pioneer rock + bark + soil substrate; growth rate slow + centimeter-per-century + morphological differentiation + cortex + photobiont layer",
  reproduction: "symbiotic propagule + soredia + isidia + aerial dispersal; fungal spores + algal/cyanobacterial fragmentation + vegetative; sexual + asexual mixed + lichen-specific",
  irritability: "symbiotic stress response + environmental + desiccation + heat + light + chemical; partner compatibility + metabolite exchange + stability maintains the partnership",
  movement: "no locomotion; thallus expansion + colony growth + soredia + isidia aerial dispersal + water + wind; rock-weathering + mineral accumulation",
  // Deeper biological knowledge
  cellPhysiology: "dual-cell organization; fungal hyphae + photobiont (alga/cyanobacterial) cells + extracellular matrix + lichen-specific secondary metabolites + cortical + medullary layers; symbiosis-specific gene expression regulates partnership",
  homeostasis: "water balance + desiccation tolerance + dual metabolism + photosynthetic + fungal; ionic + pH + osmolarity across fungal + photobiont boundary; mycobiont + photobiont regulation",
  ecology: "pioneer bare rock + extreme environment + crust + soil + tundra + desert; mycobiont + photobiont specificity + compatibility + lichen zonation; symbiotic nitrogen fixation + carbon + mineral cycling",
  genetics: "dual genome; fungal diploid + photobiont haploid + cyanobacterial; co-evolution + specificity + compatibility locus + holobiont meta-genome",
  evolution: "lichen syndrome convergent evolution; fungal + photobiont independent origins",
  reception: "no nervous; environmental + light + chemical + desiccation + partner recognition + specific metabolite + signaling + inter-symbiont communication",
  responseCoordination: "no neural; environmental + light + chemical + desiccation + partner signaling + metabolic + ionic + hormonal-like fungal + photobiont communication",
  supportMovement: "no locomotion; thallus expansion + rock-weathering + mineral accumulation + soil stabilization + crust formation + substratum attachment",
  cellLevel: [
    "no bones; fungal hyphae + algal/cyanobacterial cells",
    "no vascular; diffusion + osmosis between partners",
    "no nervous; chemical + hormonal signaling between partners",
    "tissues: fungal + algal/cyanobacterial; fluids: fungal + algal cytoplasm + extracellular",
  ],
  weight: 1e-3,
},
];
// ---------------------------------------------------------------------------
// 3. PROTOTYPES — the two human reference organisms
//    Every other human character is derived as a variation of these two.
//    They carry a FULL cell-level build: cell -> tissue -> organ -> system ->
//    whole organism.
// ---------------------------------------------------------------------------

const BONES = [
  "skull", "mandible", "spine (C1-C7, T1-T12, L1-L5, S1-S5, coccyx)",
  "sternum", "ribs (12 pairs)", "clavicles", "scapulae",
  "humerus (2)", "radius + ulna (2)", "carpals (2x8)", "metacarpals (2x5)", "phalanges (2x14)",
  "pelvis (ilium, ischium, pubis)", "femur (2)", "patellae (2)", "tibia + fibula (2)",
  "tarsals (2x7)", "metatarsals (2x5)", "toe phalanges (2x14)",
];

const ARTERIES = [
  "aorta (ascending, arch, descending)", "carotid (common, internal, external)",
  "coronary (L + R)", "subclavian", "brachial", "radial", "ulnar",
  "cerebral (anterior, middle, posterior)", "renal", "mesenteric (superior, inferior)",
  "hepatic", "splenic", "iliac (common, internal, external)", "femoral", "popliteal",
  "tibial", "dorsal pedal",
];

const VEINS = [
  "vena cava (superior, inferior)", "coronary sinus", "brachiocephalic",
  "jugular (internal, external)", "subclavian", "axillary", "brachial", "cephalic",
  "basilic", "portal", "hepatic", "renal", "gonadal", "iliac", "femoral", "great saphenous",
];

const NERVES = [
  "12 cranial nerves (I-XII): olfactory, optic, oculomotor, trochlear, trigeminal, abducens, facial, vestibulocochlear, glossopharyngeal, vagus, accessory, hypoglossal",
  "31 spinal nerve pairs (C1-C8, T1-T12, L1-L5, S1-S5, coccygeal)",
  "vagus (X) — parasympathetic", "sciatic (L4-S3)", "femoral (L2-L4)",
  "peroneal + tibial (L4-S2)", "median, ulnar, radial (brachial plexus)",
  "somatic + autonomic (sympathetic + parasympathetic)",
];

const LYMPHATICS = [
  "thoracic duct", "right lymphatic duct",
  "cervical, axillary, inguinal, mesenteric, iliac lymph node groups",
  "thymus", "spleen", "tonsils", "adenoids", "Peyer's patches",
];

const TISSUES = [
  "epithelial (simple, stratified, pseudostratified, transitional)",
  "connective (dense, loose, cartilage, bone, blood)",
  "muscular (skeletal, cardiac, smooth)",
  "nervous (neurons, neuroglia)",
];

const FLUIDS = [
  "blood (~5 L)", "lymph (~1.5 L/day)", "cerebrospinal (~1.5 L)", "urine (~1.5 L/day)",
  "sweat (~0.5-1.5 L/day)", "saliva (~1 L/day)", "mucus", "pericardial", "pleural",
  "peritoneal", "synovial", "choroid",
];

const ORGANS = [
  "heart (4 chambers, valves, conduction)", "aorta + arteries + veins + capillaries",
  "lungs (alveoli ~300M)", "trachea", "bronchi", "bronchioles", "diaphragm",
  "mouth, esophagus, stomach (fundus, body, antrum, pylorus)",
  "liver (hepatocytes, biliary tree)", "gallbladder", "pancreas (exocrine + endocrine)",
  "small intestine (duodenum, jejunum, ileum; villi + microvilli)",
  "large intestine (cecum, colon, rectum)", "appendix",
  "brain (cerebrum, cerebellum, brainstem, diencephalon)", "spinal cord",
  "12 cranial nerves", "31 spinal nerve pairs", "peripheral nerves + ganglia",
  "hypothalamus + pituitary", "thyroid + parathyroids", "adrenals (cortex + medulla)",
  "pancreas (islets of Langerhans)", "gonads (testes / ovaries)", "thymus", "pineal",
  "spleen", "bone marrow", "lymph nodes", "MALT (tonsils, adenoids, Peyer's patches)",
  "kidneys (nephrons ~1M each)", "ureters", "bladder", "urethra",
  "206 bones", "cartilage", "ligaments", "tendons", "muscles (~600)",
  "skin (epidermis, dermis, hypodermis)", "hair follicles", "sweat + sebaceous glands",
  "eyes (cornea, lens, retina, optic nerve)", "ears (cochlea, semicircular canals, otoliths)",
  "nose + olfactory epithelium", "tongue + taste buds",
];

const SYSTEMS = [
  "cardiovascular", "respiratory", "digestive", "nervous", "endocrine",
  "immune/lymphatic", "urinary", "reproductive (male)", "reproductive (female)",
  "musculoskeletal", "integumentary", "sensory", "blood / hematopoietic",
];

function humanOrgans(sex) {
  const male = [
    "testes (2, ~100M sperm/day each)", "epididymis", "vas deferens",
    "seminal vesicles", "prostate", "bulbourethral glands", "penis", "scrotum",
  ];
  const female = [
    "ovaries (2, ~400K oocytes at birth)", "fallopian tubes (2)",
    "uterus (fundus, body, isthmus, cervix)", "cervix", "vagina",
    "external genitalia", "mammary glands",
  ];
  const shared = [...ORGANS, ...(sex === "male" ? male : female)];
  return {
    sex,
    shared,
    maleOnly: sex === "male" ? male : [],
    femaleOnly: sex === "female" ? female : [],
    bones: BONES,
    arteries: ARTERIES,
    veins: VEINS,
    nerves: NERVES,
    lymphatics: LYMPHATICS,
    tissues: TISSUES,
    fluids: FLUIDS,
    systems: SYSTEMS,
  };
}

export const PROTOTYPES = {
  protomale: {
    id: "protomale",
    label: "Male human prototype",
    sex: "male",
    binomial: "Homo sapiens",
    rank: C("Animalia", "Chordata", "Mammalia", "Primates", "Hominidae", "Homo"),
    karyotype: "46,XY",
    traits: [
      "bipedal, fully upright",
      "fully developed neocortex; language + abstract reasoning",
      "higher muscle mass + bone density baseline",
      "broader shoulders, narrower pelvis",
      "testosterone-dominant endocrine axis",
      "viviparous; no pregnancy; lactation capability (functional but rare)",
    ],
    organs: humanOrgans("male"),
    systems: SYSTEMS,
    cellLevel: [
      "cell (~30-40 trillion in adult; each with nucleus, organelles)",
      "tissues (4 basic types + organ-specific)",
      "organs (see organs tree)",
      "organ-systems (13)",
      "whole organism",
    ],
    weight: 1.0,
  },
  protofemale: {
    id: "protofemale",
    label: "Female human prototype",
    sex: "female",
    binomial: "Homo sapiens",
    rank: C("Animalia", "Chordata", "Mammalia", "Primates", "Hominidae", "Homo"),
    karyotype: "46,XX",
    traits: [
      "bipedal, fully upright",
      "fully developed neocortex; language + abstract reasoning",
      "higher body-fat percentage baseline (essential for reproduction)",
      "wider pelvis, narrower shoulders",
      "estrogen + progesterone-dominant endocrine axis; ovulatory cycle",
      "capacity for pregnancy + lactation",
    ],
    organs: humanOrgans("female"),
    systems: SYSTEMS,
    cellLevel: [
      "cell (~30-40 trillion in adult; each with nucleus, organelles)",
      "tissues (4 basic types + organ-specific)",
      "organs (see organs tree)",
      "organ-systems (13)",
      "whole organism",
    ],
    weight: 1.0,
  },
};

let _charSeq = 0;

/** Build a specific human character from a prototype + real-world traits. */
export function buildHumanCharacter(prototypeId, traits, rng = mulberry32(0x9e3779b9)) {
  const proto = PROTOTYPES[prototypeId];
  if (!proto) throw new Error("unknown prototype: " + prototypeId);
  void rng;
  return {
    ...proto,
    characterId: "char-" + String(_charSeq++).padStart(5, "0"),
    traits,
    derivedFrom: prototypeId,
  };
}

/** Build a non-human organism from the LIVING_THINGS catalog by binomial. */
export function buildOrganism(binomial, traits = {}) {
  const base = LIVING_THINGS.find((l) => l.binomial === binomial);
  if (!base) throw new Error("unknown organism: " + binomial);
  return {
    ...base,
    organismId: "org-" + Math.floor((traits.seed ?? 1) * 1e9) % 1e9,
    traits: { ...(base.traits ?? {}), ...traits },
  };
}

export function allBinomials() {
  const seen = new Set();
  const out = [];
  for (const l of LIVING_THINGS) {
    if (!l.binomial || seen.has(l.binomial)) continue;
    seen.add(l.binomial);
    out.push(l.binomial);
  }
  return out;
}

export default {
  HIERARCHY,
  LIVING_THINGS,
  PROTOTYPES,
  buildHumanCharacter,
  buildOrganism,
  allBinomials,
};