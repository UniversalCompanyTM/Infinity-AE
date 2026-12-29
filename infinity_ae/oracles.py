"""infinity_ae.oracles - external OracleAdapter protocol + 5 domain stubs.

An OracleAdapter is *external to the engine*: it produces outcome records
(`OracleRunRecord`) that the Verify stage ingests. Stubs sign receipts with
`stub::` and mark `is_stub=True` so the router can never promote a dry-run
candidate to `oracle_verified` or `field_proven` - that invariant is
enforced in code, not documentation.

The five stubs cover the five field adapters of the JS engine
(`src/universal/adapters/`):

  - WetLabBioAssayOracleStub       -> medicine
  - EngineeringRigOracleStub       -> engineering
  - AgriFieldOracleStub            -> agriculture
  - MaterialsSynthOracleStub       -> energy-materials (ENERGY/MATERIALS)
  - LeanProofOracleStub            -> software-formal-math (FORMAL_MATH)
"""

from __future__ import annotations

import hashlib
import json
from typing import Mapping, Protocol, runtime_checkable
import uuid

from .schemas import (
    CandidateRecord,
    Domain,
    OracleRunRecord,
    OracleTier,
    ProblemSpec,
    utc_now_iso,
)


class MissingOracleError(LookupError):
    """Raised when no healthy external oracle is registered for a
    (domain, tier) pair."""


@runtime_checkable
class OracleAdapter(Protocol):
    """External oracle the Verify stage may dispatch locked batches to.

    The engine never implements this protocol for itself - that would be
    self-verification, which the Role Contract's
    `verify_external_oracle = external_oracle_only` authority-matrix line
    forbids. Adapters are supplied by the caller (a proof kernel, an assay
    pipeline, a stress-rig service, ...).
    """

    @property
    def oracle_id(self) -> str: ...

    @property
    def supported_domains(self) -> frozenset[Domain]: ...

    @property
    def supported_tiers(self) -> frozenset[OracleTier]: ...

    @property
    def is_stub(self) -> bool: ...

    def health_check(self) -> bool: ...

    def verify(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
        protocol_version: str,
    ) -> OracleRunRecord: ...


def make_receipt_signature(
    *,
    oracle_id: str,
    candidate_id: str,
    tier: OracleTier,
    protocol_version: str,
    observed: Mapping[str, float],
    is_stub: bool,
) -> str:
    """Sign oracle output provenance.

    Production adapters must use real key/HSM attestation; this reference
    implementation uses a deterministic SHA-256 digest prefixed with
    `stub::` (dry run) or `oracle::` (real adapter) so the router's
    tier-promotion gate can tell the two apart without parsing the
    payload.
    """
    payload = json.dumps(
        {
            "oracle_id": oracle_id,
            "candidate_id": candidate_id,
            "tier": tier.value,
            "protocol_version": protocol_version,
            "observed": dict(sorted(observed.items())),
        },
        sort_keys=True,
        separators=(",", ":"),
    )
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()[:24]
    prefix = "stub::" if is_stub else "oracle::"
    return f"{prefix}{digest}"


def compute_residual_error(
    predicted: Mapping[str, float],
    observed: Mapping[str, float],
) -> float:
    """Mean relative residual between predicted and observed endpoints."""
    errors: list[float] = []
    for key, obs_val in observed.items():
        if key not in predicted:
            continue
        pred_val = predicted[key]
        denom = abs(pred_val) if abs(pred_val) > 1e-12 else 1.0
        errors.append(abs(obs_val - pred_val) / denom)
    return sum(errors) / len(errors) if errors else 0.0


# ---------------------------------------------------------------------------
# Domain stubs
# ---------------------------------------------------------------------------


class _BaseOracleStub:
    """Shared deterministic plumbing for dry-run domain oracle adapters."""

    _oracle_id: str
    _domains: frozenset[Domain]
    _tiers: frozenset[OracleTier] = frozenset(OracleTier)

    @property
    def oracle_id(self) -> str:
        return self._oracle_id

    @property
    def supported_domains(self) -> frozenset[Domain]:
        return self._domains

    @property
    def supported_tiers(self) -> frozenset[OracleTier]:
        return self._tiers

    @property
    def is_stub(self) -> bool:
        return True

    def health_check(self) -> bool:
        return True

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        raise NotImplementedError

    def verify(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
        protocol_version: str,
    ) -> OracleRunRecord:
        if spec.domain not in self._domains:
            raise ValueError(
                f"{self._oracle_id} does not support domain {spec.domain.value}"
            )
        predicted = {**candidate.metrics, **candidate.anti_metrics}
        observed, replicated = self._observe(spec, candidate, tier)
        checks = spec.objective_metrics.evaluate_all(observed)
        passed = bool(checks) and all(checks.values())
        return OracleRunRecord(
            experiment_id=f"exp-{uuid.uuid4().hex[:10]}",
            oracle_id=self._oracle_id,
            candidate_id=candidate.candidate_id,
            tier=tier,
            predicted=predicted,
            observed=observed,
            residual_error=round(compute_residual_error(predicted, observed), 4),
            passed_thresholds=passed,
            replicated=replicated,
            is_stub=self.is_stub,
            receipt_signature=make_receipt_signature(
                oracle_id=self._oracle_id,
                candidate_id=candidate.candidate_id,
                tier=tier,
                protocol_version=protocol_version,
                observed=observed,
                is_stub=self.is_stub,
            ),
            timestamp_utc=utc_now_iso(),
        )


class WetLabBioAssayOracleStub(_BaseOracleStub):
    """Stub for automated patient-derived assays, organoids, and preclinical
    rigs.

    Emits the *spec's* primary and anti-metric names (not a fixed set) so
    the observation lines up with whatever metrics the problem declared.
    Good candidates get a passing observation; weak candidates don't.
    """

    _oracle_id = "stub.bio.wetlab_v1"
    _domains = frozenset({Domain.MEDICINE})

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        guides = int(candidate.parameters.get("guide_count", 0))
        locked = bool(candidate.parameters.get("epigenetic_backup", False))
        targeted = candidate.parameters.get("lnp_targeting") == "cd4_ligand"
        strong = guides >= 3 and locked and targeted

        observed: dict[str, float] = {}
        # Fill every metric the spec declared, using the spec's own thresholds
        # so a strong candidate clears them and a weak one does not.
        for m in spec.objective_metrics.primary:
            observed[m.name] = (
                m.threshold * 1.05 if strong else m.threshold * 0.7
            )
        for a in spec.objective_metrics.anti_metrics:
            observed[a.name] = (
                a.threshold * 0.8 if strong else a.threshold * 1.1
            )
        # Carry through any candidate-reported metrics not in the spec.
        for k, v in candidate.metrics.items():
            observed.setdefault(k, v)
        return observed, bool(strong)


class LeanProofOracleStub(_BaseOracleStub):
    """Stub for deterministic formal theorem-prover kernel checks
    (e.g. Lean 4). Even the fastest admissible oracle in the stack - a
    proof kernel that runs in milliseconds - is still external to the
    engine."""

    _oracle_id = "stub.formal.lean4_kernel_v1"
    _domains = frozenset({Domain.FORMAL_MATH})

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        verified = bool(candidate.parameters.get("proof_complete", False))
        return (
            {
                "sorry_count": 0.0 if verified else 1.0,
                "kernel_check_seconds": 1.4 if verified else 0.0,
            },
            verified,
        )


class EngineeringRigOracleStub(_BaseOracleStub):
    """Stub for wind tunnels, structural fatigue rigs, and hardware-in-the-
    loop benches."""

    _oracle_id = "stub.eng.physical_rig_v1"
    _domains = frozenset({Domain.ENGINEERING})

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        margin = float(candidate.parameters.get("safety_factor", 1.0))
        return (
            {
                "fatigue_life_cycles": 120_000.0 if margin >= 1.5 else 25_000.0,
                "unit_cost_usd": float(candidate.anti_metrics.get("unit_cost_usd", 0.0)),
            },
            margin >= 1.5,
        )


class AgriFieldOracleStub(_BaseOracleStub):
    """Stub for speed-breeding chambers, hyperspectral rigs, and
    multi-season field plots."""

    _oracle_id = "stub.agri.field_plot_v1"
    _domains = frozenset({Domain.AGRICULTURE})

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        drought = bool(candidate.parameters.get("drought_trait_stack", False))
        return (
            {
                "yield_t_per_ha": 5.4 if drought else 2.1,
                "soil_organic_delta": 0.12 if drought else -0.08,
            },
            drought,
        )


class MaterialsSynthOracleStub(_BaseOracleStub):
    """Stub for robotic synthesis lines and electrochemistry cycling
    rigs."""

    _oracle_id = "stub.materials.robo_synth_v1"
    _domains = frozenset({Domain.ENERGY, Domain.MATERIALS})

    def _observe(
        self,
        spec: ProblemSpec,
        candidate: CandidateRecord,
        tier: OracleTier,
    ) -> tuple[dict[str, float], bool]:
        abundant = bool(candidate.parameters.get("earth_abundant_only", False))
        return (
            {
                "retention_after_10k_cycles": 0.91 if abundant else 0.72,
                "unit_cost_usd": float(candidate.anti_metrics.get("unit_cost_usd", 0.0)),
            },
            abundant,
        )


#: The five named domain stubs, keyed by canonical domain id.
NAMED_STUBS: dict[Domain, _BaseOracleStub] = {
    Domain.MEDICINE: WetLabBioAssayOracleStub(),
    Domain.ENGINEERING: EngineeringRigOracleStub(),
    Domain.AGRICULTURE: AgriFieldOracleStub(),
    Domain.ENERGY: MaterialsSynthOracleStub(),
    Domain.MATERIALS: MaterialsSynthOracleStub(),
    Domain.FORMAL_MATH: LeanProofOracleStub(),
}


#: Backward-compatible generic stub set (legacy API surface).
STUB_ORACLES: dict[str, _BaseOracleStub] = {
    "medicine": NAMED_STUBS[Domain.MEDICINE],
    "engineering": NAMED_STUBS[Domain.ENGINEERING],
    "agriculture": NAMED_STUBS[Domain.AGRICULTURE],
    "energy-materials": NAMED_STUBS[Domain.ENERGY],
    "software-formal-math": NAMED_STUBS[Domain.FORMAL_MATH],
}


def get_stub_oracle(domain: Domain | str) -> _BaseOracleStub:
    """Return the named stub oracle for a domain; unknown domains raise."""
    key = domain if isinstance(domain, Domain) else Domain(domain)
    if key in NAMED_STUBS:
        return NAMED_STUBS[key]
    raise LookupError(
        "no stub oracle for domain '"
        + str(domain)
        + "'; known: "
        + ", ".join(sorted(d.value for d in NAMED_STUBS.keys()))
    )


class OracleRegistry:
    """Maps (Domain, OracleTier) to external verification adapters."""

    def __init__(self, adapters: list[OracleAdapter] | None = None) -> None:
        self._adapters: list[OracleAdapter] = []
        for adapter in adapters or []:
            self.register(adapter)

    def register(self, adapter: OracleAdapter) -> None:
        self._adapters.append(adapter)

    def resolve(self, domain: Domain, tier: OracleTier) -> OracleAdapter:
        for adapter in self._adapters:
            if (
                domain in adapter.supported_domains
                and tier in adapter.supported_tiers
                and adapter.health_check()
            ):
                return adapter
        raise MissingOracleError(
            "No healthy oracle registered for domain="
            + domain.value
            + ", tier="
            + tier.value
        )


__all__ = [
    "OracleAdapter",
    "OracleRegistry",
    "MissingOracleError",
    "WetLabBioAssayOracleStub",
    "EngineeringRigOracleStub",
    "AgriFieldOracleStub",
    "MaterialsSynthOracleStub",
    "LeanProofOracleStub",
    "NAMED_STUBS",
    "STUB_ORACLES",
    "get_stub_oracle",
    "make_receipt_signature",
    "compute_residual_error",
]
