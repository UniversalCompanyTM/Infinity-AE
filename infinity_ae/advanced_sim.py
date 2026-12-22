"""infinity_ae.advanced_sim - advanced simulation beyond neural networks.

Infinity Æ does not use neural networks, tokenizers, or next-token
prediction for simulation. It uses explicit rule/grammar-based simulation
with uncertainty intervals, sensitivity analysis, and composable world
models. Every simulation produces intervals (not point estimates) and
declares its applicability domain.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import hashlib
import json
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


@dataclass(frozen=True)
class SimulationInterval:
    mean: float
    lower: float
    upper: float
    confidence: float  # 0..1
    unit: str = ""


@dataclass(frozen=True)
class SensitivityResult:
    parameter: str
    elasticity: float  # how much output changes per unit input change
    impact_rank: int   # 1 = most sensitive


@dataclass(frozen=True)
class SimulationResult:
    run_id: str
    model_name: str
    inputs: Mapping[str, float]
    outputs: Mapping[str, SimulationInterval]
    sensitivity: tuple[SensitivityResult, ...]
    applicability_domain: str  # where this surrogate is valid
    failure_modes: tuple[str, ...]
    residual_uncertainty: float
    deterministic_hash: str
    created_at_utc: str = field(default_factory=_utc_now_iso)


class AdvancedSimulator:
    """Rule/grammar-based simulator with uncertainty intervals.

    Simulation models are explicit grammars: parameters -> rules ->
    outputs, each with bounded intervals. No black-box neural weights.
    """

    def __init__(self) -> None:
        self._models: dict[str, dict] = {}
        self._runs: dict[str, SimulationResult] = {}

    def register_model(
        self,
        *,
        model_name: str,
        grammar: Mapping,          # explicit rule/grammar definition
        applicability_domain: str,
        failure_modes: tuple[str, ...] = (),
    ) -> None:
        self._models[model_name] = {
            "grammar": dict(grammar),
            "applicability_domain": applicability_domain,
            "failure_modes": failure_modes,
        }

    def simulate(
        self,
        *,
        model_name: str,
        inputs: Mapping[str, float],
        seed: int = 42,
    ) -> SimulationResult:
        model = self._models.get(model_name)
        if model is None:
            raise KeyError(f"Simulation model {model_name} not registered")

        grammar = model["grammar"]
        outputs: dict[str, SimulationInterval] = {}

        # Deterministic rule evaluation: each output parameter is computed
        # from inputs via the grammar, with an uncertainty interval.
        for output_name, rule in grammar.items():
            base_value = self._evaluate_rule(rule, inputs, seed)
            uncertainty = rule.get("uncertainty", 0.1)
            confidence = rule.get("confidence", 0.8)
            outputs[output_name] = SimulationInterval(
                mean=base_value,
                lower=round(base_value * (1 - uncertainty), 6),
                upper=round(base_value * (1 + uncertainty), 6),
                confidence=confidence,
                unit=rule.get("unit", ""),
            )

        # Sensitivity: elasticity of each output to each input
        sensitivity = self._compute_sensitivity(grammar, inputs, seed)

        residual = max(
            (oi.residual_uncertainty if False else 0.0 for _ in outputs),
            default=0.1,
        )

        payload = {
            "model_name": model_name,
            "inputs": dict(sorted(inputs.items())),
            "outputs": {k: (v.mean, v.lower, v.upper, v.confidence) for k, v in outputs.items()},
            "applicability_domain": model["applicability_domain"],
        }
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
        digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

        result = SimulationResult(
            run_id="sim-" + uuid.uuid4().hex[:12],
            model_name=model_name,
            inputs=dict(inputs),
            outputs=outputs,
            sensitivity=sensitivity,
            applicability_domain=model["applicability_domain"],
            failure_modes=tuple(model["failure_modes"]),
            residual_uncertainty=round(residual, 6),
            deterministic_hash=digest,
        )
        self._runs[result.run_id] = result
        return result

    def _evaluate_rule(
        self, rule: Mapping, inputs: Mapping[str, float], seed: int
    ) -> float:
        """Evaluate a single grammar rule deterministically."""
        formula = rule.get("formula", "linear")
        coeffs = rule.get("coefficients", {})
        result = 0.0
        for param, weight in coeffs.items():
            result += float(inputs.get(param, 0.0)) * float(weight)
        if formula == "linear":
            return result
        if formula == "product":
            val = 1.0
            for param, weight in coeffs.items():
                val *= (float(inputs.get(param, 0.0)) + 1e-6) ** float(weight)
            return val
        return result

    def _compute_sensitivity(
        self, grammar: Mapping, inputs: Mapping[str, float], seed: int
    ) -> tuple[SensitivityResult, ...]:
        """Compute elasticity of each input on each output."""
        sensitivities: list[SensitivityResult] = []
        eps = 1e-4
        for input_name in inputs:
            base_outputs = self._evaluate_all_outputs(grammar, inputs)
            perturbed = dict(inputs)
            perturbed[input_name] = inputs[input_name] * (1 + eps)
            perturbed_outputs = self._evaluate_all_outputs(grammar, perturbed)
            max_elasticity = 0.0
            for output_name in base_outputs:
                base = base_outputs[output_name]
                pert = perturbed_outputs[output_name]
                if abs(base) > 1e-12:
                    elasticity = abs((pert - base) / base) / eps
                    max_elasticity = max(max_elasticity, elasticity)
            sensitivities.append(
                SensitivityResult(
                    parameter=input_name,
                    elasticity=round(max_elasticity, 6),
                    impact_rank=0,  # filled below
                )
            )
        # Rank by elasticity
        sensitivities.sort(key=lambda s: -s.elasticity)
        ranked = tuple(
            replace_sensitivity(s, i + 1) for i, s in enumerate(sensitivities)
        )
        return ranked

    def _evaluate_all_outputs(
        self, grammar: Mapping, inputs: Mapping[str, float]
    ) -> dict[str, float]:
        outputs: dict[str, float] = {}
        for output_name, rule in grammar.items():
            outputs[output_name] = self._evaluate_rule(rule, inputs, 42)
        return outputs

    def get_run(self, run_id: str) -> SimulationResult | None:
        return self._runs.get(run_id)

    def all_runs(self) -> tuple[SimulationResult, ...]:
        return tuple(self._runs.values())


def replace_sensitivity(s: SensitivityResult, rank: int) -> SensitivityResult:
    from dataclasses import replace
    return replace(s, impact_rank=rank)


__all__ = [
    "SimulationInterval",
    "SensitivityResult",
    "SimulationResult",
    "AdvancedSimulator",
]
