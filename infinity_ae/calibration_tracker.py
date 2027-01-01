"""infinity_ae.calibration_tracker - track whether Æ's predictions were right.

Confidence without calibration is just self-confidence. This module records
every prediction Æ makes (with its stated probability) and what actually
happened, then computes Brier score, reliability curves, and a
calibration-gap metric that tells you when the engine is systematically
over- or under-confident.

The tracker is what makes Æ *calibrated*, not just *confident*: when the
Brier score or the calibration gap crosses a threshold, it flags
needs_recalibration so the engine can route to its calibration module
rather than quietly compounding its own errors.

  - CalibrationRecord   : frozen dataclass, one (run, prediction, outcome)
  - CalibrationTracker  : mutable, accumulating engine
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Optional

from .schemas import utc_now_iso


@dataclass(frozen=True)
class CalibrationRecord:
    """A single prediction-and-outcome pair."""

    run_id: str
    predicted_confidence: float   # 0..1 - what Æ said before the outcome
    actual_outcome: bool          # True = prediction was right
    domain: str
    timestamp_utc: str


class CalibrationTracker:
    """Mutable accumulator of CalibrationRecords with scoring methods."""

    def __init__(self) -> None:
        self._records: list[CalibrationRecord] = []

    # ------------------------------------------------------------------
    # Core API
    # ------------------------------------------------------------------

    def record(
        self,
        run_id: str,
        predicted_confidence: float,
        actual_outcome: bool,
        domain: str,
    ) -> CalibrationRecord:
        """Append a record. *predicted_confidence* must be in [0, 1]."""
        if not 0.0 <= predicted_confidence <= 1.0:
            raise ValueError(
                f"predicted_confidence must be in [0, 1], got {predicted_confidence}"
            )
        rec = CalibrationRecord(
            run_id=run_id,
            predicted_confidence=round(predicted_confidence, 6),
            actual_outcome=actual_outcome,
            domain=domain,
            timestamp_utc=utc_now_iso(),
        )
        self._records.append(rec)
        return rec

    def all_records(
        self, domain: Optional[str] = None
    ) -> tuple[CalibrationRecord, ...]:
        """Return all records, optionally filtered by domain."""
        if domain is None:
            return tuple(self._records)
        return tuple(r for r in self._records if r.domain == domain)

    # ------------------------------------------------------------------
    # Scoring
    # ------------------------------------------------------------------

    def brier_score(self, domain: Optional[str] = None) -> float:
        """Mean squared error of predicted vs. actual outcomes.

        Brier = (1/N) * Σ (p - o)²  where p ∈ [0,1] is predicted
        probability and o ∈ {0, 1} is the observed outcome.
        0.0 = perfectly calibrated; 0.5 = coin-flip; 1.0 = maximally wrong.
        Returns 0.0 when no records exist.
        """
        recs = self.all_records(domain)
        if not recs:
            return 0.0
        total = sum(
            (r.predicted_confidence - (1.0 if r.actual_outcome else 0.0)) ** 2
            for r in recs
        )
        return total / len(recs)

    def reliability_curve(
        self, domain: Optional[str] = None, bins: int = 5
    ) -> tuple[tuple[float, float, int], ...]:
        """Binned reliability: for each bin return (center, fraction_correct, count).

        *bins* is the number of equal-width intervals over [0, 1].
        Bins with zero records return (center, 0.0, 0).
        """
        if bins < 1:
            raise ValueError("bins must be >= 1")
        recs = self.all_records(domain)

        results: list[tuple[float, float, int]] = []
        width = 1.0 / bins

        for b in range(bins):
            lo = b * width
            hi = (b + 1) * width
            in_bin = [
                r for r in recs
                if lo <= r.predicted_confidence < hi
                or (b == bins - 1 and r.predicted_confidence == 1.0)
            ]
            count = len(in_bin)
            if count == 0:
                center = lo + width / 2
                results.append((round(center, 4), 0.0, 0))
            else:
                correct = sum(1 for r in in_bin if r.actual_outcome)
                fraction = correct / count
                center = lo + width / 2
                results.append((round(center, 4), round(fraction, 4), count))

        return tuple(results)

    def confidence_calibration_gap(
        self, domain: Optional[str] = None
    ) -> float:
        """Absolute difference between mean predicted confidence and the
        actual success rate.

        0.0 = perfectly calibrated; 1.0 = maximally miscalibrated.
        Returns 0.0 when no records exist.
        """
        recs = self.all_records(domain)
        if not recs:
            return 0.0
        mean_pred = sum(r.predicted_confidence for r in recs) / len(recs)
        actual_rate = sum(1 for r in recs if r.actual_outcome) / len(recs)
        return round(abs(mean_pred - actual_rate), 6)

    def needs_recalibration(
        self, domain: Optional[str] = None, min_samples: int = 5
    ) -> bool:
        """True if Brier > 0.25 or calibration gap > 0.15 for the domain,
        but only once at least `min_samples` outcomes have been recorded.
        A single fresh run is not evidence of miscalibration.
        """
        if self.record_count(domain) < min_samples:
            return False
        brier = self.brier_score(domain)
        gap = self.confidence_calibration_gap(domain)
        return brier > 0.25 or gap > 0.15

    # ------------------------------------------------------------------
    # Introspection
    # ------------------------------------------------------------------

    def record_count(self, domain: Optional[str] = None) -> int:
        return len(self.all_records(domain))


__all__ = [
    "CalibrationRecord",
    "CalibrationTracker",
]
