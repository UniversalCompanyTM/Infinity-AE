"""infinity_ae.counterfactual - "what-if" exploration without re-running the loop.

Æ's simulation stage produces point estimates. This module answers the
questions a researcher actually asks after a run:

  - What if the oracle had been cheaper?
  - What if we'd chosen a different craft strategy?
  - What if the falsifier had been stricter?
  - What if we'd run the full cloud population?

Each counterfactual scenario is a frozen record comparing the base
outcome with the hypothetical one, with a human-readable interpretation.
No re-simulation - just the arithmetic of "how much would this change
have mattered".
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from .schemas import utc_now_iso


@dataclass(frozen=True)
class CounterfactualResult:
    """One "what-if" scenario and its computed delta."""

    scenario_id: str
    description: str
    base_outcome: float
    counterfactual_outcome: float
    delta: float                  # counterfactual - base
    interpretation: str
    created_at_utc: str = field(default_factory=utc_now_iso)


class CounterfactualEngine:
    """Explore "what-if" scenarios without re-running the full 8-stage loop.

    Every method records a `CounterfactualResult` and returns it, so
    callers can compose a list of scenario cards for a report or for
    a debate-portal round.
    """

    def __init__(self) -> None:
        self._scenarios: list[CounterfactualResult] = []

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def explore_cheaper_oracle(
        self, base_cost: float, cost_multiplier: float
    ) -> CounterfactualResult:
        """What if the oracle were *cost_multiplier* times cheaper?

        The base outcome is *base_cost* (cost in compute units).
        The counterfactual outcome is the reduced cost.
        """
        if cost_multiplier <= 0:
            raise ValueError("cost_multiplier must be > 0")
        cf_cost = base_cost / cost_multiplier
        delta = cf_cost - base_cost
        cheaper = cf_cost < base_cost

        interpretation = (
            f"Oracle cost drops from {base_cost:.4g} to {cf_cost:.4g} units "
            f"({cost_multiplier}× cheaper). "
            f"Budget freed: {abs(delta):.4g} units that can fund "
            f"{abs(delta) / max(cf_cost, 1e-9):.2f} additional oracle runs."
            if cheaper
            else f"Oracle cost rises ({cost_multiplier}×); budget impact: {delta:+.4g} units."
        )

        result = CounterfactualResult(
            scenario_id="cf-oracle-" + uuid.uuid4().hex[:10],
            description=f"Oracle cost ×{cost_multiplier}",
            base_outcome=base_cost,
            counterfactual_outcome=cf_cost,
            delta=delta,
            interpretation=interpretation,
        )
        self._scenarios.append(result)
        return result

    def explore_different_craft(
        self, base_value: float, alternative_value: float
    ) -> CounterfactualResult:
        """What if we'd chosen a different craft strategy?

        Compare the base candidate value against an alternative value.
        """
        delta = alternative_value - base_value
        better = delta > 0
        interpretation = (
            f"Alternative craft strategy yields {alternative_value:.4g} vs "
            f"base {base_value:.4g} (Δ={delta:+.4g}). "
            + (
                f"The alternative is superior by {delta:.4g} units; "
                f"worth re-crafting the candidate family."
                if better
                else (
                    "The base strategy was correct; no re-crafting needed."
                    if delta == 0
                    else f"The base strategy outperforms the alternative by {abs(delta):.4g} units."
                )
            )
        )

        result = CounterfactualResult(
            scenario_id="cf-craft-" + uuid.uuid4().hex[:10],
            description=f"Craft value {base_value:.4g} -> {alternative_value:.4g}",
            base_outcome=base_value,
            counterfactual_outcome=alternative_value,
            delta=delta,
            interpretation=interpretation,
        )
        self._scenarios.append(result)
        return result

    def explore_stricter_falsify(
        self, base_pass_rate: float, stricter_pass_rate: float
    ) -> CounterfactualResult:
        """What if the falsifier had been stricter?

        Compare the base pass rate against a stricter threshold.
        """
        if not 0.0 <= base_pass_rate <= 1.0:
            raise ValueError("base_pass_rate must be in [0, 1]")
        if not 0.0 <= stricter_pass_rate <= 1.0:
            raise ValueError("stricter_pass_rate must be in [0, 1]")

        delta = stricter_pass_rate - base_pass_rate
        # If stricter_pass_rate > base, fewer candidates would survive
        lost_candidates = base_pass_rate - stricter_pass_rate if delta > 0 else 0.0

        interpretation = (
            f"Stricter falsifier ({stricter_pass_rate:.3f}) vs base "
            f"({base_pass_rate:.3f}): {lost_candidates * 100:.1f}% of "
            f"candidates would be rejected instead of passed."
            if delta > 0
            else (
                f"Looser falsifier ({stricter_pass_rate:.3f}): "
                f"{abs(lost_candidates) * 100:.1f}% more candidates would pass."
                if delta < 0
                else "Falsifier threshold unchanged."
            )
        )

        result = CounterfactualResult(
            scenario_id="cf-falsify-" + uuid.uuid4().hex[:10],
            description=(
                f"Falsifier pass-rate {base_pass_rate:.4f} -> "
                f"{stricter_pass_rate:.4f}"
            ),
            base_outcome=base_pass_rate,
            counterfactual_outcome=stricter_pass_rate,
            delta=delta,
            interpretation=interpretation,
        )
        self._scenarios.append(result)
        return result

    def explore_bigger_population(
        self, base_outcome: float, population_multiplier: float
    ) -> CounterfactualResult:
        """What if we'd simulated on the full cloud population?

        Scale the base outcome by *population_multiplier* to estimate
        the result at full scale.
        """
        if population_multiplier <= 0:
            raise ValueError("population_multiplier must be > 0")
        cf_outcome = base_outcome * population_multiplier
        delta = cf_outcome - base_outcome

        interpretation = (
            f"Full-cloud simulation (×{population_multiplier}) would scale "
            f"the base outcome from {base_outcome:.4g} to {cf_outcome:.4g} "
            f"(Δ={delta:+.4g})."
        )

        result = CounterfactualResult(
            scenario_id="cf-pop-" + uuid.uuid4().hex[:10],
            description=f"Population ×{population_multiplier}",
            base_outcome=base_outcome,
            counterfactual_outcome=cf_outcome,
            delta=delta,
            interpretation=interpretation,
        )
        self._scenarios.append(result)
        return result

    def all_scenarios(self) -> tuple[CounterfactualResult, ...]:
        """All recorded counterfactual scenarios, in exploration order."""
        return tuple(self._scenarios)

    def clear(self) -> None:
        """Discard all recorded scenarios."""
        self._scenarios.clear()


__all__ = [
    "CounterfactualResult",
    "CounterfactualEngine",
]
