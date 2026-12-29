"""infinity_ae.matter_bridge - digital-to-physical interface (Tron: Ares inspired).

Inspired by Tron: Ares' concept of bridging the digital and physical —
Julian Dilinger and Eve Kim creating real matter by printing. Infinity Æ
does *not* print matter, create physical objects, or actuate hardware.
What it *does* do is translate a verified digital design into a structured
manufacturing instruction set that a human can take to a real fabricator.

This is an *interface*, not a printer. Æ writes the plan; a human (or a
partner lab) executes it. Every instruction carries the design's evidence
provenance so the fabricator knows exactly what was simulated, falsified,
and verified — and at what confidence tier.

Honesty invariant:
* A design can only reach the bridge if it passed Verify (external oracle
  or kernel proof) and cleared the dual-use gate.
* The bridge never claims the printed object will work in the real world;
  it only records that the digital design survived Æ's internal gates.
* Physical fabrication remains a human/partner responsibility.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping, Any
import uuid


def _utc_now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


EXACT_PHRASE = "I authorize this bounded research step"


@dataclass(frozen=True)
class ManufacturingInstruction:
    """One structured instruction a human fabricator can follow."""

    instruction_id: str
    design_id: str
    design_confidence_tier: str        # speculative / simulated / ... / field_proven
    dual_use_cleared: bool             # must be True to emit
    oracle_verified: bool              # must be True to emit
    materials: tuple[str, ...]
    steps: tuple[str, ...]
    quality_checks: tuple[str, ...]
    failure_modes_to_watch: tuple[str, ...]
    evidence_provenance: Mapping[str, Any]
    authorized_by: str | None = None
    authorization_phrase: str | None = None
    emitted: bool = False
    emitted_at_utc: str | None = None


@dataclass(frozen=True)
class BridgeRecord:
    """A completed bridge emission, permanently logged."""

    record_id: str
    design_id: str
    instruction_id: str
    emitted: bool
    authorized_by: str | None
    tier_at_emission: str
    timestamp_utc: str = field(default_factory=_utc_now_iso)


class MatterBridge:
    """Translates a verified digital design into a manufacturing
    instruction set. Does not print, fabricate, or actuate anything."""

    def __init__(self) -> None:
        self._records: dict[str, BridgeRecord] = {}
        self._instructions: dict[str, ManufacturingInstruction] = {}
        self._audit: list[str] = []

    def prepare_instruction(
        self,
        *,
        design_id: str,
        confidence_tier: str,
        dual_use_cleared: bool,
        oracle_verified: bool,
        materials: tuple[str, ...],
        steps: tuple[str, ...],
        quality_checks: tuple[str, ...],
        failure_modes: tuple[str, ...],
        evidence_provenance: Mapping[str, Any],
    ) -> ManufacturingInstruction:
        """Draft an instruction. Gate checks:
        - must be oracle_verified (external oracle or kernel proof)
        - must be dual_use_cleared
        If either fails, the instruction is drafted but marked blocked.
        """
        instruction_id = f"instr-{uuid.uuid4().hex[:10]}"
        blocked = not (dual_use_cleared and oracle_verified)
        instruction = ManufacturingInstruction(
            instruction_id=instruction_id,
            design_id=design_id,
            design_confidence_tier=confidence_tier,
            dual_use_cleared=dual_use_cleared,
            oracle_verified=oracle_verified,
            materials=materials,
            steps=steps,
            quality_checks=quality_checks,
            failure_modes_to_watch=failure_modes,
            evidence_provenance=dict(evidence_provenance),
        )
        self._instructions[instruction_id] = instruction
        self._audit.append(
            f"{_utc_now_iso()} PREPARE {instruction_id}: design={design_id} "
            f"blocked={blocked} dual_use={dual_use_cleared} "
            f"oracle_verified={oracle_verified}"
        )
        return instruction

    def emit(
        self,
        instruction_id: str,
        *,
        authorized_by: str,
        authorization_phrase: str,
    ) -> ManufacturingInstruction:
        """Authorize and release the instruction to a human fabricator.
        Requires the exact phrase and a gate-cleared instruction."""
        instruction = self._instructions.get(instruction_id)
        if instruction is None:
            raise KeyError(f"Unknown instruction: {instruction_id}")
        if authorization_phrase != EXACT_PHRASE:
            self._audit.append(
                f"{_utc_now_iso()} EMIT_FAIL {instruction_id}: phrase mismatch"
            )
            raise PermissionError("Authorization phrase mismatch")
        if not (instruction.dual_use_cleared and instruction.oracle_verified):
            raise PermissionError(
                "Instruction not gate-cleared: cannot emit to physical domain"
            )
        object.__setattr__(instruction, "emitted", True)
        object.__setattr__(instruction, "authorized_by", authorized_by)
        object.__setattr__(
            instruction, "authorization_phrase", authorization_phrase
        )
        record = BridgeRecord(
            record_id=f"bridge-{uuid.uuid4().hex[:10]}",
            design_id=instruction.design_id,
            instruction_id=instruction_id,
            emitted=True,
            authorized_by=authorized_by,
            tier_at_emission=instruction.design_confidence_tier,
        )
        self._records[record.record_id] = record
        self._audit.append(
            f"{_utc_now_iso()} EMIT {instruction_id} by {authorized_by} "
            f"(tier={instruction.design_confidence_tier})"
        )
        return instruction

    def get_instruction(self, instruction_id: str) -> ManufacturingInstruction | None:
        return self._instructions.get(instruction_id)

    def get_record(self, record_id: str) -> BridgeRecord | None:
        return self._records.get(record_id)

    def all_records(self) -> tuple[BridgeRecord, ...]:
        return tuple(self._records.values())

    def audit_log(self) -> tuple[str, ...]:
        return tuple(self._audit)


__all__ = [
    "ManufacturingInstruction",
    "BridgeRecord",
    "MatterBridge",
    "EXACT_PHRASE",
]
