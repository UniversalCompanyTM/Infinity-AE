"""infinity_ae.instruments - Infinity Æ's body of digital I/O devices.

This is what turns Æ from a mind that *predicts* into a system that
*checks*. Æ has access to a fleet of digital instruments — a microscope
in the lab, a document scanner, a 3D micro-printer, a mass spectrometer,
a flow cytometer, a GPU compute node, and so on — across every field it
works in.

The core operation is the **sim-to-real bridge**: Æ simulates that "this
compound should bind to the target at ~3.4 log10 reduction at 60×
magnification," then it *drives* a digital microscope to capture the
actual sample, ingests the observation, and computes the residual between
the simulation prediction and the instrument reading. The bridge is the
moment where in-silico work meets the world.

Honesty invariant (inherited from the oracle layer):

* **Emulated** instruments (dry-run, no hardware) sign observations with
  `is_emulated=True` and the bridge caps the resulting tier at
  `stress_tested` — exactly like a stub oracle.
* **Real** instruments, wired through an `InstrumentAdapter`, produce
  `is_emulated=False` observations that *can* promote a candidate to
  `oracle_verified` / `field_proven` — but only when the observation is
  replicated and the dual-use gate is cleared.

Æ never fabricates a device reading. If the hardware is absent, it says
so and pivots to probe design, the same as the missing-oracle route.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from typing import Any, Mapping, Protocol, runtime_checkable
import json
import uuid

from .oracles import MissingOracleError
from .schemas import (
    CandidateRecord,
    Domain,
    OracleRunRecord,
    OracleTier,
    to_plain,
)
from .oracles import make_receipt_signature, compute_residual_error


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Instrument model
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class CommandGrammar:
    """The command a device understands: its type, required params, and
    the measurement keys it reports back."""

    command_type: str
    required_params: tuple[str, ...]
    result_schema: tuple[str, ...]   # measurement keys the instrument reports
    unit_notes: str = ""


@dataclass(frozen=True)
class DigitalInstrument:
    """One device Æ can drive. `emulated=True` means no hardware is wired;
    Æ can still plan the capture, and the observation is a dry-run
    surrogate (capped at stress_tested)."""

    instrument_id: str
    name: str
    instrument_type: str            # "digital_microscope" | "scanner" | "printer" | ...
    domain: Domain
    grammar: CommandGrammar
    measurement_uncertainty: float  # 0..1, higher = less trustworthy
    calibration_status: str         # "calibrated" | "stale" | "uncalibrated"
    dual_use_classification: str    # "open" | "restricted" | "top_secret"
    location: str | None = None
    emulated: bool = True


@dataclass(frozen=True)
class InstrumentCommand:
    """A request Æ makes to a device. Execution requires human authorization
    for restricted / top_secret instruments (see `InstrumentFleet.execute`)."""

    command_id: str
    instrument_id: str
    command_type: str
    parameters: Mapping[str, Any]
    purpose: str                    # why Æ is driving this device
    authorized_by: str | None = None
    dual_use_cleared: bool = False
    created_at_utc: str = field(default_factory=_utc_now_iso)


@dataclass(frozen=True)
class InstrumentObservation:
    """A structured reading from a device. `is_emulated=True` means the
    reading is a dry-run surrogate; `is_emulated=False` means a real
    adapter produced it."""

    observation_id: str
    instrument_id: str
    command_id: str
    sample_id: str
    measurements: Mapping[str, float]
    image_ref: str | None
    residual_error: float
    replicated: bool
    is_emulated: bool
    timestamp_utc: str = field(default_factory=_utc_now_iso)


# ---------------------------------------------------------------------------
# Real device adapter protocol
# ---------------------------------------------------------------------------


@runtime_checkable
class InstrumentAdapter(Protocol):
    """A real, connected device. Æ drafts the command; the adapter is the
    only thing that can physically execute it and return a genuine reading."""

    @property
    def instrument_id(self) -> str: ...

    def health_check(self) -> bool: ...

    def send(self, command: InstrumentCommand) -> InstrumentObservation: ...


# ---------------------------------------------------------------------------
# Built-in emulated fleet (demonstrable out of the box)
# ---------------------------------------------------------------------------


INSTRUMENT_CATALOG: tuple[DigitalInstrument, ...] = (
    DigitalInstrument(
        instrument_id="instr.microscope.cd4",
        name="Digital Phase-Contrast Microscope (CD4 latent-cell chamber)",
        instrument_type="digital_microscope",
        domain=Domain.MEDICINE,
        grammar=CommandGrammar(
            command_type="capture_sample_image",
            required_params=("magnification", "focus_um", "region", "sample_id"),
            result_schema=(
                "provirus_reduction_log10",
                "cell_count",
                "binding_affinity_nM",
                "off_target_stain_ratio",
            ),
            unit_notes="log10 provirus reduction; 10^-9 M affinity",
        ),
        measurement_uncertainty=0.12,
        calibration_status="calibrated",
        dual_use_classification="restricted",
        location="Lab A, microscope 3",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.scanner.slide",
        name="Whole-Slide Image Scanner (40× pathology)",
        instrument_type="scanner",
        domain=Domain.MEDICINE,
        grammar=CommandGrammar(
            command_type="scan_slide",
            required_params=("slide_id", "magnification", "roi"),
            result_schema=("tissue_penetration", "cellular_uptake_pct", "artifact_score"),
        ),
        measurement_uncertainty=0.10,
        calibration_status="calibrated",
        dual_use_classification="restricted",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.printer.micro",
        name="3D Micro-Print Fabricator (candidate dosing device)",
        instrument_type="printer",
        domain=Domain.MEDICINE,
        grammar=CommandGrammar(
            command_type="print_device",
            required_params=("design_id", "material_class", "feature_um"),
            result_schema=("feature_fidelity_pct", "print_defect_count"),
        ),
        measurement_uncertainty=0.15,
        calibration_status="calibrated",
        dual_use_classification="open",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.spec.mass",
        name="Mass Spectrometer (compound identity & purity)",
        instrument_type="mass_spectrometer",
        domain=Domain.MATERIALS,
        grammar=CommandGrammar(
            command_type="run_ms_spectrum",
            required_params=("compound_id", "ionization", "scan_range"),
            result_schema=("purity_pct", "molecular_weight", "retention_time_s"),
        ),
        measurement_uncertainty=0.08,
        calibration_status="calibrated",
        dual_use_classification="open",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.flow.cyt",
        name="Flow Cytometer (cell-surface marker quantification)",
        instrument_type="flow_cytometer",
        domain=Domain.MEDICINE,
        grammar=CommandGrammar(
            command_type="run_flow_cytometry",
            required_params=("sample_id", "fluorophore_channel", "cell_count"),
            result_schema=("cd4_pct", "latent_marker_pct", "viability_pct"),
        ),
        measurement_uncertainty=0.09,
        calibration_status="calibrated",
        dual_use_classification="restricted",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.rig.fatigue",
        name="Fatigue Test Rig (cyclic load / life)",
        instrument_type="fatigue_rig",
        domain=Domain.ENGINEERING,
        grammar=CommandGrammar(
            command_type="run_fatigue_test",
            required_params=("specimen_id", "load_factor", "cycle_count"),
            result_schema=("fatigue_life_cycles", "safety_factor", "unit_cost_usd"),
        ),
        measurement_uncertainty=0.11,
        calibration_status="calibrated",
        dual_use_classification="open",
        emulated=True,
    ),
    DigitalInstrument(
        instrument_id="instr.gpu.compute",
        name="GPU Compute Node (tier-3 simulation shard)",
        instrument_type="gpu_compute",
        domain=Domain.FORMAL_MATH,
        grammar=CommandGrammar(
            command_type="run_sim_shard",
            required_params=("model_name", "population_n", "seed"),
            result_schema=("kernel_check_seconds", "sorry_count", "memory_peak_gb"),
        ),
        measurement_uncertainty=0.0,
        calibration_status="calibrated",
        dual_use_classification="open",
        emulated=True,
    ),
)


def _deterministic_emulated_observation(
    instrument: DigitalInstrument,
    command: InstrumentCommand,
) -> InstrumentObservation:
    """Produce a *deterministic* dry-run reading for an emulated instrument.

    The values are a fixed function of the command parameters, so a dry-run
    is reproducible — but it is still clearly marked `is_emulated=True` and
    can never promote a confidence tier past `stress_tested`.
    """
    base = float(command.parameters.get("sample_id", "s").__hash__() % 1000) / 1000.0
    measurements: dict[str, float] = {}
    for key in instrument.grammar.result_schema:
        # A stable, param-driven surrogate so repeated dry-runs agree.
        seed_val = abs(hash((key, str(command.parameters.get(key, ""))))) % 1000 / 1000.0
        measurements[key] = round((base + seed_val) / 2.0, 4)
    measurements["_emulated"] = 1.0
    observed = to_plain(measurements)
    residual = round(instrument.measurement_uncertainty, 4)
    return InstrumentObservation(
        observation_id=f"obs-{uuid.uuid4().hex[:10]}",
        instrument_id=instrument.instrument_id,
        command_id=command.command_id,
        sample_id=str(command.parameters.get("sample_id", "unknown")),
        measurements=observed,
        image_ref=f"emulated://{instrument.instrument_id}/{command.command_id}.png",
        residual_error=residual,
        replicated=False,
        is_emulated=True,
    )


# ---------------------------------------------------------------------------
# The fleet: catalog + execution + safety gate
# ---------------------------------------------------------------------------


class InstrumentFleet:
    """The set of instruments Æ can reach. Real devices are wired in via
    `register_adapter`; un-wired devices stay emulated and honest about it."""

    def __init__(self, instruments: tuple[DigitalInstrument, ...] | None = None) -> None:
        self._instruments: dict[str, DigitalInstrument] = {
            i.instrument_id: i for i in (instruments or INSTRUMENT_CATALOG)
        }
        self._adapters: dict[str, InstrumentAdapter] = {}
        self._audit: list[str] = []

    def instrument(self, instrument_id: str) -> DigitalInstrument | None:
        return self._instruments.get(instrument_id)

    def list_instruments(self, domain: Domain | None = None) -> tuple[DigitalInstrument, ...]:
        items = list(self._instruments.values())
        if domain is not None:
            items = [i for i in items if i.domain == domain]
        return tuple(items)

    def register_adapter(self, instrument_id: str, adapter: InstrumentAdapter) -> None:
        """Wire a real device into the fleet. Until then the instrument is
        emulated and its observations cap at stress_tested."""
        if instrument_id not in self._instruments:
            raise KeyError(f"Instrument {instrument_id} not in fleet catalog")
        self._adapters[instrument_id] = adapter

    def is_connected(self, instrument_id: str) -> bool:
        return instrument_id in self._adapters

    def validate_command(self, instrument_id: str, command_type: str, params: Mapping[str, Any]) -> None:
        """Check the command matches the instrument's grammar. Raises on mismatch."""
        instrument = self._instruments.get(instrument_id)
        if instrument is None:
            raise KeyError(f"Instrument {instrument_id} not in fleet")
        if instrument.grammar.command_type != command_type:
            raise ValueError(
                f"{instrument_id} does not accept command type '{command_type}'; "
                f"it accepts '{instrument.grammar.command_type}'."
            )
        missing = [p for p in instrument.grammar.required_params if p not in params]
        if missing:
            raise ValueError(
                f"command missing required param(s) for {instrument_id}: {', '.join(missing)}"
            )

    def plan_capture(
        self,
        *,
        instrument_id: str,
        command_type: str,
        parameters: Mapping[str, Any],
        purpose: str,
    ) -> InstrumentCommand:
        """Draft a device command. This is Æ *planning* the capture; it does
        not execute anything yet."""
        self.validate_command(instrument_id, command_type, parameters)
        return InstrumentCommand(
            command_id=f"cmd-{uuid.uuid4().hex[:10]}",
            instrument_id=instrument_id,
            command_type=command_type,
            parameters=dict(parameters),
            purpose=purpose,
        )

    def execute(
        self,
        command: InstrumentCommand,
        *,
        authorized_by: str | None = None,
        dual_use_cleared: bool = False,
    ) -> InstrumentObservation:
        """Drive the device. Restricted / top_secret instruments require a
        named human authorizer and dual-use clearance; open instruments may
        be executed by Æ directly."""
        instrument = self._instruments.get(command.instrument_id)
        if instrument is None:
            raise KeyError(f"Instrument {command.instrument_id} not in fleet")

        needs_authorization = instrument.dual_use_classification != "open"
        if needs_authorization and not (dual_use_cleared and authorized_by):
            self._audit.append(
                f"{_utc_now_iso()} EXECUTE_BLOCKED {command.command_id}: "
                f"{instrument.dual_use_classification} instrument requires human "
                f"authorization + dual-use clearance"
            )
            raise PermissionError(
                f"Instrument {command.instrument_id} is "
                f"{instrument.dual_use_classification}; it cannot be driven without "
                f"a named authorizer and dual-use clearance."
            )

        adapter = self._adapters.get(instrument.instrument_id)
        if adapter is not None:
            observation = adapter.send(command)
            # Real adapters are the only source of non-emulated readings.
            if observation.is_emulated:
                raise ValueError(
                    "Real adapter returned an emulated observation; "
                    "refusing to mark hardware reading as dry-run."
                )
        else:
            observation = _deterministic_emulated_observation(instrument, command)

        self._audit.append(
            f"{_utc_now_iso()} EXECUTE {command.command_id}: "
            f"{instrument.instrument_id} "
            f"(connected={adapter is not None}, emulated={observation.is_emulated})"
        )
        return observation

    def audit(self) -> tuple[str, ...]:
        return tuple(self._audit)


# ---------------------------------------------------------------------------
# The sim -> real bridge
# ---------------------------------------------------------------------------


class SimulationInstrumentBridge:
    """The heart of the I/O layer: takes a simulation prediction (a
    `CandidateRecord`'s metrics) and a real instrument observation, computes
    the residual, and folds the result into the evidence ledger as an
    `OracleRunRecord`.

    This is exactly "a drug reacts under the microscope": Æ predicted a
    binding value in silico, the microscope measured it in reality, and the
    bridge quantifies how close the two are.
    """

    def __init__(self, fleet: InstrumentFleet | None = None) -> None:
        self.fleet = fleet or InstrumentFleet()
        self._bridge_records: dict[str, OracleRunRecord] = {}

    def predict_from_candidate(self, candidate: CandidateRecord) -> Mapping[str, float]:
        """The simulation's forecast: the candidate's own predicted metrics."""
        return dict(candidate.metrics)

    def design_probe(
        self,
        candidate: CandidateRecord,
        instrument_id: str,
        purpose: str,
        param_overrides: Mapping[str, Any] | None = None,
    ) -> InstrumentCommand:
        """Pick the instrument that can observe what the candidate predicts,
        and draft the capture command.

        Required grammar params are filled: `*_id`-style params map to the
        candidate id; magnification / focus / region defaults are supplied
        so the command is always valid. Callers can override any param.
        """
        instrument = self.fleet.instrument(instrument_id)
        if instrument is None:
            raise KeyError(f"Instrument {instrument_id} not in fleet")
        overrides = dict(param_overrides or {})
        params: dict[str, Any] = {}
        for p in instrument.grammar.required_params:
            if p in overrides:
                params[p] = overrides[p]
            elif p.endswith("_id"):
                params[p] = candidate.candidate_id
            elif p in ("magnification",):
                params[p] = 60
            elif p in ("focus_um",):
                params[p] = 10
            elif p in ("region", "roi", "scan_range"):
                params[p] = "primary"
            else:
                params[p] = candidate.parameters.get(p, candidate.candidate_id)
        return self.fleet.plan_capture(
            instrument_id=instrument_id,
            command_type=instrument.grammar.command_type,
            parameters=params,
            purpose=purpose or "Bridge simulation prediction to instrument measurement",
        )

    def observe(
        self,
        candidate: CandidateRecord,
        instrument_id: str,
        purpose: str = "",
        *,
        authorized_by: str | None = None,
        dual_use_cleared: bool = False,
    ) -> InstrumentObservation:
        """Design the probe, drive the instrument, return the reading."""
        command = self.design_probe(candidate, instrument_id, purpose)
        return self.fleet.execute(
            command,
            authorized_by=authorized_by,
            dual_use_cleared=dual_use_cleared,
        )

    def bridge(
        self,
        candidate: CandidateRecord,
        observation: InstrumentObservation,
        *,
        tier: OracleTier = OracleTier.TIER_2,
        protocol_version: str = "instr-bridge-v1",
        passed_thresholds: bool = True,
    ) -> OracleRunRecord:
        """Fold a prediction + a real observation into an evidence record.

        A *real* (non-emulated) instrument reading is oracle-quality and may
        promote the candidate to `oracle_verified`. An *emulated* reading is
        capped at `stress_tested` — the same honesty boundary as a stub.
        """
        predicted = self.predict_from_candidate(candidate)
        # Keep only the keys the instrument actually reported, so the residual
        # is a like-for-like comparison.
        comparable = {k: predicted[k] for k in observation.measurements if k in predicted}
        observed = {k: v for k, v in observation.measurements.items() if k in predicted}
        residual = compute_residual_error(comparable, observed) if observed else observation.residual_error

        record = OracleRunRecord(
            experiment_id=f"bridge-{uuid.uuid4().hex[:10]}",
            oracle_id=f"instrument.{observation.instrument_id}",
            candidate_id=candidate.candidate_id,
            tier=tier,
            predicted=to_plain(predicted),
            observed=to_plain(observation.measurements),
            residual_error=round(residual, 4),
            passed_thresholds=passed_thresholds,
            replicated=observation.replicated,
            is_stub=observation.is_emulated,  # emulated instrument == stub-quality evidence
            receipt_signature=make_receipt_signature(
                oracle_id=f"instrument.{observation.instrument_id}",
                candidate_id=candidate.candidate_id,
                tier=tier,
                protocol_version=protocol_version,
                observed=to_plain(observed),
                is_stub=observation.is_emulated,
            ),
            timestamp_utc=_utc_now_iso(),
        )
        self._bridge_records[record.experiment_id] = record
        return record

    def can_promote(self, observation: InstrumentObservation) -> bool:
        """Only a real, replicated, non-emulated reading can lift a tier."""
        return (not observation.is_emulated) and observation.replicated

    def all_bridge_records(self) -> tuple[OracleRunRecord, ...]:
        return tuple(self._bridge_records.values())


__all__ = [
    "CommandGrammar",
    "DigitalInstrument",
    "InstrumentCommand",
    "InstrumentObservation",
    "InstrumentAdapter",
    "InstrumentFleet",
    "SimulationInstrumentBridge",
    "INSTRUMENT_CATALOG",
]
