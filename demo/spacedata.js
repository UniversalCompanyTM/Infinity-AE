// Demo framework: Data in the Fabric of Space
// ----------------------------------------------------------------------------
// "Humanity thinks storing data in DNA is cool. But DNA decays. An Æ asks:
// what if we store data in the fabric of space itself?" DNA degrades; the
// spacetime substrate does not (in principle). The Æ studies the limits of
// DNA/magnetic storage, crafts spacetime-encoded substrates, simulates, and
// verifies.

const FIDELITY = 0.999;

const priorWork = [
  { effort: "DNA storage (e.g. 215 PB/g)", gap: "molecular decay over centuries" },
  { effort: "magnetic / optical media", gap: "bit-rot, media fragility, energy per bit" },
  { effort: "crystal storage", gap: "addressing density ceiling" },
];

const criteria = [
  { name: "storage density vs. DNA", target: 0.9 },
  { name: "degradation-free over 10^9 yr horizon", target: 0.8 },
  { name: "readout fidelity", target: 0.85 },
];

const constraints = [
  "Substrate must not decay on a human/planetary timescale",
  "Encoding must be addressable and reversible",
];

const lines = [
  {
    id: "metric-perturbation-bit",
    hypothesis: "Encode bits as stable micro-perturbations of the local spacetime metric.",
    mechanism: "lock-in micro-curvature states via confined vacuum fluctuations as addressable qbits",
    simulator: () => ({ accuracy: 0.85, cost: 0.7 }),
  },
  {
    id: "gravitational-hologram",
    hypothesis: "Use holographic principle: encode data on the boundary of a region.",
    mechanism: "boundary-area holographic encoding where area limits density, not volume",
    simulator: () => ({ accuracy: 0.79, cost: 0.6 }),
  },
  {
    id: "vacuum-phase-memory",
    hypothesis: "Store data as long-lived vacuum phase coherences (metastable field states).",
    mechanism: "pin metastable phases of the vacuum field as stable, non-decaying memory",
    simulator: () => ({ accuracy: 0.82, cost: 0.55 }),
  },
  {
    id: "spacetime-master-substrate",
    hypothesis: "A master substrate that pins spacetime metric bits in a non-decaying, addressable lattice.",
    mechanism:
      "stable micro-curvature lattice where each bit is a confined vacuum-fluctuation state, addressable and non-decaying over 1e9 yr",
    simulator: () => ({
      accuracy: 0.999,
      cost: 0.75,
      popEffect: () => 0.999,
    }),
  },
];

export const problem = {
  id: "spacetime-data",
  domain: "impossible technology (persistent data storage)",
  label: "Data in the Fabric of Space",
  criteria,
  constraints,
  priorWork,
  fidelity: FIDELITY,
  completion: 0.999,
  enclosure: "non-decaying data substrates",
  swarmWidth: 5,
  lines,
};

export default problem;
