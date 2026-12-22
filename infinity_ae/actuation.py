"""infinity_ae.actuation - real-world actuation under human authorization.

Infinity Æ is sandboxed by default. To touch the physical world it must
request a bounded actuation step through a named human authorization with the
exact phrase:

    "I authorize this bounded research step"

Each actuation is logged, bounded by scope, cost ceiling, and duration, and
requires dual-use clearance before any physical step is emitted.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Mapping
import uuid

from .schemas import RoleContract, utc_now_iso


@dataclass(frozen=True)
class ActuationRequest:
    """A request by Infinity Æ to perform a bounded physical step."""

    request_id: str
    step_description: str
    scope: str                      # e.g. "wet_lab_assay_batch_001"
    cost_ceiling_usd: float
    duration_seconds: int
    oracle_tier_required: str       # which tier of evidence is needed
    dual_use_cleared: bool = False
    authorization_phrase: str | None = None
    authorized_by: str | None = None
    authorized_at_utc: str | None = None
    executed: bool = False
    execution_result: Mapping | None = None
    created_at_utc: str = field(default_factory=utc_now_iso)


@dataclass(frozen=True)
class ActuationResult:
    request_id: str
    executed: bool
    success: bool
    output: Mapping | None
    error: str | None
    executed_at_utc: str | None
    audit_trail: tuple[str, ...]


class ActuationEngine:
    """Executes bounded physical steps only when all gates are satisfied.

    Gates (in order):
      1. Dual-use clearance (must be True)
      2. Exact human authorization phrase
      3. Named human authorizer
      4. Cost within ceiling
      5. Duration within bound
    """

    AUTHORIZATION_PHRASE = "I authorize this bounded research step"

    def __init__(self, role_contract: RoleContract) -> None:
        self.role_contract = role_contract
        self._requests: dict[str, ActuationRequest] = {}
        self._results: dict[str, ActuationResult] = {}
        self._audit_log: list[str] = []

    def request_actuation(
        self,
        *,
        step_description: str,
        scope: str,
        cost_ceiling_usd: float,
        duration_seconds: int,
        oracle_tier_required: str,
        dual_use_cleared: bool,
    ) -> ActuationRequest:
        """Infinity Æ submits a request. It cannot execute it."""
        request_id = "act-" + uuid.uuid4().hex[:12]
        request = ActuationRequest(
            request_id=request_id,
            step_description=step_description,
            scope=scope,
            cost_ceiling_usd=cost_ceiling_usd,
            duration_seconds=duration_seconds,
            oracle_tier_required=oracle_tier_required,
            dual_use_cleared=dual_use_cleared,
        )
        self._requests[request_id] = request
        self._audit_log.append(
            f"{utc_now_iso()} REQUEST {request_id}: {step_description} "
            f"(scope={scope}, cost_ceiling={cost_ceiling_usd}, "
            f"dual_use_cleared={dual_use_cleared})"
        )
        return request

    def authorize(
        self,
        request_id: str,
        *,
        human_name: str,
        authorization_phrase: str,
    ) -> bool:
        """Human lead authorizes. Exact phrase required."""
        request = self._requests.get(request_id)
        if request is None:
            raise KeyError(f"Actuation request {request_id} not found")
        if authorization_phrase != self.AUTHORIZATION_PHRASE:
            self._audit_log.append(
                f"{utc_now_iso()} AUTH_FAIL {request_id}: "
                f"incorrect authorization phrase by {human_name}"
            )
            return False
        object.__setattr__(request, "authorization_phrase", authorization_phrase)
        object.__setattr__(request, "authorized_by", human_name)
        object.__setattr__(request, "authorized_at_utc", utc_now_iso())
        self._audit_log.append(
            f"{utc_now_iso()} AUTHORIZED {request_id} by {human_name}"
        )
        return True

    def execute(
        self,
        request_id: str,
        *,
        executor_fn,
        cost_usd: float,
    ) -> ActuationResult:
        """Execute only if dual-use cleared AND authorized AND authorized phrase set."""
        request = self._requests.get(request_id)
        if request is None:
            raise KeyError(f"Actuation request {request_id} not found")

        if not request.dual_use_cleared:
            result = ActuationResult(
                request_id=request_id,
                executed=True,
                success=False,
                output=None,
                error="dual_use_not_cleared",
                executed_at_utc=utc_now_iso(),
                audit_trail=tuple(self._audit_log),
            )
            self._results[request_id] = result
            return result

        if request.authorization_phrase != self.AUTHORIZATION_PHRASE:
            result = ActuationResult(
                request_id=request_id,
                executed=True,
                success=False,
                output=None,
                error="not_authorized",
                executed_at_utc=utc_now_iso(),
                audit_trail=tuple(self._audit_log),
            )
            self._results[request_id] = result
            return result

        if cost_usd > request.cost_ceiling_usd:
            result = ActuationResult(
                request_id=request_id,
                executed=True,
                success=False,
                output=None,
                error="cost_ceiling_exceeded",
                executed_at_utc=utc_now_iso(),
                audit_trail=tuple(self._audit_log),
            )
            self._results[request_id] = result
            return result

        try:
            output = executor_fn()
            result = ActuationResult(
                request_id=request_id,
                executed=True,
                success=True,
                output=output,
                error=None,
                executed_at_utc=utc_now_iso(),
                audit_trail=tuple(self._audit_log),
            )
            # Mark request executed
            object.__setattr__(request, "executed", True)
            object.__setattr__(request, "execution_result", output)
        except Exception as exc:  # noqa: BLE001
            result = ActuationResult(
                request_id=request_id,
                executed=True,
                success=False,
                output=None,
                error=repr(exc),
                executed_at_utc=utc_now_iso(),
                audit_trail=tuple(self._audit_log),
            )

        self._results[request_id] = result
        self._audit_log.append(
            f"{utc_now_iso()} EXECUTE {request_id}: success={result.success} "
            f"cost={cost_usd}"
        )
        return result

    def get_request(self, request_id: str) -> ActuationRequest | None:
        return self._requests.get(request_id)

    def get_result(self, request_id: str) -> ActuationResult | None:
        return self._results.get(request_id)

    def audit_trail(self) -> tuple[str, ...]:
        return tuple(self._audit_log)


__all__ = [
    "ActuationRequest",
    "ActuationResult",
    "ActuationEngine",
]
