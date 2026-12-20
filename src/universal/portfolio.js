// Cross-field leverage rules
// ----------------------------------------------------------------------------
// 1. Speed up the slowest clock first. Bandwidth from reality is the true
//    bottleneck: measure every field's feedback clocks and rank interventions
//    by the real days they remove from the slowest loops.
// 2. Run a strict three-tier portfolio: fast-loop unblockers, tooling
//    multipliers and long-horizon moonshots with ruthless kill criteria.
// 3. Negative-data permanence and dual-use gates live in oracle.js/dual-use.js.

import { FIELD_ADAPTERS } from "./adapters/index.js";

export const PORTFOLIO_TIERS = Object.freeze([
  Object.freeze({
    key: "fast-loop-unblocker", label: "Fast-loop unblockers", targetShare: 0.40,
    description: "Deliver immediate real-world gains and trust through short feedback loops.",
  }),
  Object.freeze({
    key: "tooling-multiplier", label: "Tooling multipliers", targetShare: 0.35,
    description: "Universal sensors, automated labs, compilers, solvers and faster simulators that accelerate every field at once.",
  }),
  Object.freeze({
    key: "moonshot", label: "Long-horizon moonshots", targetShare: 0.25,
    description: "Hard long-horizon targets with explicit stop-loss kill criteria; killed when physical data contradicts the model.",
  }),
]);

export const PORTFOLIO_RULE = "Split effort across fast-loop unblockers, tooling multipliers and long-horizon moonshots. Every moonshot must carry explicit kill criteria or it is not funded.";

const TIER_KEYS = PORTFOLIO_TIERS.map((t) => t.key);

const TIER_ALIASES = Object.freeze({
  "fast-loop-unblocker": "fast-loop-unblocker", unblocker: "fast-loop-unblocker",
  "fast-loop": "fast-loop-unblocker", "quick-win": "fast-loop-unblocker",
  "tooling-multiplier": "tooling-multiplier", multiplier: "tooling-multiplier",
  tooling: "tooling-multiplier", infrastructure: "tooling-multiplier",
  moonshot: "moonshot", "long-horizon": "moonshot", "long-horizon-moonshot": "moonshot",
});

export function fieldClockRanking() {
  return Object.values(FIELD_ADAPTERS).map((a) => ({
    id: a.id, label: a.label,
    tier1Days: a.clock.tier1Days, tier2Days: a.clock.tier2Days, tier3Days: a.clock.tier3Days,
    accelerationTarget: a.clock.accelerationTarget,
    slowestLoopDays: a.clock.tier3Days,
  })).sort((a, b) => b.tier3Days - a.tier3Days || a.id.localeCompare(b.id));
}

/**
 * Rank clock-accelerating levers by real days removed across affected fields.
 * Input items: { id, label, currentClockDays, reducedClockDays, affectedFields, cost? }
 */
export function prioritizeByClock(items) {
  if (!Array.isArray(items)) throw new Error("prioritizeByClock requires an array");
  const ranked = items.map((item, i) => {
    const current = Number(item.currentClockDays ?? item.clockDays);
    const reduced = Number(item.reducedClockDays);
    if (!Number.isFinite(current) || current <= 0) throw new Error("clock lever " + (item.id ?? i) + " needs positive currentClockDays");
    if (!Number.isFinite(reduced) || reduced < 0) throw new Error("clock lever " + (item.id ?? i) + " needs non-negative reducedClockDays");
    const fields = Array.isArray(item.affectedFields) ? item.affectedFields.length : Number(item.affectedFields ?? 1);
    const fieldCount = Number.isFinite(fields) && fields > 0 ? fields : 1;
    const daysSavedPerField = Math.max(0, current - reduced);
    const daysSaved = daysSavedPerField * fieldCount;
    const cost = Number.isFinite(Number(item.cost)) && Number(item.cost) > 0 ? Number(item.cost) : 1;
    return {
      ...item,
      clockPriority: {
        currentClockDays: current, reducedClockDays: reduced,
        daysSavedPerField: Math.round(daysSavedPerField * 1000) / 1000,
        affectedFields: fieldCount,
        totalDaysSaved: Math.round(daysSaved * 1000) / 1000,
        daysSavedPerCost: Math.round((daysSaved / cost) * 1000) / 1000,
      },
    };
  }).sort((a, b) => b.clockPriority.totalDaysSaved - a.clockPriority.totalDaysSaved
    || b.clockPriority.daysSavedPerCost - a.clockPriority.daysSavedPerCost
    || String(a.id).localeCompare(String(b.id)));

  return {
    ranked,
    top: ranked[0] ?? null,
    rule: "Speed up the slowest clock first: rank by days removed from real feedback loops across affected fields.",
    statement: ranked.length
      ? "Top clock lever: " + ranked[0].label + " removes " + ranked[0].clockPriority.totalDaysSaved
        + " field-days (" + ranked[0].clockPriority.daysSavedPerField + " days across " + ranked[0].clockPriority.affectedFields + " field(s))."
      : "No clock levers supplied.",
  };
}

export function classifyPortfolioItem(item) {
  if (!item || typeof item !== "object") throw new Error("portfolio item must be an object");
  const declared = String(item.tier ?? item.tierKey ?? item.kind ?? "").trim().toLowerCase();
  if (declared) {
    if (!TIER_ALIASES[declared]) throw new Error("unknown portfolio tier: " + (item.tier ?? item.kind) + " (use " + TIER_KEYS.join(", ") + ")");
    return TIER_ALIASES[declared];
  }
  const tags = (item.tags ?? []).map((t) => String(t).toLowerCase());
  const affects = Array.isArray(item.affectedFields) ? item.affectedFields.length : Number(item.affectedFields ?? 0);
  if (item.tooling === true || item.isMultiplier === true || item.scope === "cross-field" || affects >= 2
    || tags.some((t) => ["sensor", "automated-lab", "simulator", "compiler", "verifier", "tooling", "multiplier"].includes(t))) {
    return "tooling-multiplier";
  }
  const horizon = Number(item.horizonDays ?? 0);
  if (item.horizon === "long" || horizon >= 365 || tags.includes("moonshot")) return "moonshot";
  return "fast-loop-unblocker";
}

function allocateSlots(budget) {
  const raw = PORTFOLIO_TIERS.map((t) => {
    const exact = budget * t.targetShare;
    return { key: t.key, floor: Math.floor(exact), frac: exact - Math.floor(exact) };
  });
  let remaining = budget - raw.reduce((s, r) => s + r.floor, 0);
  const order = [...raw].sort((a, b) => b.frac - a.frac || TIER_KEYS.indexOf(a.key) - TIER_KEYS.indexOf(b.key));
  for (const r of order) {
    if (remaining <= 0) break;
    r.floor += 1;
    remaining -= 1;
  }
  return Object.fromEntries(raw.map((r) => [r.key, r.floor]));
}

/**
 * Strict three-tier portfolio. `budget` is an integer number of allocation
 * slots. Moonshots without explicit kill criteria are not fundable.
 */
export function portfolioPlan(items, opts = {}) {
  if (!Array.isArray(items)) throw new Error("portfolioPlan requires an array of items");
  const budget = Number.isInteger(opts.budget) && opts.budget >= 3 ? opts.budget : Math.max(3, items.length);
  const seen = new Set();
  const eligibleByTier = Object.fromEntries(TIER_KEYS.map((k) => [k, []]));
  const rejectedMoonshots = [];
  for (const item of items) {
    if (!item || typeof item !== "object") throw new Error("portfolio item must be an object");
    const id = item.id ?? item.label;
    if (!id) throw new Error("portfolio item requires an id");
    if (seen.has(id)) throw new Error("duplicate portfolio item id: " + id);
    seen.add(id);
    const key = classifyPortfolioItem(item);
    const entry = { ...item, id, tierKey: key };
    if (key === "moonshot") {
      const kill = item.killCriteria ?? item.stopLossKillCriteria ?? item.stop_loss_kill_criteria;
      if (!Array.isArray(kill) || kill.length === 0) {
        rejectedMoonshots.push({ id, reason: "moonshot has no explicit stop-loss kill criteria" });
        continue;
      }
    }
    const score = Number.isFinite(Number(item.score ?? item.value ?? item.expectedValue))
      ? Number(item.score ?? item.value ?? item.expectedValue) : 0;
    eligibleByTier[key].push({ ...entry, score });
  }
  for (const key of TIER_KEYS) {
    eligibleByTier[key].sort((a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)));
  }

  const slots = allocateSlots(budget);
  const allocations = {};
  const selected = [];
  let underfilledSlots = 0;
  for (const tier of PORTFOLIO_TIERS) {
    const chosen = eligibleByTier[tier.key].slice(0, slots[tier.key]);
    underfilledSlots += Math.max(0, slots[tier.key] - chosen.length);
    allocations[tier.key] = {
      label: tier.label, targetShare: tier.targetShare, slots: slots[tier.key],
      selectedIds: chosen.map((c) => c.id), selected: chosen,
      available: eligibleByTier[tier.key].length,
      selectedCount: chosen.length,
    };
    for (const c of chosen) selected.push({ ...c, tierKey: tier.key });
  }

  return {
    budget,
    budgetUnit: "slots",
    allocations,
    selected,
    selectedIds: selected.map((s) => s.id),
    underfilledSlots,
    rejectedMoonshots,
    rule: PORTFOLIO_RULE,
    tiers: PORTFOLIO_TIERS.map((t) => ({ ...t })),
    statement: "Portfolio of " + selected.length + "/" + budget + " slot(s): "
      + PORTFOLIO_TIERS.map((t) => t.label + " " + allocations[t.key].selectedCount + "/" + allocations[t.key].slots).join(", ")
      + (rejectedMoonshots.length ? "; " + rejectedMoonshots.length + " moonshot(s) rejected for missing kill criteria" : "")
      + (underfilledSlots ? "; " + underfilledSlots + " slot(s) intentionally left idle" : "") + ".",
  };
}

export default {
  PORTFOLIO_TIERS, PORTFOLIO_RULE, fieldClockRanking, prioritizeByClock,
  classifyPortfolioItem, portfolioPlan,
};
