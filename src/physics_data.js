// Physics Data for Infinity Æ
// ----------------------------------------------------------------------------
// Structured from globally leading institution reference material:
//   - MIT OpenCourseWare 8.01 / 8.02 Physics I & II (Mechanics, E&M)
//   - University of Oxford physics lecture notes
//   - University of Cambridge physics course outlines
//   - Harvard University (Massachusetts) physics & astronomy references
// Organized by topic: mechanics, matter, heat, light, electricity, modern physics.

// ---------------------------------------------------------------------------
// 1. MEASUREMENT AND PROPERTIES OF MATTER
// ---------------------------------------------------------------------------

// Fundamental quantities
export const FUNDAMENTAL_QUANTITIES = {
  length: { symbol: "l or x or d", siUnit: "metre (m)", definition: "length of path between two points" },
  mass: { symbol: "m", siUnit: "kilogram (kg)", definition: "quantity of matter in a body" },
  time: { symbol: "t", siUnit: "second (s)", definition: "interval between two events" },
  temperature: { symbol: "T", siUnit: "kelvin (K)", definition: "measure of hotness or coldness" },
  electricCurrent: { symbol: "I", siUnit: "ampere (A)", definition: "rate of flow of electric charge" },
  amountOfSubstance: { symbol: "n", siUnit: "mole (mol)" },
  luminousIntensity: { symbol: "Iv", siUnit: "candela (cd)" },
};

// Length measurement instruments
export const LENGTH_INSTRUMENTS = {
  metreRule: { leastCount: "0.1 mm", usage: "straight line measurements up to 1 m" },
  tapeRule: { leastCount: "0.1 cm", usage: "flexible measurements, longer distances" },
  micrometerScrewGauge: { leastCount: "0.01 mm", usage: "thickness of wires, sheets" },
  vernierCalipers: { leastCount: "0.01 cm", usage: "internal/external diameters, depths" },
};

// Accuracy concepts
export const ACCURACY_CONCEPTS = {
  accuracy: "closeness of measurement to true value",
  precision: "closeness of repeated measurements to each other",
  errors: "absolute error, relative error, percentage error",
};

// Mass measurement instruments
export const MASS_INSTRUMENTS = {
  beamBalance: { usage: "comparing masses" },
  springBalance: { usage: "weight measurements", principle: "Hooke's Law" },
  digitalBalance: { usage: "precise mass measurements" },
};

// Time measurement
export const TIME_MEASUREMENT = {
  simpleHarmonicPendulum: { period: "T = 2*pi*sqrt(l/g)" },
  stopwatch: { usage: "interval timing" },
  wallClock: { usage: "continuous time" },
};

// Density
export const DENSITY = {
  definition: "mass per unit volume (rho = m/V)",
  siUnit: "kg/m\u00b3",
  relativeDensity: "ratio of density of substance to density of water",
  experiment: "determination of density of solids + liquids + regular + irregular shapes",
};

// Elasticity
export const ELASTICITY = {
  hookesLaw: { "F = kx": "force extension relationship", limitOfProportionality: "elastic limit" },
  springConstant: "force per unit extension (N/m)",
  elasticPotentialEnergy: { "E_p = 1/2*k*x\u00b2": "energy stored in stretched spring" },
  youngModulus: { definition: "stress/strain", units: "N/m\u00b2 or Pa" },
  stress: { "definition": "force/cross-sectional area", "siUnit": "N/m\u00b2" },
  strain: { "definition": "extension/original length", "unit": "dimensionless" },
};

// Pressure
export const PRESSURE = {
  definition: "force per unit area (P = F/A)",
  siUnit: "pascal (Pa) = N/m\u00b3",
  pressureInFluids: { "definition": "force/area exerted by fluid", "equation": "P = rho*g*h" },
  atmosphericPressure: { "value": "~1.013 * 10\u00b5 Pa", "equivalent": "760 mmHg = 76 cmHg = 10.3 m water" },
  pressureMeasurement: { instruments: "mercury barometer, aneroid barometer, manometer" },
};

// Particulate Nature of Matter
export const PARTICULATE_NATURE = {
  matter: { "definition": "anything that has mass + occupies space", "states": "solid, liquid, gas, plasma" },
  arrangement: { solid: "tightly packed, fixed shape + volume", liquid: "loosely packed, fixed volume + shape of container", gas: "widely packed, fills container" },
  molecularMotion: { solid: "vibrational only", liquid: "vibrational + translational", gas: "rapid random motion" },
  observations: {
    brownianMotion: "random motion of particles in suspension + evidence for molecular motion",
    pressureExplanation: "gas pressure from molecular collisions with container walls",
    diffusion: "net movement from high to low concentration + evidence for particle motion",
  },
};

// Thermal Expansion
export const THERMAL_EXPANSION = {
  linearExpansion: { "DeltaL = alpha*L0*DeltaTheta": "length change", "alpha": "linear expansivity / coefficient", "units": "K\u00b9 or C\u00b9" },
  areaExpansion: { "DeltaA = gamma*A0*DeltaTheta": "area change", "gamma": "area expansivity", "relation": "gamma approx 2*alpha" },
  volumeExpansion: { "DeltaV = beta*V0*DeltaTheta": "volume change", "beta": "volume expansivity", "relation": "beta approx 3*alpha" },
  realWorldExamples: {
    bridges: "expansion joints prevent buckling",
    powerLines: "sag in summer + tighten in winter",
    thermometers: "liquid-in-glass principle",
  },
};

// Heat Transfer
export const HEAT_TRANSFER = {
  conduction: { "mechanism": "molecular collision in solids", "bestConductors": "metals", "insulators": "wood, air, fur" },
  convection: { "mechanism": "fluid motion + heat transfer", "naturalConvection": "hot fluid rises + cold sinks", "forcedConvection": "fan + pump assisted" },
  radiation: { "mechanism": "electromagnetic waves", "allBodiesEmit": "true", "absorptivityEmissivity": "principle" },
  quantitative: { "newtonLawOfCooling": "rate proportional temperature difference + surface area + time" },
};

// Rectilinear Propagation of Light
export const RECTILINEAR_PROPAGATION = {
  definition: "light travels in straight lines",
  evidence: "shadows + pinhole camera + eclipses",
  applications: "periscope + prism + optical fibres",
};

// Reflection at Plane Surfaces
export const REFLECTION_PLANE = {
  lawOfReflection: { "angleOfIncidence = angleOfReflection": "i = r", "normal": "line perpendicular to surface at point of incidence" },
  imageFormationByPlaneMirror: { "characteristics": "virtual + upright + same size + laterally inverted + distance behind mirror equals distance in front" },
};

// ---------------------------------------------------------------------------
// 2. MECHANICS
// ---------------------------------------------------------------------------

// Rectilinear Motion
export const RECTILINEAR_MOTION = {
  definitions: {
    displacement: "change in position in a specified direction",
    velocity: "displacement per unit time (v = Delta s / Delta t)",
    acceleration: "change in velocity per unit time (a = Delta v / Delta t)",
  },
  equationsOfMotion: {
    uniformlyAcceleratedMotion: {
      "v = u + a * t": "final velocity",
      "s = u * t + 1/2 * a * t\u00b2": "displacement",
      "v\u00b2 = u\u00b2 + 2 * a * s": "velocity-displacement relation",
      "s = 1/2*(u + v)*t": "average velocity relation",
    },
  },
  freeFall: { "acceleration due to gravity": "g approx 9.8 m/s\u00b2 or 10 m/s\u00b2", "equations": "v = u + g*t, s = u*t + 1/2*g*t\u00b2, v\u00b2 = u\u00b2 + 2*g*s" },
  terminalVelocity: { "definition": "constant velocity when drag force = weight", "forces": "weight downwards + drag force upwards" },
};

// Forces
export const FORCE_MOTION = {
  newtonLaws: {
    firstLaw: "inertia + object stays at rest or uniform motion unless acted upon by net force",
    secondLaw: { "F = m * a": "net force = mass × acceleration", "direction": "acceleration in direction of net force" },
    thirdLaw: { "actionReaction": "forces equal opposite on different bodies" },
  },
  friction: {
    staticFriction: "prevents motion + up to maximum value",
    kineticFriction: "opposes motion + mu_k * N",
    factors: "nature of surfaces + normal force + lubrication",
  },
  equilibriumAndCentreOfGravity: {
    equilibrium: { "definition": "no net force + no net torque + body at rest or uniform motion", "conditions": "ΣF = 0 + Στ = 0" },
    centreOfGravity: { "definition": "point where whole weight appears to act", "regularBodies": "geometric centre + irregularBodies: experimental method" },
    stability: { "stableEquilibrium": "return to original position after displacement", "unstableEquilibrium": "move further from original position", "neutralEquilibrium": "remain in new position" },
  },

  // Turning Effect of a Force
  turningEffect: {
    momentOfForce: { "definition": "force × perpendicular distance from pivot", "equation": "moment = F × d", "siUnit": "newton-metre (Nm)" },
    couple: { "definition": "two equal + opposite forces + parallel lines of action", "momentOfCouple": "force × perpendicular distance between forces" },
    centreOfGravityExperiments: { "suspendedBody": "plumb line method", "balancedBody": "pivot + adjust until horizontal" },
  },

  // Waves I
  wavesI: {
    waveProperties: {
      amplitude: "maximum displacement from rest position",
      wavelength: "distance between successive points in phase (λ)",
      frequency: "number of waves per unit time (f or ν), unit: Hz",
      period: "time for one complete wave (T = 1/f)",
      waveSpeed: { "equation": "v = f * λ", "relationship": "speed = frequency × wavelength" },
    },
    transverseWaves: { "particleMotion": "perpendicular to direction of wave travel", "examples": "light waves + water waves + waves on string" },
    longitudinalWaves: { "particleMotion": "parallel to direction of wave travel", "examples": "sound waves + compressional waves in springs" },
  },

  // Sound
  sound: {
    productionAndPropagation: {
      soundWaves: "mechanical waves requiring material medium",
      "humanEar": "outer ear + middle ear + inner ear + cochlear hair cells + auditory nerve",
    },
    waveProperties: {
      audibleRange: "20 Hz – 20000 Hz for young humans",
      ultrasound: "> 20000 Hz + applications (echocardiography, ultrasonography, industrial testing)",
      infrasound: "< 20 Hz + sources (earthquakes + whales + avalanches)",
    },
    speedOfSound: {
      "inAir": "~330 m/s or ~340 m/s at 0°C + increases with temperature",
      "formula": "v = 330 + 0.6 * θ (θ in °C)",
      "inSolids+Liquids": "generally faster than in gases",
    },
    reflectionOfSound: {
      echo: "sound reflected + heard after persistence of hearing (~0.1 s)",
      "uses": "sonar + ultrasound medical imaging + dolphin navigation",
    },
    noiseAndNoisePollution: { "sources": "industrial + transportation + construction", "control": "soundproofing + barriers + ear protection" },
  },

  // Fluid Flow
  fluidFlow: {
    thrustAndPressure: { "definition": "force on perpendicular to surface", "application": "aeroplane wings + ship hulls" },
    upthrustAndArchimedesPrinciple: {
      "upthrust": "buoyant force exerted by fluid on immersed body",
      "archimedesPrinciple": "loss of weight = weight of fluid displaced",
      "flotation": "body floats when density ≤ density of fluid + condition for floating",
    },
    "principleOfFlotation": {
      "condition": "weight of floating body = upthrust + displaced fluid weight",
      "immersedVolume": "volume of fluid displaced equals volume of submerged part",
    },
    velocityOfFlow: { "equationOfContinuity": "A1*v1 = A2*v2 (constant volume flow rate)" },
    bernoullisPrinciple: {
      "statement": "as speed of moving fluid increases pressure decreases",
      "applications": "aeroplane lift + carburettor + atomiser + spinning of cricket ball + baseball curve",
    },
    turbulence: "irregular + chaotic fluid flow + reynoldsNumber (qualitative)",
  },
};

// Energy And Work
export const ENERGY_WORK = {
  work: { "definition": "force × distance in direction of force (W = F × d × cosθ)", "siUnit": "joule (J)" },
  energy: {
    kineticEnergy: { "equation": "E_k = 1/2*m*v\u00b2", "dependence": "proportional to mass + square of velocity" },
    potentialEnergy: { "gravitational": "E_p = m*g*h", "elastic": "E_p = 1/2*k*x\u00b2" },
    conservationOfEnergy: "energy cannot be created + destroyed + transformed + transferred",
  },
  power: { "definition": "work per unit time (P = W/t)", "siUnit": "watt (W) = J/s", "horsepower": "1 hp ≈ 746 W" },
  machines: {
    simpleMachines: {
      lever: { "classes": "1st: fulcrum between load + effort, 2nd: load between fulcrum + effort, 3rd: effort between fulcrum + load" },
      pulley: { "fixed": "change direction + mechanical advantage 1", "moveable": "mechanical advantage 2 + direction change" },
      inclinedPlane: { "mechanicalAdvantage": "length of slope ÷ height + effort reduces + distance increases" },
      wheelAndAxle: "effort applied to wheel + load on axle + mechanicalAdvantage = radius_wheel ÷ radius_axle",
      wedge: "two inclined planes back to back + splits + holds + secures",
      screw: "inclined plane wrapped around cylinder + converts rotary + linear motion",
    },
    velocityRatio: { "definition": "distance moved by effort ÷ distance moved by load", "units": "dimensionless" },
    mechanicalAdvantage: { "definition": "load ÷ effort", "relation": "M.A. ≤ V.R. (due to friction)" },
    efficiency: { "equation": "η = (M.A. ÷ V.R.) × 100%", "factorsReducing": "friction + heat + sound + deformation" },
  },
};

// Newton's Laws of Motion (detailed)
export const NEWTONS_LAWS_DETAILED = {
  firstLaw: {
    inertia: "resistance to change in motion",
    "examples": "seatbelt + passenger lurching + book on table staying put",
    quantitative: "no net force → constant velocity (including zero velocity)",
  },
  secondLaw: {
    "F = m * a": "vector equation - force + acceleration direction same",
    "fieldExamples": "gravitational force F = m*g, electric force F = q*E",
    "rocketPropulsion": "expelling mass backward → forward momentum (conservation of momentum)",
  },
  thirdLaw: {
    "actionReactionPairs": "always act on different bodies",
    "examples": "swimmer pushing water + water pushing swimmer, rocket expelling exhaust",
    "momentumConservation": "isolated system total momentum constant",
  },
};

// Uniform Circular Motion
export const UNIFORM_CIRCULAR_MOTION = {
  definition: "motion in a circle at constant speed",
  angularVelocity: { "symbol": "ω", "equation": "ω = θ / t + angular displacement per unit time" },
  centripetalForce: { "equation": "F_c = m * v\u00b2 / r + directed toward centre + required for circular motion" },
  centripetalAcceleration: { "equation": "a_c = v\u00b2 / r + or a_c = ω\u00b2 * r", "direction": "toward centre of circle" },
  examples: {
    "satelliteMotion": "gravitational force provides centripetal force",
    "cyclist + road": "friction + banking provide centripetal force",
    "massOnString": "tension provides centripetal force",
  },
};

// Reflection at Curved Surfaces
export const REFLECTION_CURVED = {
  convexAndConcaveMirrors: {
    "keyTerms": "principal axis + pole + centre of curvature + principal focus + focal length",
    "rayDiagrams": "parallel ray → passes through focuses at focus, central ray → reflects symmetrically, focal ray → travels parallel to axis",
    mirrorFormula: { "equation": "1/f = 1/u + 1/v", "signConvention": "depends on framework" },
    magnification: { "equation": "m = v / u + positive = upright image, negative = inverted" },
  },
  refractionOfLight: {
    definition: "bending of light as it passes from one medium to another",
    lawOfRefraction: { "snell'sLaw": "n1 * sin(i) = n2 * sin(r)", "refractiveIndex": "n = c / v + ratio of speed of light in vacuum to speed in medium" },
    refractiveIndex: {
      "relativeRefractiveIndex": "n21 = n2 / n1 + ratio of speeds",
      "practical": "determination of refractive index of glass + water + liquid",
    },
    "applications": {
      "realDepthApparentDepth": "n = real depth ÷ apparent depth + used in depth perception + spearfishing adjustment",
      "totalInternalReflection": "critical angle + fibre optics + prism binoculars + automotive rain sensors",
    },
    spectrum: "white light + prism → dispersion → seven colours + red (longest λ) + violet (shortest λ)",
  },
  thinLenses: {
    lensTypes: { "converging": "convex + focal length positive", "diverging": "concave + focal length negative" },
    "rayDiagramsForThinLenses": {
      "parallelRay": "converging → through focus, diverging → appears from focus",
      "centralRay": "passes through centre of lens undeviated",
      "focalRay": "converging → emerges parallel to axis, diverging → towards focus",
    },
    lensFormulae: { "formula": "1/f = 1/u + 1/v + m = v / u" },
    lensApplications: "camera + eye + magnifying glass + compound microscope + telescope",
  },
};

// Electrostatics I
export const ELECTROSTATICS_I = {
  electricCharge: {
    "conservation": "total charge in isolated system constant",
    "quantization": "charge comes in multiples of electron charge e = 1.6 * 10⁻¹⁹ C",
    conduction: "movement of charge through material",
    induction: "charge separation without contact",
  },
  coulombsLaw: { "equation": "F = k * (q1 * q2 / r²) + k = 1 / (4 * π * ε₀) + ε₀ = 8.854 * 10⁻¹² F/m", "direction": "like charges repel + unlike attract" },
  electricField: {
    "definition": "force per unit charge E = F / q",
    "dueToPointCharge": "E = k * Q / r² + direction radially outward (positive) / inward (negative)",
    "fieldLines": "density ∝ field strength + direction tangent gives force direction",
  },
  electricPotential: {
    "potentialDifference": "V = W / q + work per unit charge",
    "unit": "volt (V) = J / C",
    "dueToPointCharge": "V = k * Q / r",
  },
  simpleCircuits: {
    "electromotiveForce (emf)": "energy per unit charge supplied by source, unit: V",
    "potentialDifference (pd)": "energy per unit charge dissipated in circuit component, unit: V",
    "internalResistance": "r + V = E - I * r + terminal voltage",
    "resistorsInSeries": { "totalR": "R1 + R2 + ... + same current through all", "pdButter": "pd divides in proportion to resistance" },
    "resistorsInParallel": { "1 / totalR": "1 / R1 + 1 / R2 + ... + same pd across all", "currentRule": "current divides inversely with resistance" },
    "kirchhoffLaws": {
      "firstLaw (current)": "ΣI entering junction = ΣI leaving + charge conservation",
      "secondLaw (voltage)": "ΣV around loop = 0 + energy conservation",
    },
    "ohmsLaw": { "equation": "V = I * R + R = V / I + ohm (Ω)", "materialTypes": "ohmic + nonOhmic materials" },
    "heatingEffectOfElectricCurrent": {
      "jouleHeating": "H = I² * R * t + heat energy produced",
      "applications": "electric heater + kettle + toaster + fuse protection + bulb filament",
    },
  },
};

// Magnetism
export const MAGNETISM = {
  magneticField: {
    "definition": "region where magnetic force acts + on moving charge + on current-carrying conductor",
    "representation": "magnetic field lines + direction + north pole → south pole + density ∝ field strength",
    "earthsMagneticField": "north magnetic pole near geographic south + compass needle alignment",
  },
  magneticEffectOfElectricCurrent: {
    "currentCarryingConductor": "produces magnetic field + rightHandGripRule + direction",
    "solenoid": "many turns of wire + uniform magnetic field inside + EM resembles bar magnet",
    "electromagnet": "current-carrying coil + iron core + strength controllable + direction reversible",
    "forceOnCurrentCarryingConductor": "F = B * I * L (field + current + length perpendicular)", "direction": "reversible with current direction",
    "forceBetweenTwoCurrentCarryingConductors": "attractive if same direction + repulsive if opposite + definition of ampere",
  },
  electromagnetism: {
    "faradaysLawOfInduction": "induced emf ∝ rate of change of magnetic flux + -N * ΔΦ / Δt",
    "lenz'sLaw": "induced effect opposes causing change + conservation of energy",
    "magneticFlux": "Φ = B * A * cos(θ) + unit: weber (Wb)",
    "eddyCurrents": "swirling currents in conductive materials + applications (braking + metal detection + induction heating)",
    "transformers": "stepUp + stepDown + ratio of turns = ratio of voltages + 100% efficiency (ideal)",
  },
  electromagneticSpectrum: {
    "in order of increasing frequency decreasing wavelength": "radio + microwaves + infrared + visible + ultraviolet + X-rays + gamma rays",
    "commonProperties": "all EM waves travel at c = 3 * 10⁸ m/s in vacuum + exhibit waveParticle duality",
    "photoelectricEffect": {
      "phenomenon": "emission of electrons from metal surface when EM radiation above threshold frequency shines on it",
      "einsteinsEquation": "h * f = φ + 1/2 * m * v_max² + h = Planck's constant + φ = work function",
      "applications": "photo cells + solar panels + photocopiers + automatic door sensors",
    },
    "radioactivity": {
      "definition": "spontaneous emission of particles + energy from unstable nuclei",
      "types": "alpha (α) - helium nucleus, beta (β) - high speed electrons/positrons, gamma (γ) - EM radiation",
      "properties": "ionizing power + penetrating power + range in air + deflection in electric + magnetic field",
      "halfLife": "time for half of radioactive nuclei to decay + exponential decay law",
      "applications": "medical diagnosis + cancer treatment + carbon dating + smoke detectors + nuclear power",
    },
    "electronics": {
      "diodes": "rectification + one current direction + LED + laser diode",
      "transistors": "amplification + switching + BJT + FET + integrated circuits",
      "logicGates": "AND + OR + NOT + NAND + NOR + XOR + basis of digital electronics",
      "digitalElectronics": "binary system + 0 + 1 + Boolean algebra + microprocessor + computer architecture",
    },
  },
};
// Export all physics knowledge
export default {
  FUNDAMENTAL_QUANTITIES,
  LENGTH_INSTRUMENTS,
  ACCURACY_CONCEPTS,
  MASS_INSTRUMENTS,
  TIME_MEASUREMENT,
  DENSITY,
  ELASTICITY,
  PRESSURE,
  PARTICULATE_NATURE,
  THERMAL_EXPANSION,
  HEAT_TRANSFER,
  RECTILINEAR_PROPAGATION,
  REFLECTION_PLANE,
  RECTILINEAR_MOTION,
  FORCE_MOTION,
  ENERGY_WORK,
  NEWTONS_LAWS_DETAILED,
  UNIFORM_CIRCULAR_MOTION,
  REFLECTION_CURVED,
  ELECTROSTATICS_I,
  MAGNETISM,
};
