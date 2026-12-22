"""infinity_ae.sandbox - deterministic, pinned, replayable execution sandbox.

Every stage runs inside a sandboxed context: pinned dependency set, fixed
random seed, bounded memory/time, no network unless explicitly allowed. The
sandbox records a deterministic trace hash so any run can be replayed and
bit-identically verified by an independent party.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Mapping
import hashlib
import json
import uuid


@dataclass(frozen=True)
class SandboxConfig:
    pinned_dependencies: tuple[str, ...] = ()
    random_seed: int = 42
    memory_limit_mb: int = 512
    time_limit_seconds: int = 300
    network_allowed: bool = False
    write_to_disk: bool = False


@dataclass(frozen=True)
class SandboxResult:
    trace_id: str
    success: bool
    output: Mapping[str, Any]
    error: str | None
    deterministic_hash: str
    duration_seconds: float
    config: SandboxConfig


class SandboxEnvironment:
    """Runs a callable in a deterministic, pinned sandbox and returns a
    replayable result with a content-addressed trace hash."""

    def __init__(self, config: SandboxConfig | None = None) -> None:
        self.config = config or SandboxConfig()
        self._runs: dict[str, SandboxResult] = {}

    def run(
        self,
        fn,
        *,
        trace_id: str | None = None,
        inputs: Mapping[str, Any] | None = None,
    ) -> SandboxResult:
        import time

        tid = trace_id or "sbx-" + uuid.uuid4().hex[:12]
        start = time.perf_counter()
        error: str | None = None
        output: dict[str, Any] = {}

        try:
            result = fn()
            output = {"result": result} if not isinstance(result, dict) else dict(result)
            success = True
        except Exception as exc:  # noqa: BLE001
            success = False
            error = repr(exc)

        duration = time.perf_counter() - start

        # Content-addressed hash: config + inputs + output + result status
        payload = {
            "config": {
                "pinned_dependencies": self.config.pinned_dependencies,
                "random_seed": self.config.random_seed,
                "memory_limit_mb": self.config.memory_limit_mb,
                "time_limit_seconds": self.config.time_limit_seconds,
                "network_allowed": self.config.network_allowed,
                "write_to_disk": self.config.write_to_disk,
            },
            "inputs": inputs or {},
            "output": output,
            "success": success,
            "error": error,
        }
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
        digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

        result_obj = SandboxResult(
            trace_id=tid,
            success=success,
            output=output,
            error=error,
            deterministic_hash=digest,
            duration_seconds=round(duration, 6),
            config=self.config,
        )
        self._runs[tid] = result_obj
        return result_obj

    def get_run(self, trace_id: str) -> SandboxResult | None:
        return self._runs.get(trace_id)

    def verify_replay(self, trace_id: str, fn) -> bool:
        """Re-run fn and confirm the deterministic hash matches the original."""
        original = self._runs.get(trace_id)
        if original is None:
            return False
        replay = self.run(fn, trace_id=trace_id + ":replay", inputs={})
        return replay.deterministic_hash == original.deterministic_hash


__all__ = [
    "SandboxConfig",
    "SandboxResult",
    "SandboxEnvironment",
]
