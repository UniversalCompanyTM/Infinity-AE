// Universal Stack field adapters registry.
// The core imports adapters only through this registry, never field logic directly.

import { medicineAdapter } from "./medicine.js";
import { engineeringAdapter } from "./engineering.js";
import { agricultureAdapter } from "./agriculture.js";
import { energyMaterialsAdapter } from "./energy-materials.js";
import { softwareFormalMathAdapter } from "./software-formal-math.js";

export { medicineAdapter, engineeringAdapter, agricultureAdapter, energyMaterialsAdapter, softwareFormalMathAdapter };

export const FIELD_ADAPTERS = Object.freeze({
  medicine: medicineAdapter,
  engineering: engineeringAdapter,
  agriculture: agricultureAdapter,
  "energy-materials": energyMaterialsAdapter,
  "software-formal-math": softwareFormalMathAdapter,
});

export const DOMAIN_ENUM = Object.freeze(["medicine", "engineering", "agriculture", "energy", "materials", "software", "formal_math"]);

const DOMAIN_TO_ADAPTER = Object.freeze(Object.fromEntries(
  Object.values(FIELD_ADAPTERS).flatMap((a) => [
    [a.id, a],
    ...a.domains.map((d) => [d, a]),
    ...a.domains.map((d) => [d.replace(/_/g, "-"), a]),
  ]),
));

export function getFieldAdapter(name) {
  const key = String(name ?? "").trim().toLowerCase();
  const adapter = DOMAIN_TO_ADAPTER[key];
  if (!adapter) {
    throw new Error("unknown universal field adapter: " + name + " (use " + Object.keys(FIELD_ADAPTERS).join(", ") + ")");
  }
  return adapter;
}

export function listFieldAdapters() {
  return Object.values(FIELD_ADAPTERS).map((a) => ({
    id: a.id,
    label: a.label,
    domains: [...a.domains],
    bottleneck: a.bottleneck,
    hiddenState: a.hiddenState,
    fastOracle: a.fastOracle,
    hardRealityConstraint: a.hardRealityConstraint,
    impossibleTarget: a.impossibleTarget,
    clockTier1Days: a.clock.tier1Days,
    clockTier3Days: a.clock.tier3Days,
  }));
}
