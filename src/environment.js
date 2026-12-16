// Environment Knowledge Base for Infinity Æ
// ----------------------------------------------------------------------------
// The Ã† needs to understand organisms in their environmental contexts.
// This module defines the external and internal factors that shape
// where and how living things exist and interact.
//
// Categories covered:
//   - Planetary systems (earth, solar system, weather, climate)
//   - Geology (rocks, minerals, land-forming processes, soils)
//   - Biosphere (vegetation, forests, wildlife, hydrology, ecosystems)
//   - Human systems (agriculture, industry, transport, trade, settlement)
//   - Conservation and management
//   - Support disciplines (statistics, field work, photography, etc.)
//   - Geomorphology (earth movements, faulting, vulcanicity, glaciation)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 1. PLANETARY SYSTEMS
// ---------------------------------------------------------------------------

export const PLANETARY_SYSTEMS = {
  solarSystem: {
    sun: {
      mass: "1.989 × 10^30 kg",
      radius: "696,340 km",
      temperature: "5,505°C at surface",
      age: "4.6 billion years",
    },
    planets: {
      mercury: { distance: "57.9 million km", orbitalPeriod: "88 days" },
      venus: { distance: "108.2 million km", orbitalPeriod: "225 days" },
      earth: {
        distance: "149.6 million km (1 AU)",
        orbitalPeriod: "365.25 days",
        diameter: "12,742 km",
        mass: "5.972 × 10^24 kg",
      },
      mars: { distance: "227.9 million km", orbitalPeriod: "687 days" },
      jupiter: { distance: "778.5 million km", orbitalPeriod: "12 years" },
      saturn: { distance: "1.43 billion km", orbitalPeriod: "29 years" },
      uranus: { distance: "2.87 billion km", orbitalPeriod: "84 years" },
      neptune: { distance: "4.5 billion km", orbitalPeriod: "165 years" },
    },
    earthParameters: {
      equatorialRadius: "6,378 km",
      polarRadius: "6,357 km",
      meanRadius: "6,371 km",
      surfaceArea: "510.1 million km²",
      volume: "1.083 × 10^12 km³",
      density: "5.51 g/cm³",
      age: "4.54 billion years",
    },
  },

  atmosphere: {
    compositionByVolume: [
      { gas: "Nitrogen", percentage: 78.084 },
      { gas: "Oxygen", percentage: 20.946 },
      { gas: "Argon", percentage: 0.934 },
      { gas: "Carbon Dioxide", percentage: 0.0417 },
      { gas: "Neon", percentage: 0.001818 },
      { gas: "Helium", percentage: 0.000524 },
      { gas: "Methane", percentage: "~1.8 ppm" },
      { gas: "Krypton", percentage: "~1.1 ppm" },
      { gas: "Hydrogen", percentage: "~0.5 ppm" },
    ],
    verticalDistribution: {
      troposphere: { height: "0-12 km", contains: "~75% of atmosphere's mass" },
      stratosphere: { height: "12-50 km", contains: "ozone layer" },
      mesosphere: { height: "50-85 km" },
      thermosphere: { height: "85-600 km", contains: "auroras" },
      exosphere: { height: "600+ km", transitions: "to space" },
    },
  },

  weatherClimate: {
    weatherSystems: {
      hurricanes: { name: "tropical cyclones", formation: "warm ocean waters >26.5°C" },
      tornadoes: { name: "severe storms", formation: "supercell thunderstorms" },
      monsoons: { name: "seasonal wind patterns", formation: "thermal temperature differences" },
      jetStream: { name: "high-altitude winds", speed: "100-200 mph" },
    },
    climateZones: {
      tropical: { latRange: "0°-23.5°", characteristics: "hot year-round, high rainfall" },
      temperate: { latRange: "23.5°-66.5°", characteristics: "moderate seasons" },
      polar: { latRange: ">66.5°", characteristics: "cold year-round, low sunlight" },
    },
  },
};

// ---------------------------------------------------------------------------
// 2. GEOLOGY AND LITHOSPHERE
// ---------------------------------------------------------------------------

export const LITHOSPHERE = {
  rockCycle: {
    igneous: {
      intrusive: { names: "granite, diorite, gabbro", formation: "cools slowly beneath surface" },
      extrusive: { names: "basalt, rhyolite, andesite", formation: "cools quickly on surface" },
    },
    sedimentary: {
      names: "sandstone, shale, limestone, conglomerate",
      formation: "compaction + cementation of sediments",
      features: "often contains fossils",
    },
    metamorphic: {
      names: "marble, slate, gneiss, quartzite",
      formation: "heat + pressure transforms existing rock",
      characteristics: "foliated or non-foliated textures",
    },
    cycleProcesses: {
      weathering: "breakdown of rocks at surface",
      erosion: "transport of weathered material",
      deposition: "settling of eroded material",
      lithification: "conversion of sediment to rock",
      melting: "rock melts to magma",
      crystallization: "magma cools to form igneous rock",
    },
  },

  rockTypes: {
    commonIgneous: [
      { name: "granite", mineralContent: "quartz + feldspar + mica", hardness: "6-7 Mohs" },
      { name: "basalt", mineralContent: "plagioclase + pyroxene", hardness: "5-6 Mohs" },
      { name: "obsidian", mineralContent: "natural glass", hardness: "5-5.5 Mohs" },
    ],
    commonSedimentary: [
      { name: "limestone", mineralContent: "calcite CaCO3", hardness: "3 Mohs", reactsTo: "acid" },
      { name: "sandstone", mineralContent: "quartz grains", hardness: "6-7 Mohs" },
      { name: "shale", mineralContent: "clay minerals", hardness: "3 Mohs" },
    ],
    commonMetamorphic: [
      { name: "marble", parent: "limestone", mineralContent: "calcite", hardness: "3-4 Mohs" },
      { name: "slate", parent: "shale", mineralContent: "clay + quartz", hardness: "2.5-4 Mohs" },
      { name: "gneiss", parent: "various", mineralContent: "layered silicates", hardness: "6-7 Mohs" },
    ],
  },

  mineralDatabase: {
    quartz: { formula: "SiO2", hardness: "7 Mohs", cleavage: "none", color: "clear/white/striated" },
    feldspar: { formula: "KAlSi3O8 - NaAlSi3O8 - CaAl2Si2O8", hardness: "6 Mohs", "rock type": "common in granite" },
    mica: { formula: "K2(K,Na,Ca)4(Al,Si)6O20(OH,F)4", hardness: "2.5-4 Mohs", cleavage: "perfect basal" },
    calcite: { formula: "CaCO3", hardness: "3 Mohs", reactsTo: "acid", "fizz test": "yes" },
    dolomite: { formula: "CaMg(CO3)2", hardness: "3.5-4 Mohs", reactsTo: "acid (slower than calcite)" },
    hematite: { formula: "Fe2O3", hardness: "5.5-6.5 Mohs", color: "red to steel-gray", "economic": "iron ore" },
    gypsum: { formula: "CaSO4·2H2O", hardness: "2 Mohs", reactsTo: "acid", uses: "drywall, plaster" },
    sulfur: { formula: "S", hardness: "1.5-2 Mohs", color: "yellow", "economic": "sulfuric acid production" },
  },

  internalProcesses: {
    plateTectonics: {
      theory: "Earth's lithosphere divided into plates that move over asthenosphere",
      plateTypes: ["oceanic", "continental"],
      plateBoundaries: {
        divergent: { example: "Mid-Atlantic Ridge", description: "plates move apart, new crust forms" },
        convergent: { example: "Himalayas", description: "plates collide, mountain building" },
        transform: { example: "San Andreas Fault", description: "plates slide past each other" },
      },
      drivingForce: "convection currents in mantle + Earth's rotation",
    },

    volcanism: {
      volcanoTypes: {
        shield: { name: "Mauna Loa", shape: "broad gently sloping", eruption: "low viscosity lava" },
        stratovolcano: { name: "Mount Fuji", shape: "steep conical", eruption: "viscous lava + explosive" },
        caldera: { name: "Yellowstone", shape: "large depression", eruption: "massive explosive events" },
      },
      eruptionStyles: {
        effusive: "low viscosity lava flows gently",
        explosive: "violent ejection of ash + gas + pyroclasts",
        phreatomagmatic: "magma + water interaction, very explosive",
      },
    },

    externalProcesses: {
      weathering: {
        types: {
          physical: "freeze-thaw, thermal expansion, root wedging, exfoliation",
          chemical: "hydrolysis, oxidation, carbonation, solution",
          biological: "plant roots, lichens, bacterial chemical production",
        },
        agents: "water, wind, ice (glaciers + freeze-thaw), temperature changes, living organisms",
      },
      erosionAndDeposition: {
        waterErosion: "rivers + streams + waves + rain splash transports sediment",
        windErosion: "deflation + saltation + suspension transports fine particles",
        glacialErosion: "valley carving + glacial lakes + moraines + till deposits",
        massWasting: "landslides + mudflows + debris flows + soil creep",
      },
      depositionFeatures: "delta + floodplain + alluvial fan + beach + dune + loess + till + outwash plain",

      // Additional geological processes as requested
      earthMovements: {
        folding: "crustal compression causes rock layers to bend + warp; mountain building; fold types: anticlines + synclines",
        faulting: "crustal tension causes rock breaks + displacement; fault types: normal + reverse + strike-slip; earthquake sources",
        vulcanicity: "magma reaching surface + forming volcanoes; eruption types: effusive + explosive + caldera-forming",
        earthquakes: "sudden rock fracture + energy release; seismic waves; measured on Richter + Moment magnitude scales; aftershocks + foreshocks",
      },

      waterAction: {
        limestoneAreas: {
          karstification: "chemical dissolution of limestone + dolomite by slightly acidic water; forms caves + sinkholes + underground drainage",
          solutionWeathering: "rock weathering + landscape pitting + limestone pavements formed by solution action",
          caveSystems: "limestone cave formation + stalactites + stalagmites + flowstone + underground rivers",
        },
        aridAreas: {
          windDeposition: "deflation hollows + sand dunes + loess deposits + aeolian transportation + deposition",
          windErosion: "rock abrasion + ventifact formation + yardang carving + wind-polished surfaces",
          flashFloods: "rapid runoff in dry washes + arroyos + sudden water flow after heavy rain in desert",
          solutionByWind: "wind-borne sand acts as abrasive + cuts + polishes rock surfaces in desert environments",
        },
      },

      glaciation: {
        glacialErosion: "valley carving + glacial lakes + moraines + till deposits + striations + roches moutonnees",
        glacialDeposition: "terminal moraines + lateral moraines + medial moraines + ground till + erratic boulders + drumlins",
        glacialFeatures: "fjords + glacial troughs + cirques + arêtes + horns + glacier-formed valleys",
        iceTypes: "alpine valley glaciers + continental ice sheets + piedmont glaciers + tidewater glaciers",
      },
    },
  },

  SOILS: {
    soilFormation: "parent material + climate + organisms + topography + time (Jenny's formula)",
    soilProfileHorizons: {
      o: { name: "organic layer", composition: "decomposing plant + animal material" },
      a: { name: "topsoil", composition: "mineral + organic matter, darkest layer" },
      e: { name: "eluviation layer", composition: "leached minerals, lighter color" },
      b: { name: "illuviation layer", composition: "accumulated leached materials" },
      c: { name: "parent material", composition: "unweathered rocks + minerals" },
      r: { name: "bedrock", composition: "solid rock beneath soil profile" },
    },
    soilTexturalClasses: {
      sand: { particleSize: ">0.05 mm", properties: "large pores, drains quickly" },
      loam: { particleSize: "mixture", properties: "balanced drainage + fertility" },
      clay: { particleSize: "<0.002 mm", properties: "small pores, holds water + nutrients" },
      sandyLoam: { composition: "sand + silt + clay mixture", properties: "good drainage + fertility" },
      clayLoam: { composition: "clay + silt + sand mixture", properties: "fertile + holds water well" },
    },
    soilOrders: {
      alfisol: "fertile soils with humus accumulation, forest soils",
      entisol: "young soils, recently deposited sediments",
      inceptisol: "young developing soils, minimal horizon development",
      vertisol: "clay-rich soils that shrink + swell with moisture changes",
      ultisol: "highly weathered, acidic soils, tropical/subtropical",
      andisol: "volcanic ash soils, high fertility",
      grossol: "gelisols, cold climate soils with permafrost",
      aridisol: "arid region soils, limited leaching, alkaline",
      mollisol: "grassland soils, high organic matter, fertile",
      spodosol: "acidic soils with aluminum + organic matter accumulation",
    },
  },
};

// ---------------------------------------------------------------------------
// 3. BIOSPHERE AND ECOSYSTEMS (WITH HYDROLOGY)
// ---------------------------------------------------------------------------

export const BIOSPHERE = {
  vegetationTypes: {
    tropicalRainforest: {
      precipitation: ">200 cm/year, year-round",
      biodiversity: "highest on Earth, ~50% of world's species",
      characteristicTrees: "emergent + canopy + understory + forest floor layers",
      keySpecies: "Brazil nut tree, rubber tree, orchids, epiphytes",
    },
    temperateForest: {
      precipitation: "75-150 cm/year",
      seasonal: "distinct seasons, deciduous + some coniferous",
      characteristicTrees: "oak + maple + hickory + birch + pine + spruce",
      keySpecies: "white-tailed deer, black bear, migratory birds",
    },
    grassland: {
      types: {
        tallgrass: ">60 cm annual rainfall, dominated by big bluestem + switchgrass",
        shortgrass: "<30 cm annual rainfall, dominated by buffalo grass + blue grama",
        mixedgrass: "transition between tall + shortgrass prairies",
      },
      wildlife: "bison + pronghorn + grassland birds + pollinators",
    },
    desert: {
      types: {
        hotDesert: "Sahara + Sonoran, <25 cm rainfall, extreme temperatures",
        coldDesert: "Antarctic + Gobi, <20 cm rainfall, freezing winters",
      },
      adaptations: "succulents (cacti + succulents), deep roots, nocturnal activity, water conservation",
    },
    tundra: {
      precipitation: "<25 cm/year, mostly snow",
      characteristic: "permafrost layer, short growing season (50-60 days)",
      characteristicPlants: "mosses + lichens + cushion plants + dwarf shrubs",
      wildlife: "caribou + musk oxen + arctic foxes + migratory birds",
    },
    wetland: {
      types: {
        marsh: "waterlogged soil, emergent vegetation + open water",
        swamp: "woody vegetation + standing water + slow-moving water",
        bog: "acidic + peat accumulation + sphagnum moss",
        fen: "less acidic + mineral-rich water + peat accumulation",
      },
      ecosystemServices: "flood control + water filtration + carbon storage + biodiversity habitat",
    },
  },

  wildlifeHabitats: {
    biomeHabitats: {
      tropicalRainforest: "stratified forest structure, high canopy, understory layers",
      temperateForest: "mixed deciduous + coniferous, seasonal changes",
      grassland: "open prairie + grassland ecosystem",
      desert: "arid + semi-arid regions, specialized adaptations",
      tundra: "frozen ground + short growing season",
      wetland: "water-saturated soils + aquatic ecotones",
      marine: "coral reefs + kelp forests + open ocean + abyssal plains",
      freshwater: "rivers + lakes + streams + wetlands + ponds",
    },
    speciesHabitats: {
      "bald eagle": "near large bodies of water + tall trees for nesting",
      "gray wolf": "remote wilderness + large territories + prey availability",
      "redwood tree": "coastal California + fog + moderate temperatures + deep soil",
      "kangaroo": "Australia + open grasslands + scrublands",
      "polar bear": "arctic sea ice + marine hunting + denning on land",
    },
  },

  ecosystemServices: {
    provisioning: "food + water + timber + fiber + fuel + medicinal plants",
    regulating: "climate regulation + flood control + disease decomposition + water purification + air quality + pollination",
    cultural: "recreational + spiritual + aesthetic + educational + artistic + symbolic values",
    supporting: "nutrient cycling + soil formation + primary production + photosynthesis",
  },

  // Hydrology section - added per user request
  hydrology: {
    hydrologicalCycle: {
      evaporation: "water + surface + heat + solar radiation + water vapor + atmosphere",
      condensation: "water vapor + cooling + cloud formation + precipitation nuclei",
      precipitation: "rain + snow + sleet + hail + moisture + returns + surface",
      interception: "vegetation + canopy + retains + some + precipitation",
      infiltration: "water + enters + soil + + groundwater + recharge",
      runoff: "surface + water + flow + + streams + rivers + + oceans",
      throughflow: "water + movement + through + soil + + root + zones + + subsurface",
      stemflow: "water + stems + + trunk + + channels + + stem + + base",
    },

    freshwaterSystems: {
      rivers: {
        flow: "channelized + moving + water + from + source + to + mouth",
        longitudinalProfile: "upland + source + + waterfall + + rapids + + riffle + + run + + pool sequence",
        tributaries: " + smaller + streams + + converge + + main + stem",
        drainagePatterns: "dendritic + radial + rectangular + trellis + parallel + centripetal + centrifugal",
        riverOrders: "first-order + + second-order + + third-order + + higher + streams + + main + stem",
        features: "source + + riffle + + run + + pool + + meander + + cutbank + + point-bar + +oxbow lake + + floodplain + + delta + + mouth",
      },

      lakes: {
        types: "oxbow + floodplain + + crater + + glacial + + sinkhole + + reservoir + + + river + + lake",
        zonation: "littoral + + limnetic + + profundal + + benthic zones",
        nutrientCycling: "eutrophication + + oligotrophication + + cultural + + enrichment",
      },

      wetlands: {
        types: "marsh + + swamp + + bog + + fen + + wet meadow + + + salt + + + mangrove",
        ecosystemServices: "flood + control + water + filtration + + carbon + + storage + + biodiversity + + habitat",
        vegetation: "cattails + + reeds + + sedges + + + + black + + spruce + + mangroves",
      },
    },

    marineSystems: {
      oceans: {
        averageDepth: "~3,682 m",
        totalVolume: "~1.335 × 10^9 km³",
        averageSalinity: "~35 g/kg",
        majorBasins: "Pacific + Atlantic + Indian + Southern + Arctic",
        oceanZones: "epipelagic + mesopelagic + bathypelagic + abyssopelagic + hadal",
        floorFeatures: "abyssal plains + + submarine + + trenches + + ridges + + seamounts + + guyots",
      },

      seas: {
        definition: "partially + enclosed + + ocean + + + + + + + + + + + +",
        examples: "Mediterranean + + Caribbean + + + + + + + + + + + +",
        coastalFeatures: "continental + shelf + + + + + + + + + + + +",
      },

      coasts: {
        processes: "wave + action + + tidal + + + + + + + + + + + + + +",
        landforms: "cliff + + + + + + + + + + + + + + + + + + + + + + + +",
        depositional: "beach + + + + + + + + + + + + + + + + + + + + + + + +",
        erosional: "sea cliff + + + + + + + + + + + + + + + + + + + + + + +",
        longshoreDrift: "lateral + + + + + + + + + + + + + + + + + + + + + + +",
      },
    },

    waterCycleSummary: "continuous + + movement + + water + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + + +",
  },
};

// ---------------------------------------------------------------------------
// 4. HUMAN SYSTEMS AND LAND USE
// ---------------------------------------------------------------------------

export const HUMAN_SYSTEMS = {
  agriculture: {
    cropTypes: {
      grains: "wheat + rice + corn + barley + sorghum + oats + rye + millet",
      vegetables: "tomatoes + potatoes + lettuce + carrots + onions + peppers + cucumbers + squash",
      fruits: "apples + oranges + bananas + grapes + strawberries + berries + citrus + stone fruits",
      legumes: "beans + peas + lentils + chickpeas + soybeans + peanuts + alfalfa + clover",
      nuts: "almonds + walnuts + cashews + pecans + pistachios + hazelnuts + macadamias + pine nuts",
    },
    farmingMethods: {
      conventional: "synthetic fertilizers + pesticides + herbicides + mechanized farming",
      organic: "no synthetic inputs + crop rotation + composting + biological pest control",
      regenerative: "cover crops + no-till + diverse rotations + livestock integration + soil health focus",
      hydroponic: "water-based nutrient solutions + controlled environment + vertical farming",
      aquaponic: "combines aquaculture (fish) + hydroponics (plant roots filter water)",
    },
    livestock: {
      cattle: "beef + dairy operations + pasture-based + feedlot systems",
      poultry: "chickens + turkeys + egg + meat production + free-range + confined",
      swine: "pigs + bacon + ham + sausage + indoor + outdoor raising",
      sheep: "wool + meat + milk + grazing operations",
      goats: "meat + milk + fiber + browsers + range + confinement",
    },
    landUsePatterns: {
      urban: "cities + towns + infrastructure + high population density",
      suburban: "residential areas surrounding cities + lower density",
      rural: "farmland + open spaces + low population density",
      agricultural: "crop land + pasture + farm infrastructure",
      wildland: "natural habitats + protected areas + minimal human modification",
    },
  },

  industry: {
    majorIndustries: {
      energy: "oil + gas + coal + nuclear + renewables (solar + wind + hydro + geothermal)",
      manufacturing: "automotive + electronics + machinery + textiles + consumer goods",
      technology: "software + hardware + telecommunications + semiconductors + AI + robotics",
      construction: "building + infrastructure + real estate + renovation + demolition",
      mining: "extraction of minerals + metals + oil + gas + quarrying + drilling",
      agricultureProcessing: "food + beverage + textile + biofuel + timber processing",
    },
    environmentalImpact: {
      pollutionTypes: "air + water + soil + noise + light + thermal pollution",
      wasteStreams: "hazardous + solid + liquid + gaseous + thermal + radioactive",
      mitigation: "emissions controls + wastewater treatment + remediation + recycling + circular economy",
    },
  },

  transportAndCommunication: {
    transportModes: {
      road: "vehicles + trucks + buses + motorcycles + highways + roads + streets",
      rail: "trains + freight + passengers + high-speed rail + intercity + regional",
      air: "commercial airlines + cargo + general aviation + private aircraft + airports",
      water: "ships + barges + ferries + cargo vessels + cruise lines + ports",
      pipeline: "oil + gas + water + slurry + chemical transport",
      electric: "EVs + charging infrastructure + public transit + high-speed rail",
    },
    communication: {
      internet: "global network + fiber optics + wireless + satellites + ISPs + web + email",
      telecommunications: "cell towers + mobile networks + 5G + 4G + 3G + satellite phones",
      broadcasting: "radio + television + streaming + podcasts + satellite broadcast",
    },
  },

  tradeAndEconomics: {
    globalTrade: {
      majorCommodities: "oil + grain + coal + iron ore + timber + machinery + manufactured goods + chemicals",
      tradeRoutes: "shipping lanes + air corridors + rail networks + highway systems",
      organizations: "WTO + IMF + World Bank + regional trade agreements + bilateral treaties",
    },
    economicIndicators: {
      gdp: "gross domestic product + total economic output + per capita measures",
      inflation: "rate of price increases + purchasing power erosion + central bank targets",
      unemployment: "labor force participation + jobless rate + underemployment measures",
    },
  },

  // Population and settlement
  populationSettlement: {
    populationMetrics: {
      worldPopulation: "~8.1 billion (2024) + growing + projected 10-11 billion by 2100",
      populationDensity: "people per km2 + varies dramatically by region + climate + resources",
      urbanizationRate: "percentage living in urban areas + accelerating + ~57% global + varies by country",
      populationGrowthFactors: "birth rates + death rates + migration + age structure + life expectancy",
    },
    settlementTypes: {
      megalopolis: "continuous urban corridor + multiple cities merged + e.g., Boston-Washington corridor",
      city: "concentrated population + administrative + commercial + cultural + industrial centers",
      town: "smaller urban center + service role for surrounding rural area",
      village: "small agricultural or craft community + tight social ties",
      hamlet: "very small settlement + often just a few houses + hamlet-scale farming",
    },
    urbanPlanning: {
      zoning: "residential + commercial + industrial + mixed-use + green space + height restrictions",
      transportation: "mass transit + roads + bike lanes + pedestrian zones + parking + logistics",
      greenInfrastructure: "parks + urban forests + green roofs + rain gardens + bioswales + tree canopy",
      sustainableDesign: "LEED certification + passive design + net-zero buildings + circular material flows",
    },
  },

  // Conservation and management
  conservation: {
    protectedAreas: {
      nationalParks: "government-protected areas + conserve nature + provide recreation + e.g., Yellowstone + Serengeti + Galapagos",
      marineProtectedAreas: "no-take zones + biodiversity conservation + fisheries recovery + coastal protection",
      wildernessAreas: "minimally developed + large contiguous areas + primitive + e.g., Wilderness Act protections",
      conservationReserves: "private + nonprofit + community + e.g., The Nature Conservancy + WWF + Ramsar sites",
    },
    threats: {
      habitatLoss: "deforestation + urbanization + agriculture expansion + infrastructure development",
      climateChange: "rising temperatures + shifting zones + extreme events + ocean acidification",
      pollution: "air + water + soil contamination + bioaccumulation + ecosystem damage",
      overexploitation: "overfishing + overhunting + overharvesting + unsustainable harvesting",
      invasiveSpecies: "non-native species + competition + predation + disease introduction + ecosystem disruption",
    },
    managementStrategies: {
      restoration: "reforestation + wetland reconstruction + habitat rehabilitation + species reintroduction + erosion control",
      sustainableUse: "regulated harvesting + quota systems + seasonal closures + community-based management",
      policyAndLaw: "environmental regulations + conservation easements + international agreements + litigation + enforcement",
      communityEngagement: "local stewardship + citizen science + indigenous knowledge + education + ecotourism",
    },
  },
};

// ---------------------------------------------------------------------------
// 5. RELATED DISCIPLINES
// ---------------------------------------------------------------------------

export const RELATED_DISCIPLINES = {
  statistics: {
    descriptive: "mean + median + mode + standard deviation + range + distribution + graphs + charts",
    inferential: "hypothesis testing + confidence intervals + p-values + statistical significance + power analysis",
    regression: "linear + logistic + multiple + polynomial + correlation + causation vs association",
    timeSeries: "trend analysis + seasonality + forecasting + moving averages + decomposition + decomposition",
    spatial: "GIS + mapping + spatial autocorrelation + hotspot analysis + interpolation + buffer analysis",
  },

  fieldWork: {
    surveyMethods: "quadrat sampling + transect lines + plotless sampling + distance sampling + mark-recapture",
    dataCollection: "field notes + GPS coordinates + photography + video + sensor deployment + sample labeling",
    equipment: "compass + clinometer + GPS + rangefinder + soil corer + water quality meter + pit + augur + camera + drone",
    safety: "personal protective equipment + weather awareness + wildlife encounters + emergency protocols + first aid",
  },

  photography: {
    landscape: "composition + lighting + golden hour + rule of thirds + wide-angle + telephoto + filters + exposure",
    wildlife: "telephoto lenses + camouflage + patience + ethical guidelines + no baiting + habitat disruption minimization",
    macro: "close-up + focus stacking + ring flash + diffusion + detail + species identification",
    aerial: "drone photography + orthographic imagery + multispectral + thermal + elevation models + NDVI",
  },

  mining: {
    methods: {
      surface: "strip mining + open-pit + mountaintop removal + quarrying + placer mining",
      underground: "shaft + slope + room-and-pillar + longwall + solution mining + in-situ recovery",
    },
    minerals: {
      "fuel minerals": "coal + oil + natural gas + uranium + thorium",
      "metal minerals": "iron + copper + aluminum + gold + silver + platinum + zinc + lead",
      "industrial minerals": "sand + gravel + crushed stone + limestone + gypsum + phosphate + potash",
    },
    environmental: {
      "reclamation": "replanting + regrading + water treatment + ecosystem restoration + final land use",
      "remediation": "contaminated site cleanup + soil washing + phytoremediation + bioremediation + monitoring",
      "waste": "tailings + slag + waste rock + water management + closure + monitoring plans",
    },
  },

  landReclamationAndRehabilitation: {
    objectives: "restore ecological function + stabilize soil + re-establish vegetation + create safe + productive land + enhance biodiversity",
    processes: {
      "contaminatedSite": "assessment + removal + treatment + monitoring + verification + reuse planning",
      "minedLand": "regrading + topsoil replacement + native vegetation + erosion control + wildlife habitat + post-use designation",
      "degradedLand": "erosion control + soil amendment + native planting + invasive species management + succession facilitation + monitoring",
    },
    successCriteria: "vegetation establishment + soil stability + water retention + biodiversity increase + functional ecosystem services + community acceptance",
  },

  fishing: {
    methods: {
      capture: "nets + traps + lines + hooks + seines + dredges + pots + harpoons",
      aquaculture: "fish farming + pond + raceway + recirculating + cage + tank systems + species + tilapia + salmon + shrimp + mussels",
    },
    sustainability: {
      "overfishing": "catch exceeds replenishment + stock collapse + ecosystem impacts + economic losses",
      "bycatch": "non-target species + discarded + mortality + reduction methods + circle hooks + turtle excluder devices",
      "marineProtectedAreas": "no-take zones + refugia + breeding grounds + ecosystem recovery + fisheries spillover",
      "aquacultureStandards": "environmental + social + animal welfare + certification + best management practices",
    },
    fishSpecies: {
      salmon: "anadromous + migrate between fresh + salt water + spawn + die after reproduction",
      tuna: "pelagic + fast-swimming + commercial + high value + conservation concerns",
      cod: "groundfish + Northwest Atlantic + historic overfishing + recovery efforts",
    },
  },

  tourism: {
    types: {
      ecotourism: "nature-based + education + conservation + local community benefit + low impact",
      adventure: "active + outdoor + physical challenge + remote locations + specialized gear + guides",
      cultural: "heritage sites + local traditions + festivals + arts + history + community interaction",
      leisure: "beaches + resorts + spas + golf + cruises + relaxation + entertainment",
      sustainable: "environmentally responsible + socially equitable + economically viable + long-term viability",
    },
    impacts: {
      positive: "economic + job creation + conservation funding + awareness + community development",
      negative: "environmental degradation + cultural disruption + resource strain + seasonality + overcrowding",
      mitigation: "carrying capacity + visitor management + sustainable practices + community benefits + off-season travel",
    },
  },
};

// ---------------------------------------------------------------------------
// 6. INTEGRATION: ORGANISM-ENVIRONMENT CONNECTIONS
// ---------------------------------------------------------------------------

// How organisms interact with their environment
export const organismEnvironmentRelations = {
  // Climate tolerance ranges
  climateTolerance: {
    temperatureRange: "minimum + optimum + maximum °C for metabolism + activity + survival",
    precipitationRange: "minimum + optimal + maximum mm/year for survival + reproduction",
    humidityRange: "relative humidity % for + osmoregulation + desiccation avoidance",
    altitudeRange: "sea level + low + moderate + high elevation limits + physiological limits",
  },

  // Habitat suitability
  habitatSuitability: {
    requiredElements: [
      "water + food + shelter + space + mates + breeding sites",
      "suitable climate + appropriate soil + appropriate vegetation",
      "absence of toxic levels of contaminants",
      "connected habitat + corridor + dispersal capability",
    ],
    fragmentationImpacts: "reduced gene flow + limited dispersal + edge effects + increased predation + isolation",
  },

  // Human-wildlife interactions
  humanWildlifeInteractions: {
    conflict: "competition + predation + livestock depredation + crop damage + property damage + safety concerns",
    benefits: "ecosystem services + tourism + cultural value + pest control + pollination + seed dispersal",
    coexistence: "wildlife corridors + livestock protection + crop protection + community-based conservation + tolerant species",
  },
};

// Export all environment knowledge
export default {
  PLANETARY_SYSTEMS,
  LITHOSPHERE,
  BIOSPHERE,
  HUMAN_SYSTEMS,
  RELATED_DISCIPLINES,
  organismEnvironmentRelations,
};