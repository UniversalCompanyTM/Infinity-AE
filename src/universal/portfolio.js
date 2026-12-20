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

function allocateSlots(budget, tiers = PORTFOLIO_TIERS) {
  const raw = tiers.map((t) => {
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
 * Resolve allocation shares for the three portfolio tiers. Defaults preserve
 * the historical 40/35/25 split; callers (e.g. the role contract) may pass a
 * validated split keyed by tier key or camel/snake role-contract names.
 */
function resolveTiers(split) {
  if (split === undefined || split === null) {
    return {
      tiers: PORTFOLIO_TIERS,
      shares: Object.fromEntries(PORTFOLIO_TIERS.map((t) => [t.key, t.targetShare])),
    };
  }
  if (typeof split !== "object" || Array.isArray(split)) throw new Error("portfolio split must be an object keyed by tier");
  const aliases = {
    "fast_feedback_unblockers": "fast-loop-unblocker", fast_feedback_unblockers: "fast-loop-unblocker",
    "cross_field_tooling_multipliers": "tooling-multiplier", tooling_multipliers: "tooling-multiplier",
    "long_horizon_moonshots": "moonshot", long_horizon_moonshots: "moonshot",
  };
  const shares = {};
  for (const t of PORTFOLIO_TIERS) shares[t.key] = t.targetShare;
  for (const [k, v] of Object.entries(split)) {
    const key = TIER_ALIASES[String(k).toLowerCase()] ?? aliases[String(k).toLowerCase()] ?? null;
    if (!key) throw new Error("unknown portfolio tier in split: " + k);
    shares[key] = Number(v);
  }
  let sum = 0;
  for (const t of PORTFOLIO_TIERS) {
    const v = shares[t.key];
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error("portfolio split share for " + t.key + " must be in [0, 1]");
    sum += v;
  }
  if (Math.abs(sum - 1) > 1e-9) throw new Error("portfolio split shares must sum to 1 (got " + sum + ")");
  return {
    tiers: PORTFOLIO_TIERS.map((t) => ({ ...t, targetShare: shares[t.key] })),
    shares,
  };
}

/**
 * Strict three-tier portfolio. `budget` is an integer number of allocation
 * slots. Moonshots without explicit kill criteria are not fundable.
 */
export function portfolioPlan(items, opts = {}) {
  if (!Array.isArray(items)) throw new Error("portfolioPlan requires an array of items");
  const budget = Number.isInteger(opts.budget) && opts.budget >= 3 ? opts.budget : Math.max(3, items.length);
  const { tiers: activeTiers, shares } = resolveTiers(opts.split ?? opts.targetShares ?? opts.target_shares ?? null);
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

  const slots = allocateSlots(budget, activeTiers);
  const allocations = {};
  const selected = [];
  let underfilledSlots = 0;
  for (const tier of activeTiers) {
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
    tiers: activeTiers.map((t) => ({ ...t })),
    shares: { ...shares },
    statement: "Portfolio of " + selected.length + "/" + budget + " slot(s): "
      + activeTiers.map((t) => t.label + " " + allocations[t.key].selectedCount + "/" + allocations[t.key].slots).join(", ")
      + (rejectedMoonshots.length ? "; " + rejectedMoonshots.length + " moonshot(s) rejected for missing kill criteria" : "")
      + (underfilledSlots ? "; " + underfilledSlots + " slot(s) intentionally left idle" : "") + ".",
  };
}

export default {
  PORTFOLIO_TIERS, PORTFOLIO_RULE, fieldClockRanking, prioritizeByClock,
  classifyPortfolioItem, portfolioPlan,
};
