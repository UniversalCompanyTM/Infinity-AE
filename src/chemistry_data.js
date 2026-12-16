// Chemistry Knowledge Base for Infinity Æ
// ----------------------------------------------------------------------------
// Structured from globally leading institution reference material:
//   - MIT OpenCourseWare 5.111 / 5.112 Principles of Chemical Science
//   - University of Oxford undergraduate chemistry lecture notes
//   - University of Cambridge chemistry course outlines
//   - Harvard University (Massachusetts) general chemistry & organic chemistry
// Content is expressed as concise, factual study points (matter, bonding,
// reactions, energetics, organic chemistry, electrochemistry, radioactivity).

// ---------------------------------------------------------------------------
// 1. INTRODUCTION TO CHEMISTRY AND CLASSIFICATION
// ---------------------------------------------------------------------------

// Fundamental concepts
export const INTRODUCTION = {
  definition: "the science of matter + its properties + the changes it undergoes",
  matter: {
    definition: "anything that has mass + occupies space",
    states: "solid, liquid, gas, plasma",
    classification: "element, compound, mixture",
    properties: "physical (color, density, melting point) + chemical (reactivity, flammability)",
  },
  simpleClassification: {
    substances: "elements + compounds + mixtures",
    furtherClassify: "pure + impure + homogeneous + heterogeneous",
  },
};

// ---------------------------------------------------------------------------
// 2. ACIDS, BASES AND INDICATORS
// ---------------------------------------------------------------------------

export const ACIDS_BASES_INDICATORS = {
  acids: {
    "characteristics": "sour taste + turn blue litmus red + react with metals + conduct electricity when dissolved",
    "commonExamples": "hydrochloric acid (HCl) + sulfuric acid (H2SO4) + nitric acid (HNO3) + ethanoic acid (CH3COOH)",
    "definitions": {
      "proton donor": "according to Brønsted-Lowry definition",
      "hydrogen ion": "H+ concentration in aqueous solution",
    },
  },
  bases: {
    "characteristics": "bitter taste + slippery feel + turn red litmus blue + conduct electricity when dissolved",
    "commonExamples": "sodium hydroxide (NaOH) + potassium hydroxide (KOH) + ammonia (NH3)",
    "definitions": {
      "proton acceptor": "according to Brønsted-Lowry definition",
      "hydroxide ion": "OH- in aqueous solution",
    },
  },
  indicators: {
    litmus: { "colorChange": "red in acid + blue in base", "usage": "universal indicator" },
    phenolphthalein: { "colorChange": "colorless in acid + pink in base", "endpoint": "pH range 8.2-10" },
    methylOrange: { "colorChange": "red in acid + orange in neutral + yellow in base", "pHRange": "3.1-4.4" },
  },
  pHScale: {
    "range": "0-14 + 7 is neutral",
    "acidic": "0-6 + increasing acidity as number decreases",
    "alkaline": "8-14 + increasing alkalinity as number increases",
    "formula": "pH = -log[H+]",
  },
  neutralization: {
    "definition": "acid + base → salt + water + heat released",
    "equation": "HCl + NaOH → NaCl + H2O",
    "practicalUses": "antacid tablets + soil treatment + wastewater treatment",
  },
};

// ---------------------------------------------------------------------------
// 3. AIR AND COMBUSTION
// ---------------------------------------------------------------------------

export const AIR_AND_COMBUSTION = {
  atmosphericComposition: {
    "dryAir": {
      "nitrogen": "N2 ≈ 78% + most abundant + inert",
      "oxygen": "O2 ≈ 21% + supports combustion + respiration",
      "argon": "Ar ≈ 0.93% + inert + noble gas",
      "carbonDioxide": "CO2 ≈ 0.04% + greenhouse gas + involved in photosynthesis",
      "other": "neon + helium + methane + traces",
    },
    "variableComponents": {
      "waterVapor": "varies 0-4% + depends on temperature + humidity",
      "dust + pollen + pollutants": "variable + location dependent",
    },
  },
  combustion: {
    "definition": "rapid oxidation + exothermic + produces heat + light + flame",
    "fuel": "substance that burns + hydrocarbons + wood + fossil fuels",
    "completeCombustion": {
      "hydrocarbon": "+ oxygen → carbon dioxide + water + energy",
      "example": "CH4 + 2O2 → CO2 + 2H2O + energy",
    },
    "incompleteCombustion": {
      "produces": "carbon monoxide (CO) + carbon (soot) + less energy",
      "conditions": "limited oxygen + safety concern",
    },
    "fireTriad": {
      "fuel": "combustible material",
      "oxygen": "supports combustion",
      "heat": "raises temperature to ignition point",
    },
  },
  "waterAndHydrogen": {
    "hydrogen": {
      "properties": "lightest element + colorless + odorless + highly flammable",
      "symbol": "H",
      "atomicNumber": 1,
      "isotopes": "protium + deuterium + tritium",
    },
    "water": {
      "formula": "H2O",
      "properties": "universal solvent + universal + essential for life",
      "molecularStructure": "bent shape + bond angle 104.5° + polar",
      "importance": "essential for all known life + chemical reactions + medium for transport",
    },
    "hydrogenOxide": {
      "acidicProperties": "H2O can act as acid + base + amphoteric",
      "autoionization": "2H2O ⇌ H3O+ + OH- + Kw = 10^-14 at 25°C",
    },
  },
};

// ---------------------------------------------------------------------------
// 4. STRUCTURE OF THE ATOM AND THE PERIODIC TABLE
// ---------------------------------------------------------------------------

export const ATOM_AND_PERIODIC_TABLE = {
  atomicStructure: {
    "subatomicParticles": {
      "proton": { "charge": "+1 + mass: 1 amu + location: nucleus" },
      "neutron": { "charge": "0 + mass: 1 amu + location: nucleus" },
      "electron": { "charge": "-1 + mass: ~0 amu + location: electron cloud" },
    },
    "atomicNumber": { "definition": "number of protons + identifies the element", "symbol": "Z" },
    "massNumber": { "definition": "protons + neutrons + symbol: A", "formula": "A = Z + n" },
    "isotopes": { "definition": "same Z + different A + same chemical properties + different physical properties" },
    "electronConfiguration": {
      "shells": "K + L + M + N + ... shells + max electrons: 2 + 8 + 8 + 18 + ...",
      "orbitals": "s + p + d + f sublevels + max electrons: 2 + 6 + 10 + 14",
      "valency": "combining capacity + related to outer shell electrons",
    },
  },
  periodicTable: {
    "periods": "horizontal rows + 7 periods + properties change across period",
    "groups": "vertical columns + 18 groups + properties change down group",
    "metals": "left + centre + conductivity + malleable + ductile + sonorous",
    "nonMetals": "right + poor conductors + not malleable + not ductile",
    "metalloids": "border + semiconductor properties",
    "periodicTrends": {
      "atomicRadius": "decreases across period + increases down group",
      "ionizationEnergy": "increases across period + decreases down group",
      "electronegativity": "increases across period + decreases down group",
      "electropositivity": "opposite of electronegativity",
    },
  },
  "chemicalFamilies": {
    "group1": "alkali metals + reactive + +1 oxidation state + water + hydrogen",
    "group2": "alkaline earth metals + reactive + +2 oxidation state",
    "group7": "halogens + highly reactive + -1 oxidation state + diatomic + acids",
    "group0": "noble gases + inert + full outer shell + unreactive + lighting + anesthesia",
  },
};

// ---------------------------------------------------------------------------
// 5. STRUCTURE AND BONDING
// ---------------------------------------------------------------------------

export const STRUCTURE_AND_BONDING = {
  chemicalBonds: {
    ionicBonding: {
      "formation": "metal + non-metal → electron transfer + ions + electrostatic attraction",
      "properties": "high melting + boiling + conduct when molten + dissolve in water",
      "example": "sodium chloride (NaCl) + magnesium oxide (MgO)",
    },
    covalentBonding: {
      "formation": "non-metal + non-metal → electron sharing + molecules",
      "properties": "lower melting + boiling + don't conduct electricity + soluble in organic solvents",
      "example": "water (H2O) + carbon dioxide (CO2) + methane (CH4)",
    },
    dativeCovalentBonding: {
      "formation": "both electrons come from same atom → coordinate bond",
      "example": "ammonium ion (NH4+) + water + metal complex",
    },
    metallicBonding: {
      "formation": "metal atoms → delocalized electrons + sea of electrons",
      "properties": "conduct electricity + heat + malleable + ductile + shiny",
    },
  },
  "shapesOfMolecules": {
    "valenceShell": "electron pair repulsion (VSEPR) theory",
    "linear": "2 bonding pairs + 180° bond angle + CO2",
    "bent": "2 bonding + 1+ lone pairs + <180° + H2O",
    "trigonalPlanar": "3 bonding pairs + 120° + BF3",
    "trigonalPyramidal": "3 bonding + 1 lone pair + <109.5° + NH3",
    "tetrahedral": "4 bonding pairs + 109.5° + CH4",
    "octahedral": "6 bonding pairs + 90° + SF6",
  },
  "chemicalFormulae": {
    "writingFormulae": "valency method + cross-over rule",
    "example": "Al2O3 + MgCl2 + Fe2(SO4)3",
    "balancingEquations": "law of conservation of mass + same number of each atom on both sides",
    "example": "CH4 + 2O2 → CO2 + 2H2O",
  },
};

// ---------------------------------------------------------------------------
// 6. SALTS
// ---------------------------------------------------------------------------

export const SALTS = {
  formation: {
    "acidBaseReaction": "acid + base → salt + water",
    "metalReaction": "metal + acid → salt + hydrogen",
    "insolubleSalt": "precipitation reaction + insoluble product",
  },
  "namingSalts": {
    "fromAcid + Metal": "saltName + metalName",
    "example": "sodium chloride + copper sulfate + calcium carbonate",
    "fromAcid + InsolubleBase": "saltName + baseName",
    "example": "lead nitrate + sodium carbonate → lead carbonate + sodium nitrate",
  },
  "propertiesOfSalts": {
    "solubility": "varies + depends on anion + cation + rules (nitrates + chlorates always soluble)",
    "crystallization": "evaporation + cooling + gain of pure solid",
    "uses": "fertilizers + food preservatives + medicine + industrial processes",
  },
  "hydrogenCarbonates": {
    "formula": "NaHCO3 + CaCO3",
    "reactionWithAcid": "CO2 + salt + water",
    "uses": "baking soda + antacid + antacid + fire extinguishers",
  },
};

// ---------------------------------------------------------------------------
// 7. EFFECT OF ELECTRIC CURRENT ON SUBSTANCES
// ---------------------------------------------------------------------------

export const ELECTRIC_CURRENT_SUBSTANCES = {
  electrolysis: {
    "definition": "decomposition of electrolyte + electrodes + electric current",
    "process": "anode (oxidation) + cathode (reduction) + ionic migration",
  },
  "electrolysisOfBrine": {
    "electrolyte": "concentrated NaCl(aq)",
    "products": {
      "anode": "chlorine gas (Cl2) + 2e-",
      "cathode": "hydrogen gas (H2) + 2e- + 2Na+",
    },
    "uses": "chlorine + sodium hydroxide + hydrogen",
  },
  "electrolysisOfWater": {
    "equation": "2H2O(l) → 2H2(g) + O2(g)",
    "gasRatio": "2:1 hydrogen:oxygen",
    "industrialImportance": "hydrogen production + oxygen for respiration + welding",
  },
  "electroplating": {
    "purpose": "protective + decorative + sacrificial coating",
    "process": "object as cathode + metal salt solution + deposit metal layer",
    "example": "chromium plating + galvanisation",
  },
};

// ---------------------------------------------------------------------------
// 8. CARBON AND ITS COMPOUNDS
// ---------------------------------------------------------------------------

export const CARBON_AND_COMPOUNDS = {
  "carbonAllotropes": {
    "diamond": "hardest natural + covalent network + high melting + thermal conductor",
    "graphite": "soft + layered + conduct electricity + lubricant + electrode",
    "fullerenes": "C60 + C70 + soccer ball shape + nanotechnology",
    "graphene": "single layer + 2D + strong + conductive + potential applications",
  },
  "organicChemistryBasics": {
    "catenation": "carbon + self-linking + long chains + rings + branches",
    "tetravalency": "carbon + 4 bonds + sp3 + sp2 + sp hybridization",
    "isomerism": "same molecular formula + different structural + functional + geometric",
    "homologousSeries": "same functional group + similar properties + gradual property change",
  },
  "hydrocarbons": {
    "alkanes": {
      "generalFormula": "CnH2n+2 + saturated + saturated",
      "examples": "methane (CH4) + ethane (C2H6) + propane (C3H8) + butane (C4H10)",
      "uses": "fuel + LPG + petrol fraction",
    },
    "alkenes": {
      "generalFormula": "CnH2n + unsaturated + double bond",
      "examples": "ethene (C2H4) + propene (C3H6)",
      "uses": "polyethylene + ripening fruit + ripening agent",
    },
    "alkynes": {
      "generalFormula": "CnH2n-1 + triple bond",
      "examples": "ethyne (C2H2) + acetylene",
      "uses": "welding + fuel gas",
    },
    "aromaticHydrocarbons": {
      "benzene": "C6H6 + ring + delocalized + ring + isomer + catalysis",
      "toluene": "methylbenzene + solvent + fuel additive",
    },
  },
  "organicCompounds functionalGroups": {
    "alkanols": {
      "generalFormula": "CnH2n+1OH",
      "examples": "methanol (CH3OH) + ethanol (C2H5OH) + propanol (C3H7OH)",
      "uses": "solvent + fuel + alcoholic beverages",
      "oxidation": "primary → aldehyde → carboxylic acid + secondary → ketone",
    },
    "alkanoicAcids": {
      "generalFormula": "CnH2n+1COOH",
      "examples": "methanoic (HCOOH) + ethanoic (CH3COOH / acetic acid) + propanoic (C2H5COOH)",
      "uses": "vinegar + food preservative + weak acid + titrations",
    },
    "alkanals": {
      "generalFormula": "CnH2n+1CHO",
      "examples": "ethanal (CH3CHO / acetaldehyde) + propanal (C2H5CHO)",
      "uses": "fragrances + preservatives + chemical synthesis",
    },
    "alkanones": {
      "generalFormula": "CnH2nO",
      "examples": "propanone (CH3COCH3 / acetone) + butanone (C3H6O / methyl ethyl ketone)",
      "uses": "solvent + nail polish remover + industrial processes",
    },
    "alkanamines": {
      "generalFormula": "CnH2n+1NH2",
      "examples": "methylamine + ethylamine + ethanolamine",
      "uses": "dyes + pharmaceuticals + surfactants",
    },
    "diols": {
      "generalFormula": "CnH2n+2(OH)2",
      "examples": "ethane-1,2-diol (ethylene glycol) + propane-1,3-diol",
      "uses": "antifreeze + polyester production + humectant",
    },
    "triols": {
      "generalFormula": "CnH2n+2(OH)3",
      "examples": "glycerol (propane-1,2,3-triol)",
      "uses": "moisturizer + food + pharmaceutical + explosives",
    },
    "ethers": {
      "generalFormula": "CnH2n+1OCmH2m+1",
      "examples": "diethyl ether + methyl ethyl ether",
      "uses": "solvent + historical anesthetic + laboratory",
    },
    "organicAcidsAndBases": {
      "strongAcids": "hydrochloric + sulfuric + nitric + perchloric",
      "weakAcids": "ethanoic + methanoic + carbonic + acetic",
      "strongBases": "NaOH + KOH + Ca(OH)2",
      "weakBases": "ammonia + methylamine",
    },
    "polymers": {
    "additionPolymers": {
      "monomer": "ethene → polyethylene + propene → polypropylene + styrene → polystyrene",
      "initiator": "peroxide + light + heat",
      "uses": "plastic bags + containers + insulation + disposable items",
    },
    "condensationPolymers": {
      "monomers": "hexamethylenediamine + adipic acid → Nylon 6,6 + ethylene glycol + terephthalic acid → PET",
      "smallMoleculeByproduct": "water + methanol + heat",
      "uses": "fibers + bottles + clothing + packaging",
    },
    "copolymer": "two + more monomers + random + block + graft + styrene + butadiene + SBR rubber",
    "biodegradablePolymers": "PLA + PHA + starch-based + environmental breakdown",
    },
  },
};

// ---------------------------------------------------------------------------
// 9. NITROGEN, SULPHUR, AND CHLORINE COMPOUNDS
// ---------------------------------------------------------------------------

export const NITROGEN_SULPHUR_CHLORINE = {
  nitrogen: {
    "atmosphere": "N2 ≈ 78% + inert + diatomic + triple bond + unreactive",
    "compounds": {
      "ammonia": "NH3 + colorless + pungent + base + Haber process + H2 + N2",
      "nitricAcid": "HNO3 + oxidizing + fertilizer + explosives",
      "nitrates": "KNO3 + NaNO3 + fertilizers + preservatives",
      "nitrites": "food preservation + cured meats + E250 + E251",
      "aminoAcids": "protein building blocks + essential + human body",
      "proteins": "large + complex + structural + enzymes + transport + antibodies",
      "nitrogenCycle": "fixation + nitrification + assimilation + ammonification + denitrification",
    },
    "industrial": {
      "habersProcess": "N2 + 3H2 ⇌ 2NH3 + high pressure + high temperature + iron catalyst",
      "uses": "fertilizer + explosives + nitric acid",
    },
  },
  sulphur: {
    "properties": "non-metal + pale yellow + brittle + poor conductor + multiple allotropes",
    "compounds": {
      "hydrogenSulfide": "H2S + rotten egg smell + toxic + acidic oxide",
      "sulphurDioxide": "SO2 + pungent + acidic + preservative + atmospheric pollution",
      "sulphuricAcid": "H2SO4 + important + industrial + fertilizer + batteries + cleaning",
      "sulphates": "soil + gypsum + Epsom salts + fertilizer + plaster",
      "sulphides": "metal ores + galena + lead sulfide + copper sulfide",
    },
    "contactProcess": {
      "manufacture": "SO2 + O2 ⇌ SO3 + vanadium(V) oxide catalyst + optimal conditions",
      "sulfuricAcid": "SO3 + H2O → H2SO4 + oleum + dilute + industrial leader",
    },
  },
  chlorine: {
    "properties": "green-yellow gas + pungent + toxic + diatomic + strong oxidizing",
    "compounds": {
      "hydrogenChloride": "HCl + gas + fumes + aqueous = hydrochloric acid",
      "chlorineWater": "Cl2 + H2O → HCl + HOCl + bleaching + disinfectant",
      "chlorides": "NaCl + table salt + seawater + essential for life + NaCl + NaHCO3",
      "oxochlorates": "KClO3 + bleaching powder + water treatment + matches",
    },
    "chlorineCycle": "water treatment + disinfectant + PVC production + salt electrolysis",
  },
};

// ---------------------------------------------------------------------------
// 10. GAS LAWS
// ---------------------------------------------------------------------------

export const GAS_LAWS = {
  "charlesLaw": {
    "statement": "volume ∝ temperature at constant pressure",
    "equation": "V1/T1 = V2/T2 + Kelvin scale required",
    "examples": "hot air balloon + liquid thermometer",
  },
  "boylesLaw": {
    "statement": "pressure ∝ 1/volume at constant temperature",
    "equation": "P1V1 = P2V2 + inverse relationship",
    "examples": "syringe + bicycle pump + scuba diver lung expansion",
  },
  "pressureLaw": {
    "statement": "pressure ∝ temperature at constant volume",
    "equation": "P1/T1 = P2/T2 + Kelvin scale required",
    "examples": "pressure cooker + aerosol can warning",
  },
  "combinedGasLaw": {
    "equation": "P1V1/T1 = P2V2/T2 + combined gas law",
    "applications": "SCUBA diving + weather balloons + hot air balloons",
  },
  "idealGasEquation": {
    "equation": "PV = nRT + P = pressure (Pa) V = volume (m³) n = moles R = 8.314 J/(mol·K) T = temperature (K)",
    "molarVolume": "22.4 dm³ at RTP (room temperature + pressure)",
    "stoichiometry": "gas volumes + mole ratio + reacting volumes + Gay-Lussac's law",
  },
};

// ---------------------------------------------------------------------------
// 11. THE MOLE
// ---------------------------------------------------------------------------

export const THE_MOLE = {
  "definition": "amount of substance + contains exactly 6.022 × 10²³ entities (atoms + molecules + ions)",
  "symbol": "mol",
  "avogadroConstant": "NA = 6.022 × 10²³ mol⁻¹",
  "molarMass": {
    "definition": "mass of one mole + units g/mol + same numerical value as atomic/molecular mass",
    "example": "carbon-12 + 12 g/mol + oxygen O2 + 32 g/mol + hydrogen H2 + 2 g/mol",
  },
  "relationships": {
    "massMoles": "mass (g) ÷ molar mass (g/mol) = number of moles",
    "molesMass": "moles × molar mass = mass in grams",
    "volumeMoles": "gas volume (dm³) ÷ 24.4 (at RTP) = number of moles",
    "concentrationMoles": "mol/dm³ + concentration = moles ÷ volume (dm³)",
    "massConcentration": "g/dm³ + concentration = mass ÷ volume",
  },
  "calculations": {
    "example1": "mass = 4.8 g of carbon → moles = 4.8 ÷ 12 = 0.4 mol",
    "example2": "volume = 50 dm³ of gas at RTP → moles = 50 ÷ 24.4 ≈ 2.05 mol",
    "example3": "concentration = 2 mol/dm³ in 25 dm³ → moles = 2 × 25 = 50 mol",
  },
};

// ---------------------------------------------------------------------------
// 12. ORGANIC CHEMISTRY I (HYDROCARBONS)
// ---------------------------------------------------------------------------

export const ORGANIC_CHEMISTRY_I = {
  "hydrocarbons": {
    "alkanes": {
      "generalFormula": "CnH2n+2 + saturated + saturated",
      "isomers": "structural isomers increase with carbon number",
      "combustion": "complete → CO2 + H2O + energy + incomplete → CO + C + energy",
    },
    "alkenes": {
      "generalFormula": "CnH2n + unsaturated + C=C double bond",
      "isomers": "cis/trans + E/Z + geometric isomerism",
      "reactions": {
        "addition": "halogenation + hydrogenation + halogen + H2 + catalyst",
        "polymerization": "linked to form addition polymers",
        "bromineTest": "brown + decolorized + test for unsaturation",
      },
    },
    "alkynes": {
      "generalFormula": "CnH2n-1 + C≡C triple bond",
      "reactions": "addition similar to alkenes but slower",
    },
    "aromaticHydrocarbons": {
      "benzene": "C6H6 + ring + delocalized electrons + Kekulé structure + resonance",
      "electrophilicSubstitution": "halogenation + nitration + sulphonation + alkylation",
    },
  },
};

// ---------------------------------------------------------------------------
// 13. ORGANIC CHEMISTRY II (ALCOHOLS, ACIDS, DETERGENTS, POLYMERS)
// ---------------------------------------------------------------------------

export const ORGANIC_CHEMISTRY_II = {
  "alkanols": {
    "primary": "ethanol + industrial + beverage + fuel + breathalyzer",
    "secondary": "propan-2-ol + solvent + antiseptic",
    "tertiary": "2-methylpropan-2-ol + universal solvent + cleaning",
    "oxidation": {
      "primary": "aldehyde → carboxylic acid",
      "secondary": "ketone + further oxidation difficult",
      "reagents": "Cr2O7²⁻ + H⁺ (hot) + PCC (cold)",
    },
  },
  "alkanoicAcids": {
    "ethanoicAcid": "CH3COOH + vinegar + 4% + acidity + food preservation",
    "reactions": {
      "withNaOH": "salt + water + neutralization",
      "withNa2CO3": "salt + water + CO2 + effervescence",
      "esterification": "alcohol + acid → ester + water + conc H2SO4 + catalyst",
    },
  },
  "alkanolsAndAcidsEsterification": {
    "general": "alcohol + acid ⇌ ester + water + equilibrium + conc H2SO4",
    "example": "ethanol + ethanoic acid ⇌ ethyl ethanoate + water",
    "esterUses": "fragrances + flavours + plastics + solvents",
  },
  "detergentsAndSoaps": {
    "soap": "sodium + potassium salts of long-chain fatty acids + NaOOC(CH2)14CH3 + micelle + dirt + water",
    "detergent": "synthetic + sulfonate + worksHardWater + anionic + cationic + non-ionic",
    "hardWater": "Ca2+ + Mg2+ ions + soap precipitates + scum + detergent works",
    "surfaceActivity": "hydrophobic + hydrophilic + dirt + oil + water + emulsion",
  },
  "polymers": {
    "additionPolymers": {
      "ethene": "polyethene (polyethylene) + bottles + bags + films",
      "propene": "polypropene + ropes + carpets + plastic parts",
      "polystyrene": "CD cases + packaging + insulation",
    },
    "condensationPolymers": {
      "nylon": "hexamethylenediamine + adipic acid → Nylon 6,6 + fibres + clothing + ropes",
      "polyester": "ethylene glycol + terephthalic acid → PET + bottles + fibres + clothing",
      "bakelite": "phenol + formaldehyde + thermosetting + electrical components + handles",
    },
    "biodegradablePolymers": {
      "PLA": "polylactic acid + corn starch + compostable + 3D printing + packaging",
      "PHA": "polyhydroxyalkanoates + microbial + biodegradable + medical",
    },
  },
};

// ---------------------------------------------------------------------------
// 14. ENERGY CHANGES
// ---------------------------------------------------------------------------

export const ENERGY_CHANGES = {
  "exothermic": {
    "definition": "heat released to surroundings + ΔH negative + reaction feels hot",
    "examples": "combustion + neutralization + respiration",
  },
  "endothermic": {
    "definition": "heat absorbed from surroundings + ΔH positive + reaction feels cold",
    "examples": "photosynthesis + thermal decomposition + cold packs",
  },
  "enthalpy": {
    "definition": "heat content at constant pressure + ΔH = Hproducts - Hreactants",
    " Hess's Law": "total enthalpy change independent of pathway + can use Hess's law cycle",
    "heatOfReaction": "kJ/mol + sign indicates exothermic (negative) + endothermic (positive)",
  },
  "calorimetry": {
    "definition": "measurement of heat change + q = mcΔT + m = mass c = specific heat capacity ΔT = temperature change",
    "specificHeatCapacity": "water 4.18 J/g/K + common materials table",
  },
};

// ---------------------------------------------------------------------------
// 15. REACTION RATES AND REVERSIBLE REACTIONS
// ---------------------------------------------------------------------------

export const REACTION_RATES = {
  "factorsAffectingRate": {
    "surfaceArea": "solid reactant → powder increases rate",
    "concentration": "solution → higher concentration increases rate",
    "temperature": "higher temperature + more collisions + faster rate",
    "catalyst": "unchanged + lowers activation energy + increases rate",
    "pressure": "gas reactions → higher pressure + more collisions + faster rate",
  },
  "catalysts": {
    "definition": " substance + unchanged after reaction + provides alternative pathway + lowers activation energy",
    "examples": "iron (Haber) + vanadium(V) oxide (Contact) + enzymes (biological)",
    "enzyme": "amylase + protease + specificity + temperature + pH optimum",
  },
  "reversibleReactions": {
    "characteristics": "⇌ + forward + backward reactions + dynamic equilibrium + measurable properties",
    "equilibriumPosition": "favored by conditions + Le Chatelier's principle",
    "LeChatelier": {
      "changeConcentration": "add/reactant → shift + product side",
      "changePressure": "gas reactions + fewer moles → high pressure side",
      "changeTemperature": "exothermic → lower temperature + endothermic → higher temperature",
    },
    "equilibriumConstant": "Kc + concentrations at equilibrium + expression + units depend on stoichiometry",
  },
};

// ---------------------------------------------------------------------------
// 16. ELECTROCHEMISTRY
// ---------------------------------------------------------------------------

export const ELECTROCHEMISTRY = {
  "electrochemicalCells": {
    "galvanicCell": "spontaneous + produces electricity + Voltaic cell + Daniell cell",
    "electrolyticCell": "non-spontaneous + requires electricity + electrolysis",
  },
  "standardElectrodePotential": {
    "definition": "potential under standard conditions + 1 M + 1 atm + 25°C + E°",
    "series": "hydrogen electrode E° = 0 V + reference + measure other half-cells",
    "standardCellPotential": "E°cell = E°cathode - E°anode + spontaneous if positive",
  },
  "voltageCalculations": {
    "example": "Zn²⁺/Zn + Cu²⁺/Cu cell + E° = 0.34 - (-0.76) = +1.10 V + spontaneous",
  },
};

// ---------------------------------------------------------------------------
// 17. RADIOACTIVITY
// ---------------------------------------------------------------------------

export const RADIOACTIVITY = {
  "radioactiveDecay": {
    "types": {
      "alpha": "²⁴He nucleus + 2p + 2n + +4 charge + +4 mass + weak penetration + stopped by paper",
      "beta": "high-speed electron/positron -1 charge -1 mass + medium penetration + stopped by aluminium",
      "gamma": "electromagnetic radiation 0 charge 0 mass + strong penetration + stopped by lead + thick concrete",
    },
    "properties": {
      "ionizingPower": "alpha > beta > gamma",
      "penetratingPower": "gamma > beta > alpha",
      "rangeInAir": "cm + mm + m respectively",
      "deflection": "electric + magnetic field + sign + mass ratio",
    },
    "halfLife": {
      "definition": "time for half of radioactive nuclei to decay + exponential decay + constant for isotope",
      "symbol": "t½",
      "calculations": "N = N0(1/2)^(t/t½) + remaining fraction after time t",
    },
    "uses": {
      "medical": "diagnosis + radiotherapy + imaging",
      "industrial": "thickness gauge + smoke detector + sterilization",
      "archaeological": "carbon-14 dating + carbon-14 half-life 5730 years",
      "power": "plutonium-238 + radioisotope thermoelectric generators",
    },
  },
  "radiationSafety": {
    "ALARA": "as low as reasonably achievable + shielding + distance + time",
    "units": "gray (Gy) + sievert (Sv) + absorbed + effective dose",
  },
};

// ---------------------------------------------------------------------------
// 18. ELECTRONICS
// ---------------------------------------------------------------------------

export const ELECTRONICS = {
  "diodes": {
    "halfWaveRectifier": "allows + only one half-cycle + transformer + filter + smoothing",
    "fullWaveRectifier": "both half-cycles + centre-tap + bridge + + smoothing",
    "led": "light-emitting diode + semiconductor + forward bias + light + efficiency",
    "photodiode": "light + resistance + solar cells + photometry",
  },
  "transistors": {
    "bipolarJunction": "NPN + PNP + amplification + switching + circuit design",
    "fieldEffect": "MOSFET + JFET + amplification + switching + integrated circuits",
    "uses": "amplifier + switch + oscillator + digital logic + microprocessor",
  },
  "logicGates": {
    "basic": "AND + OR + NOT + NAND + NOR + XOR + XNOR",
    "truthTables": "binary inputs + binary output + logical operations",
    "integratedCircuits": "SSI + MSI + LSI + VLSI + microprocessors + memory + chips",
  },
  "digitalElectronics": {
    "binarySystem": "0 + 1 + base-2 + place value + decimal conversion",
    "logicCircuits": "combinational + sequential + flip-flops + registers + counters",
    "microprocessor": "ALU + control unit + registers + clock + instruction set + bus",
  },
};

// Export all chemistry knowledge
export default {
  INTRODUCTION,
  ACIDS_BASES_INDICATORS,
  AIR_AND_COMBUSTION,
  ATOM_AND_PERIODIC_TABLE,
  STRUCTURE_AND_BONDING,
  SALTS,
  ELECTRIC_CURRENT_SUBSTANCES,
  CARBON_AND_COMPOUNDS,
  NITROGEN_SULPHUR_CHLORINE,
  GAS_LAWS,
  THE_MOLE,
  ORGANIC_CHEMISTRY_I,
  ORGANIC_CHEMISTRY_II,
  ENERGY_CHANGES,
  REACTION_RATES,
  ELECTROCHEMISTRY,
  RADIOACTIVITY,
  ELECTRONICS,
};