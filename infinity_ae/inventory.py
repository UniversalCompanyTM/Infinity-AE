"""infinity_ae.inventory - catalog of available resources.

Infinity Æ needs to know what exists before it can plan a bounded physical
step: labs, assay rigs, compute clusters, theorem provers, materials,
synthesis lines, field sites, and human experts. Each resource carries
capacity, cost rate, availability, and dual-use classification.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import uuid


@dataclass(frozen=True)
class Resource:
    """A single available resource in the ecosystem."""

    resource_id: str
    name: str
    resource_type: str              # "wet_lab", "compute_cluster", "lean_prover",
                                    # "synthesis_line", "field_site", "expert"
    domain: tuple[str, ...]         # domains it serves
    capacity_units: float           # batches per cycle, or concurrent users
    cost_per_unit_usd: float
    availability: Mapping[str, float]  # day_of_week -> fraction 0..1
    dual_use_classification: str    # "open", "restricted", "top_secret"
    location: str | None = None
    contact: str | None = None
    notes: str = ""
    created_at_utc: str = field(default_factory=lambda: __import__(
        "datetime", fromlist=["datetime"]
    ).datetime.now(__import__("datetime", fromlist=["timezone"]).timezone.utc).isoformat())


@dataclass(frozen=True)
class ResourceAllocation:
    resource_id: str
    allocated_units: float
    cycle_index: int
    purpose: str
    authorized_by: str | None = None


class ResourceInventory:
    """Tracks what resources exist, their availability, and current
    allocations. Infinity Æ queries this before requesting actuation."""

    def __init__(self) -> None:
        self._resources: dict[str, Resource] = {}
        self._allocations: list[ResourceAllocation] = []

    def register(self, resource: Resource) -> None:
        self._resources[resource.resource_id] = resource

    def get(self, resource_id: str) -> Resource | None:
        return self._resources.get(resource_id)

    def list_for_domain(self, domain: str) -> tuple[Resource, ...]:
        return tuple(
            r for r in self._resources.values() if domain in r.domain
        )

    def list_top_secret(self) -> tuple[Resource, ...]:
        return tuple(
            r for r in self._resources.values()
            if r.dual_use_classification == "top_secret"
        )

    def available_capacity(
        self, resource_id: str, day_of_week: str
    ) -> float | None:
        resource = self._resources.get(resource_id)
        if resource is None:
            return None
        base = (
            resource.capacity_units
            * resource.availability.get(day_of_week, 0.0)
        )
        used = sum(
            a.allocated_units
            for a in self._allocations
            if a.resource_id == resource_id
        )
        return max(0.0, base - used)

    def allocate(
        self,
        *,
        resource_id: str,
        units: float,
        cycle_index: int,
        purpose: str,
        authorized_by: str | None = None,
    ) -> bool:
        resource = self._resources.get(resource_id)
        if resource is None:
            return False
        available = self.available_capacity(resource_id, "any")
        if available is None or available < units:
            return False
        allocation = ResourceAllocation(
            resource_id=resource_id,
            allocated_units=units,
            cycle_index=cycle_index,
            purpose=purpose,
            authorized_by=authorized_by,
        )
        self._allocations.append(allocation)
        return True

    def all_resources(self) -> tuple[Resource, ...]:
        return tuple(self._resources.values())


__all__ = [
    "Resource",
    "ResourceAllocation",
    "ResourceInventory",
]
