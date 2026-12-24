"""infinity_ae.ae_coordination - multi-Æ coordination primitives.

When several Æ instances work in parallel on the same lab/compute pool,
they need three things: a shared view of *negative data* (so one instance
never re-tries a candidate another has already killed), *resource
arbitration* (so two Æs don't book the same rig at the same time), and a
*cross-domain claim graph* (so a falsified assumption in one domain can
flag dependent claims in another).

  - SharedNegativeLedger : read-only merged view of multiple append-only archives
  - ResourceArbiter      : deterministic grant/release arbitration
  - CrossDomainClaimGraph: extends ClaimGraph with cross-domain edges
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Mapping
import uuid

from .claim_graph import AssumptionEdge, ClaimGraph, ClaimNode
from .schemas import Domain, NegativeArchiveEntry, utc_now_iso


@dataclass(frozen=True)
class CrossDomainLink:
    """A directed edge between two claims, possibly in different domains."""

    link_id: str
    claim_id_a: str
    claim_id_b: str
    connection: str               # human-readable description of the link
    strength: float               # 0..1, how load-bearing the link is
    created_at_utc: str


class SharedNegativeLedger:
    """Read-only merged view of multiple append-only negative archives.

    Each registered archive is identified by a name.  The ledger never
    mutates an archive - it only exposes the union of all entries.
    """

    def __init__(self) -> None:
        self._archives: dict[str, tuple[Any, ...]] = {}

    def add_archive(self, archive_name: str, entries: tuple[Any, ...]) -> None:
        """Register (or replace) a named archive.

        *entries* is a tuple of `NegativeArchiveEntry` objects (or plain
        dicts that carry `candidate_id` and `entry_id` keys).
        """
        self._archives[archive_name] = tuple(entries)

    def all_entries(self) -> tuple[Any, ...]:
        """Merged entries from all registered archives, in registration order."""
        merged: list[Any] = []
        for entries in self._archives.values():
            merged.extend(entries)
        return tuple(merged)

    def killed_ids(self) -> frozenset[str]:
        """Union of all killed candidate IDs across every archive."""
        killed: set[str] = set()
        for entry in self.all_entries():
            cid = entry.candidate_id if hasattr(entry, "candidate_id") else entry.get("candidate_id")
            if cid:
                killed.add(cid)
        return frozenset(killed)

    def verify_all(self) -> dict[str, bool]:
        """Integrity check per archive.

        If an archive entry is a `NegativeArchiveEntry` (with hash fields),
        each entry's `entry_hash` is re-verified against its `prev_hash`
        chain.  Plain-dict archives are treated as structurally valid.
        Returns a mapping of archive_name -> bool.
        """
        result: dict[str, bool] = {}
        for name, entries in self._archives.items():
            if not entries:
                result[name] = True
                continue
            if isinstance(entries[0], NegativeArchiveEntry):
                # Walk the hash chain
                expected_prev = "GENESIS"
                valid = True
                for entry in entries:
                    if entry.prev_hash != expected_prev:
                        valid = False
                        break
                    expected_prev = entry.entry_hash
                result[name] = valid
            else:
                # Plain-dict archives: structural check only
                result[name] = all(
                    "candidate_id" in e or "entry_id" in e
                    for e in entries
                    if isinstance(e, dict)
                )
        return result

    def archive_names(self) -> tuple[str, ...]:
        return tuple(self._archives.keys())


class ResourceArbiter:
    """Deterministic arbitration for shared lab/compute resources.

    When two Æ instances request the same resource, the one with the
    highest priority gets it; ties break on earlier request order.
    All decisions are logged in an append-only arbitration log.
    """

    def __init__(self) -> None:
        # resource_id -> list of pending requests (ae_id, priority, purpose, order)
        self._pending: dict[str, list[tuple[str, float, str, int]]] = {}
        # resource_id -> ae_id currently holding the resource
        self._held: dict[str, str] = {}
        # log of decisions
        self._log: list[str] = []
        self._order_counter: int = 0

    def request(
        self,
        resource_id: str,
        ae_id: str,
        priority: float,
        purpose: str,
    ) -> bool:
        """Grant the resource if it's free and this request has the
        highest priority among all pending requests for it.

        Returns True if granted, False if another request has higher
        priority (or the same priority and was queued earlier).
        """
        self._order_counter += 1
        queue = self._pending.setdefault(resource_id, [])

        # If the resource is currently held, enqueue the request
        if resource_id in self._held:
            queue.append((ae_id, priority, purpose, self._order_counter))
            self._log.append(
                f"{utc_now_iso()} QUEUE {ae_id} -> {resource_id} "
                f"(priority={priority}, purpose={purpose})"
            )
            return False

        # Resource is free: add to pending and arbitrate
        queue.append((ae_id, priority, purpose, self._order_counter))
        # Highest priority wins; ties break on order (earlier wins)
        queue.sort(key=lambda q: (-q[1], q[3]))

        if queue and queue[0][0] == ae_id:
            self._held[resource_id] = ae_id
            self._log.append(
                f"{utc_now_iso()} GRANT {ae_id} -> {resource_id} "
                f"(priority={priority}, purpose={purpose})"
            )
            # Remove granted request from pending
            queue.pop(0)
            return True
        else:
            # Another pending request has higher priority - this one must wait
            self._log.append(
                f"{utc_now_iso()} DENY {ae_id} -> {resource_id} "
                f"(priority={priority}, queued behind higher-priority request)"
            )
            return False

    def release(self, resource_id: str, ae_id: str) -> None:
        """Free a resource held by *ae_id*.  The next-highest-priority
        pending request, if any, is automatically granted."""
        current = self._held.get(resource_id)
        if current != ae_id:
            self._log.append(
                f"{utc_now_iso()} RELEASE-REJECT {ae_id} -> {resource_id} "
                f"(held by {current or 'no one'})"
            )
            return

        self._held.pop(resource_id, None)
        self._log.append(
            f"{utc_now_iso()} RELEASE {ae_id} -> {resource_id}"
        )

        # Automatically grant to next in queue if any
        queue = self._pending.get(resource_id, [])
        if queue:
            queue.sort(key=lambda q: (-q[1], q[3]))
            next_ae, next_prio, next_purpose, _ = queue[0]
            queue.pop(0)
            self._held[resource_id] = next_ae
            self._log.append(
                f"{utc_now_iso()} GRANT (auto) {next_ae} -> {resource_id} "
                f"(priority={next_prio}, purpose={next_purpose})"
            )

    def pending_queue(self, resource_id: str) -> list[str]:
        """Return the list of ae_ids waiting for *resource_id*, in priority order."""
        queue = self._pending.get(resource_id, [])
        queue.sort(key=lambda q: (-q[1], q[3]))
        return [ae for ae, _, _, _ in queue]

    def arbitration_log(self) -> tuple[str, ...]:
        """Append-only log of all grant/deny/release decisions."""
        return tuple(self._log)

    def held_by(self, resource_id: str) -> str | None:
        """Return the ae_id currently holding *resource_id*, or None."""
        return self._held.get(resource_id)


class CrossDomainClaimGraph(ClaimGraph):
    """A ClaimGraph extended with cross-domain claim links.

    Inheritors get all of ClaimGraph's claim/assumption machinery plus
    directed cross-domain edges that record *which claims in other
    domains depend on a given claim*.
    """

    def __init__(self) -> None:
        super().__init__()
        self._cross_links: list[CrossDomainLink] = []
        self._domain_of: dict[str, Domain | str] = {}

    def register_domain(self, claim_id: str, domain: Domain | str) -> None:
        """Record which domain a claim belongs to (needed for
        cross_domain_impact)."""
        self._domain_of[claim_id] = domain

    def link_claims(
        self,
        claim_id_a: str,
        claim_id_b: str,
        connection: str,
        strength: float,
    ) -> CrossDomainLink:
        """Add a directed cross-domain edge from claim_a to claim_b.

        The link implies that claim_b's truth is *affected by*
        claim_a's confidence in the context described by *connection*.
        """
        if not 0.0 <= strength <= 1.0:
            raise ValueError(f"strength must be in [0, 1], got {strength}")
        link = CrossDomainLink(
            link_id="xlink-" + uuid.uuid4().hex[:12],
            claim_id_a=claim_id_a,
            claim_id_b=claim_id_b,
            connection=connection,
            strength=strength,
            created_at_utc=utc_now_iso(),
        )
        self._cross_links.append(link)
        return link

    def cross_domain_impact(
        self,
        claim_id: str,
    ) -> tuple[dict[str, Any], ...]:
        """Return claims in *other* domains that depend on *claim_id*.

        For each cross-link where claim_id is the source, the target
        claim's domain must differ from the source's domain for the link
        to count as a cross-domain impact.
        """
        impacts: list[dict[str, Any]] = []
        for link in self._cross_links:
            if link.claim_id_a != claim_id:
                continue
            src_domain = self._domain_of.get(claim_id)
            dst_domain = self._domain_of.get(link.claim_id_b)
            # Count as cross-domain impact if domains differ (or if dst domain is known and differs)
            if dst_domain is not None and src_domain is not None and dst_domain == src_domain:
                continue
            target_claim = self.get_claim(link.claim_id_b)
            impacts.append(
                {
                    "claim_id": link.claim_id_b,
                    "domain": dst_domain,
                    "connection": link.connection,
                    "strength": link.strength,
                    "claim_text": target_claim.claim if target_claim else "",
                }
            )
        return tuple(impacts)

    def all_cross_links(self) -> list[dict[str, Any]]:
        """All cross-domain link edges as plain dicts."""
        return [
            {
                "link_id": link.link_id,
                "claim_id_a": link.claim_id_a,
                "claim_id_b": link.claim_id_b,
                "connection": link.connection,
                "strength": link.strength,
                "created_at_utc": link.created_at_utc,
            }
            for link in self._cross_links
        ]


__all__ = [
    "CrossDomainLink",
    "SharedNegativeLedger",
    "ResourceArbiter",
    "CrossDomainClaimGraph",
]
