"""infinity_ae.vision_sim - massive parallel simulation (Vision's ability).

Inspired by Vision's capacity to run thousands of simulations and pick the
best outcome. Infinity Æ does this with explicit rule/grammar-based
simulation — no neural networks, no black-box prediction — across a seeded
population of candidate designs. Each simulation carries uncertainty
intervals, and Æ selects survivors by expected value under that uncertainty,
not by a single point estimate.

This is a *simulation capability*, not precognition. Æ simulates possible
futures under stated assumptions; it does not know the actual future.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any, Protocol
import math
import uuid


@dataclass(frozen=True)
class SimulatedFuture:
    """One possible outcome from one seeded simulation run."""

    future_id: str
    seed: int
    candidate_id: str
    predicted_outcome: Mapping[str, float]
    uncertainty: Mapping[str, float]   # +/- interval per metric
    expected_value: float              # single scalar for ranking
    confidence: float                  # 0..1, how much Æ trusts this sim
    viability: bool                    # passes kill criteria?
    failure_mode: str | None           # why it died, if not viable


@dataclass(frozen=True)
class SimulationBatch:
    """A population of simulated futures for one candidate."""

    batch_id: str
    candidate_id: str
    futures: tuple[SimulatedFuture, ...]
    best_future: SimulatedFuture | None
    mean_expected_value: float
    spread: float                      # std-dev of expected values
    viable_count: int
    total_count: int


class SimulationEngine(Protocol):
    """A seeded simulation: given a candidate and a seed, return a future."""

    def simulate(self, candidate_id: str, seed: int) -> SimulatedFuture: ...


class VisionSimulationEngine:
    """Runs N seeded simulations per candidate and selects the best.

    Parameters:
      population_size: how many simulated futures per candidate
      selection_pressure: how aggressively to filter (0..1, higher = only
                          near-perfect futures survive)
      risk_aversion: how much to penalize high-uncertainty outcomes (0..1)
    """

    def __init__(
        self,
        *,
        population_size: int = 1000,
        selection_pressure: float = 0.8,
        risk_aversion: float = 0.3,
    ) -> None:
        if not 0.0 < population_size:
            raise ValueError("population_size must be positive")
        if not 0.0 <= selection_pressure <= 1.0:
            raise ValueError("selection_pressure must be in [0, 1]")
        if not 0.0 <= risk_aversion <= 1.0:
            raise ValueError("risk_aversion must be in [0, 1]")
        self.population_size = population_size
        self.selection_pressure = selection_pressure
        self.risk_aversion = risk_aversion
        self._batches: dict[str, SimulationBatch] = {}

    def run_population(
        self,
        *,
        candidate_id: str,
        engine: SimulationEngine,
        seed_base: int = 42,
    ) -> SimulationBatch:
        """Run population_size seeded simulations for one candidate."""
        futures: list[SimulatedFuture] = []
        for i in range(self.population_size):
            seed = seed_base + i
            fut = engine.simulate(candidate_id, seed)
            futures.append(fut)

        viable = [f for f in futures if f.viability]
        evs = [f.expected_value for f in futures]
        mean_ev = sum(evs) / len(evs) if evs else 0.0
        spread = (
            math.sqrt(sum((e - mean_ev) ** 2 for e in evs) / len(evs))
            if evs else 0.0
        )

        best: SimulatedFuture | None = None
        if viable:
            # Rank by expected value, penalized by uncertainty (risk aversion).
            def score(f: SimulatedFuture) -> float:
                unc = sum(f.uncertainty.values()) / max(
                    1, len(f.uncertainty)
                )
                return f.expected_value - self.risk_aversion * unc

            best = max(viable, key=score)

        batch = SimulationBatch(
            batch_id=f"batch-{uuid.uuid4().hex[:10]}",
            candidate_id=candidate_id,
            futures=tuple(futures),
            best_future=best,
            mean_expected_value=round(mean_ev, 6),
            spread=round(spread, 6),
            viable_count=len(viable),
            total_count=len(futures),
        )
        self._batches[batch.batch_id] = batch
        return batch

    def select_best(self, candidate_id: str) -> SimulatedFuture | None:
        """Return the best viable future for a candidate, if any."""
        batches = [b for b in self._batches.values() if b.candidate_id == candidate_id]
        if not batches:
            return None
        # Pick the batch with the highest mean expected value, then its best.
        best_batch = max(batches, key=lambda b: b.mean_expected_value)
        return best_batch.best_future

    def all_batches(self) -> tuple[SimulationBatch, ...]:
        return tuple(self._batches.values())


__all__ = [
    "SimulatedFuture",
    "SimulationBatch",
    "SimulationEngine",
    "VisionSimulationEngine",
]
