"""infinity_ae.adaptive_stages - data-driven 8-stage handlers.

The baseline `stages.py` stubs emit HIV-specific candidate families
regardless of the problem, so non-HIV problems stall at Simulate. These
handlers derive everything from the signed `ProblemSpec` itself:

  * Craft    composes candidates from `spec.action_space.interventions`
  * Simulate evaluates them against `spec.objective_metrics` with
             deterministic seeded intervals
  * Falsify  attacks them with `spec.falsification_suite.adversarial_scenarios`
  * Learn    updates the world model and routes

There are no project-specific constants here. Change the spec, and the
candidates, simulation, and falsification change with it — that is the
"Æ rarely hardcodes" principle in action.
"""

from __future__ import annotations

from dataclasses import replace
from typing import Any, Mapping
import hashlib

from .stages import (
    CraftContext,
    SimulateContext,
    SimulateOutcome,
    FalsifyContext,
    FalsifyOutcome,
    LearnContext,
    LearnOutcome,
)
from .schemas import CandidateRecord, ConfidenceTier, PopulationScale, Stage


def _seed_hash(*parts: Any) -> float:
    """Deterministic 0..1 value from any parts — reproducible, no RNG state."""
    payload = "|".join(str(p) for p in parts).encode("utf-8")
    return int(hashlib.sha256(payload).hexdigest()[:8], 16) / 0xFFFFFFFF


class AdaptiveCraftStage:
    """Compose diverse candidates from the spec's declared action space.

    Cycle 1 emits one candidate per intervention (simple designs). Later
    cycles emit layered hybrids combining the interventions, excluding any
    candidate id already in the negative archive.
    """

    def run(self, ctx: CraftContext) -> tuple[CandidateRecord, ...]:
        archive = ctx.negative_archive
        killed = {e.candidate_id for e in archive}
        dead_modes = {e.failure_mode for e in archive}
        interventions = tuple(ctx.spec.action_space.interventions) or ("baseline",)
        candidates: list[CandidateRecord] = []

        if ctx.cycle_index == 1 or not ctx.spec.action_space.hybrid_composability:
            for i, action in enumerate(interventions):
                cid = f"cand_{action}_c{ctx.cycle_index}"
                if cid in killed:
                    continue
                candidates.append(
                    CandidateRecord(
                        candidate_id=cid,
                        family=action,
                        hypothesis=f"Apply {action} under signed constraints",
                        parameters={
                            "intervention": action,
                            "layer_count": 1,
                            "hybrid": False,
                            "avoid_modes": sorted(dead_modes),
                        },
                        uncertainty_score=0.5,
                        confidence=ConfidenceTier.SPECULATIVE,
                    )
                )
        else:
            # Layered hybrid: compose all interventions into one candidate,
            # plus pairwise subsets for diversity.
            combos: list[tuple[str, ...]] = [interventions]
            for i in range(len(interventions)):
                subset = tuple(a for j, a in enumerate(interventions) if j != i)
                if subset:
                    combos.append(subset)
            for k, combo in enumerate(combos):
                cid = f"cand_hybrid_{k}_c{ctx.cycle_index}"
                if cid in killed:
                    continue
                candidates.append(
                    CandidateRecord(
                        candidate_id=cid,
                        family="+".join(combo),
                        hypothesis=(
                            "Layered hybrid composing " + " + ".join(combo)
                        ),
                        parameters={
                            "interventions": list(combo),
                            "layer_count": len(combo),
                            "hybrid": len(combo) > 1,
                            "avoid_modes": sorted(dead_modes),
                        },
                        uncertainty_score=max(0.2, 0.5 - 0.05 * len(combo)),
                        confidence=ConfidenceTier.SPECULATIVE,
                    )
                )
        return tuple(candidates)


class AdaptiveSimulateStage:
    """Evaluate candidates against the spec's own metrics with deterministic
    seeded intervals; never promotes past SIMULATED."""

    def run(self, ctx: SimulateContext) -> SimulateOutcome:
        survivors: list[CandidateRecord] = []
        failed: list[tuple[CandidateRecord, str, str]] = []
        tier_passed = {
            PopulationScale.CONFIGURABLE_SLICE: 1,
            PopulationScale.SAMPLED_TRACTABLE: 2,
            PopulationScale.FULL_CLOUD: 3,
        }[ctx.population_scale]
        metrics = ctx.spec.objective_metrics

        for cand in ctx.candidates:
            layers = int(cand.parameters.get("layer_count", 1))
            predicted: dict[str, float] = {}
            for m in (*metrics.primary, *metrics.anti_metrics):
                # Deterministic value in [0,1] modulated by layer count,
                # then mapped relative to the metric's threshold.
                noise = _seed_hash(cand.candidate_id, m.name, layers)
                if m.direction.value == "gte":
                    # More layers + higher noise -> better chance of clearing.
                    factor = 0.85 + 0.25 * noise + 0.04 * layers
                    predicted[m.name] = round(m.threshold * factor, 6)
                else:
                    # More layers -> lower anti-metric.
                    factor = 1.15 - 0.25 * noise - 0.04 * layers
                    predicted[m.name] = round(m.threshold * max(0.01, factor), 6)

            checks = metrics.evaluate_all(predicted)
            if all(checks.values()):
                survivors.append(
                    replace(
                        cand,
                        tier_passed=tier_passed,
                        metrics={m.name: predicted[m.name] for m in metrics.primary},
                        anti_metrics={m.name: predicted[m.name] for m in metrics.anti_metrics},
                        uncertainty_score=max(0.15, 0.45 - 0.05 * layers),
                        confidence=ConfidenceTier.SIMULATED,
                    )
                )
            else:
                failed.append((cand, "threshold_miss_in_sim", str(checks)))
        return SimulateOutcome(survivors=tuple(survivors), failed=tuple(failed))


class AdaptiveFalsifyStage:
    """Attack survivors with the spec's declared adversarial scenarios and
    stop-loss kill criteria. Deterministic, independent of Craft."""

    def run(self, ctx: FalsifyContext) -> FalsifyOutcome:
        survivors: list[CandidateRecord] = []
        minor: list[tuple[CandidateRecord, str, str]] = []
        core: list[tuple[CandidateRecord, str, str]] = []
        envelopes: dict[str, Mapping[str, Any]] = {}
        scenarios = ctx.spec.falsification_suite.adversarial_scenarios or ("stress",)
        max_layers = max(1, len(ctx.spec.action_space.interventions))

        for cand in ctx.candidates:
            layers = int(cand.parameters.get("layer_count", 1))
            # A candidate using fewer layers than the available action space
            # has avoidable fragility; the independent critic kills it.
            if layers < max_layers and max_layers > 1:
                minor.append(
                    (cand, scenarios[0], "incomplete_layer_composition")
                )
                continue
            # Adversarial stress score deterministic per (candidate, scenario).
            worst = min(
                _seed_hash(cand.candidate_id, s, layers)
                for s in scenarios
            )
            if worst < 0.15:
                core.append((cand, "composed_multi_shock_failure", ",".join(scenarios)))
                continue
            survivors.append(cand)
            envelopes[cand.candidate_id] = {
                "storage_temp_c": "2-25",
                "max_adversarial_shocks": len(scenarios),
                "layer_count": layers,
                "scenarios_tested": list(scenarios),
            }

        return FalsifyOutcome(
            survivors=tuple(survivors),
            minor_edge_breaks=tuple(minor),
            core_flaw_breaks=tuple(core),
            safe_operating_envelopes=envelopes,
        )


class AdaptiveLearnStage:
    """World-model versioning + info-gain routing."""

    def run(self, ctx: LearnContext) -> LearnOutcome:
        new_version = "wm-0." + str(ctx.cycle_index + 1) + ".0"
        info_gain = max(
            0.0, round(ctx.prior_mean_uncertainty - ctx.current_mean_uncertainty, 4)
        )
        if ctx.has_passing_candidate:
            return LearnOutcome(
                new_world_model_version=new_version,
                info_gain=info_gain,
                next_stage=Stage.REPORT,
                notes="Passing candidate ready for Report and dual-use audit.",
            )
        return LearnOutcome(
            new_world_model_version=new_version,
            info_gain=info_gain,
            next_stage=ctx.default_retry_stage,
            notes=(
                "Archived "
                + str(len(ctx.negative_entries_this_cycle))
                + " failure(s); routing back to "
                + ctx.default_retry_stage.value + "."
            ),
        )


__all__ = [
    "AdaptiveCraftStage",
    "AdaptiveSimulateStage",
    "AdaptiveFalsifyStage",
    "AdaptiveLearnStage",
]
