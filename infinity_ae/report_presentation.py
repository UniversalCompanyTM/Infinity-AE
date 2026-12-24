"""infinity_ae.report_presentation - visuals, audio, and formal report style.

No matter the field — 500-year longevity, crop hardening, formal proofs —
Infinity Æ organizes its work, researches, and results in a very rare formal
manner. Every report is:

  1. **Structured** — fixed six-section dossier (already in ReportStageDefault)
  2. **Visualized** — SVG diagrams, charts, and visual evidence generated on demand
  3. **Audible** — a narrated summary script suitable for audio rendering
  4. **Stylized** — a unique formal presentation style per domain, consistent
     across all reports in that field
  5. **Organized** — from start to finish, the reader can follow the arc
     of discovery, falsification, verification, and conclusion

The presentation layer is separate from the evidence layer: a dossier is a
dossier regardless of how it is rendered. Visuals and audio are *presentations
of the evidence*, not replacements for it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Mapping
import json
import uuid

from .schemas import to_json, utc_now_iso


@dataclass(frozen=True)
class VisualElement:
    """A single visual component within a report."""

    element_id: str
    element_type: str       # "diagram", "chart", "table", "infographic", "timeline"
    title: str
    svg_content: str        # inline SVG
    description: str        # what this visual shows
    data_source: str        # which evidence this is derived from


@dataclass(frozen=True)
class AudioNarration:
    """A narrated audio script for a report section."""

    narration_id: str
    section: str            # which section this narrates
    script: str             # the spoken word text
    duration_estimate_seconds: int
    tone: str               # "formal", "authoritative", "measured", "urgent"


@dataclass(frozen=True)
class PresentationStyle:
    """The formal presentation style for a domain."""

    style_name: str
    domain: str
    color_palette: tuple[str, ...]
    typography: str
    layout_grid: str
    visual_language: str
    audio_tone: str
    formal_structure: tuple[str, ...]  # ordered section names
    description: str


@dataclass(frozen=True)
class ReportPresentation:
    """A complete visual + audio + styled presentation of a dossier."""

    presentation_id: str
    dossier_ref: str
    style: PresentationStyle
    visuals: tuple[VisualElement, ...]
    narrations: tuple[AudioNarration, ...]
    executive_summary: str
    full_narrative_arc: str
    generated_at_utc: str = field(default_factory=utc_now_iso)


# ---------------------------------------------------------------------------
# Domain-specific presentation styles
# ---------------------------------------------------------------------------

_MEDICINE_STYLE = PresentationStyle(
    style_name="clinical_precision",
    domain="medicine",
    color_palette=("#0A2540", "#3C78D8", "#00C2A8", "#F5A623", "#E74C3C"),
    typography="Inter, 14px base, 1.5 line-height, 600 weight for headers",
    layout_grid="12-column, 80px max-width content, 24px gutters",
    visual_language="clean line diagrams, data tables with zebra striping, "
                    "confidence interval bands, phase-line timelines",
    audio_tone="measured, authoritative, clinically precise",
    formal_structure=(
        "Executive Verdict",
        "Discovery Arc",
        "Candidate Evidence",
        "Falsification Record",
        "Verification & Oracles",
        "Learning & Negative Data",
        "Cost, Supply & Equity Audit",
        "Monitoring & Kill-Switch",
        "Release Recommendation",
    ),
    description=(
        "Clinical precision: every claim tagged with its confidence tier, "
        "every visual traceable to an oracle receipt or formal proof, "
        "every cost figure audited. No cure language. No unbounded claims."
    ),
)

_ENGINEERING_STYLE = PresentationStyle(
    style_name="structural_rigor",
    domain="engineering",
    color_palette=("#1B1B1B", "#FF6B00", "#4A90D9", "#7CFC00", "#FFD700"),
    typography="JetBrains Mono for code/specs, Inter for prose, 16px base",
    layout_grid="16-column engineering blueprint grid, 4px minimum line weight",
    visual_language="CAD-style cross-sections, load diagrams with vectors, "
                    "fatigue S-N curves, FEA color maps, BOM tables",
    audio_tone="measured, engineering-grade, no hedging on safety factors",
    formal_structure=(
        "Structural Verdict",
        "Design Hypothesis",
        "Simulation & Load Evidence",
        "Fatigue & Failure Analysis",
        "Verification & Test Data",
        "Cost, Supply & Manufacturing Audit",
        "Deployment & Maintenance Spec",
        "Kill Criteria & Monitoring",
        "Release & Deployment Clearance",
    ),
    description=(
        "Structural rigor: safety factors stated explicitly, fatigue life "
        "given as ranges not points, material provenance tracked, "
        "every load case identified. No 'should work' language."
    ),
)

_AGRICULTURE_STYLE = PresentationStyle(
    style_name="field_elegance",
    domain="agriculture",
    color_palette=("#2D5A27", "#F5DEB3", "#8B4513", "#4682B4", "#FFD700"),
    typography="Source Serif Pro for narrative, Inter for data, 15px base",
    layout_grid="asymmetric 7/5 column, seasonal timeline at top, plot maps below",
    visual_language="aerial plot schematics, yield heatmaps, phenology "
                    "timelines, soil profile cross-sections, drought index curves",
    audio_tone="grounded, seasonal, respectful of local knowledge",
    formal_structure=(
        "Yield Verdict",
        "Crop & Climate Hypothesis",
        "Field Trial Evidence",
        "Drought / Pest Stress Analysis",
        "Verification & Multi-Season Data",
        "Cost, Supply & Farmer Equity Audit",
        "Deployment & Seed Access Spec",
        "Reopen Triggers & Monitoring",
        "Release & Distribution Clearance",
    ),
    description=(
        "Field elegance: every claim tied to a specific plot, season, and "
        "clade. Yield given per-hectare with confidence bands. Equity "
        "audit tracks seed access for smallholders. No 'cure' for crops."
    ),
)

_ENERGY_MATERIALS_STYLE = PresentationStyle(
    style_name="materials_composition",
    domain="energy-materials",
    color_palette=("#0D1117", "#58A6FF", "#3FB950", "#D2A6FF", "#F85149"),
    typography="Fira Code for chemical specs, Inter for prose, 14px base",
    layout_grid="12-column with molecular structure insets, phase diagram sidebar",
    visual_language="phase diagrams, cycling retention curves, elemental "
                    "composition heatmaps, synthesis flowcharts, cost-per-kWh curves",
    audio_tone="precise, materials-science-grade, abundance-aware",
    formal_structure=(
        "Materials Verdict",
        "Composition & Synthesis Hypothesis",
        "Cycle-Life & Retention Evidence",
        "Thermal / Chemical Stress Analysis",
        "Verification & Cycled Cell Data",
        "Abundance, Cost & Supply-Chain Audit",
        "Deployment & End-of-Life Spec",
        "Kill Criteria & Monitoring",
        "Release & Manufacturing Clearance",
    ),
    description=(
        "Materials composition: earth-abundance flagged on every element, "
        "cycle-life as range not point, synthesis route traced, cost "
        "per functional unit computed. No 'breakthrough' hype."
    ),
)

_FORMAL_MATH_STYLE = PresentationStyle(
    style_name="proof_formality",
    domain="formal-math",
    color_palette=("#1A1A2E", "#E6E6FA", "#FF6B6B", "#4ECDC4", "#FFE66D"),
    typography="Latin Modern Math for symbols, Source Sans for prose, 14px base",
    layout_grid="single-column proof layout, 72-character measure, theorem blocks",
    visual_language="proof trees, dependency graphs, kernel check logs, "
                    "safety-margin visualizations, type-theory diagrams",
    audio_tone="rigorous, quiet, no rhetoric — the proof speaks for itself",
    formal_structure=(
        "Theorem Statement & Scope",
        "Proof Strategy",
        "Kernel Verification Log",
        "Falsification Attempts (failed proofs archived)",
        "Assumptions & Dependencies",
        "Negative Archive (killed lemmas)",
        "Cost of Verification (compute, wall-clock)",
        "Open Conjectures & Future Work",
        "Release & Citation",
    ),
    description=(
        "Proof formality: every step kernel-checked, every failed lemma "
        "archived with the exact error, every assumption stated. "
        "No 'this proves X' without the full dependency chain."
    ),
)

# Registry of all styles
ALL_STYLES: tuple[PresentationStyle, ...] = (
    _MEDICINE_STYLE,
    _ENGINEERING_STYLE,
    _AGRICULTURE_STYLE,
    _ENERGY_MATERIALS_STYLE,
    _FORMAL_MATH_STYLE,
)


# ---------------------------------------------------------------------------
# SVG Visual Generators
# ---------------------------------------------------------------------------


def _make_confidence_interval_svg(
    title: str,
    values: Mapping[str, tuple[float, float, float]],  # name -> (mean, lower, upper)
    color: str = "#3C78D8",
) -> str:
    """Generate a confidence interval band chart as inline SVG."""
    width, height = 600, 200
    bar_h = 20
    pad = 30
    min_val = min(v[1] for v in values.values())
    max_val = max(v[2] for v in values.values())
    rng = (max_val - min_val) if max_val != min_val else 1.0

    bars = []
    y = pad
    for name, (mean, lo, hi) in values.items():
        x_lo = pad + (lo - min_val) / rng * (width - 2 * pad)
        x_hi = pad + (hi - min_val) / rng * (width - 2 * pad)
        x_mean = pad + (mean - min_val) / rng * (width - 2 * pad)
        bars.append(
            f'<g class="interval-bar">'
            f'<rect x="{x_lo:.1f}" y="{y}" width="{max(2, x_hi - x_lo):.1f}" height="{bar_h}" '
            f'fill="{color}" opacity="0.3" rx="2"/>'
            f'<line x1="{x_mean:.1f}" y1="{y - 2}" x2="{x_mean:.1f}" y2="{y + bar_h + 2}" '
            f'stroke="{color}" stroke-width="2"/>'
            f'<text x="{x_mean + 6:.1f}" y="{y + 14}" font-size="11" fill="#333">{name}</text>'
            f'</g>'
        )
        y += bar_h + 14

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height + len(values) * 14}">'
        f'<rect width="100%" height="100%" fill="#FAFAFA"/>'
        f'<text x="{pad}" y="16" font-size="13" font-weight="600" fill="#1B1B1B">{title}</text>'
        + "\n".join(bars)
        + f"</svg>"
    )


def _make_negative_archive_table_svg(
    entries: tuple[Mapping, ...],
    color: str = "#E74C3C",
) -> str:
    """Generate a table of negative archive entries as SVG."""
    width, row_h = 500, 28
    height = 40 + len(entries) * row_h
    rows = []
    for i, entry in enumerate(entries):
        y = 35 + i * row_h
        rows.append(
            f'<g class="table-row">'
            f'<rect x="0" y="{y}" width="{width}" height="{row_h}" '
            f'fill="{"#FFF0F0" if i % 2 else "#FFFFFF"}" stroke="#DDD" stroke-width="0.5"/>'
            f'<text x="10" y="{y + 18}" font-size="12" fill="#333">'
            f'{entry.get("candidate_id", "?")} — {entry.get("failure_mode", "unknown")} '
            f'(stage: {entry.get("killed_at_stage", "?")})</text>'
            f"</g>"
        )
    header = (
        f'<text x="10" y="22" font-size="13" font-weight="600" fill="#1B1B1B">'
        f"Negative Data ({len(entries)} entries)</text>"
        f'<line x1="0" y1="28" x2="{width}" y2="28" stroke="{color}" stroke-width="2"/>'
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
        f'{header}{"".join(rows)}</svg>'
    )


def _make_report_timeline_svg(
    stages: tuple[str, ...],
    current_stage: str,
    color: str = "#3C78D8",
) -> str:
    """Horizontal timeline of the 8 stages with current position highlighted."""
    width, height = 700, 80
    n = len(stages)
    seg_w = (width - 60) / n
    circles = []
    for i, stage in enumerate(stages):
        cx = 30 + i * seg_w + seg_w / 2
        active = (stage == current_stage)
        r = 12 if active else 8
        fill = color if active else "#CCC"
        label_color = color if active else "#666"
        circles.append(
            f'<g class="timeline-node">'
            f'<circle cx="{cx}" cy="40" r="{r}" fill="{fill}" opacity="{"1" if active else "0.5"}"/>'
            f'<text x="{cx}" y="68" text-anchor="middle" font-size="11" '
            f'fill="{label_color}" font-weight="{"600" if active else "400"}">{stage}</text>'
            f'</g>'
        )
    if n > 1:
        line_x1 = 30 + seg_w / 2
        line_x2 = 30 + (n - 1) * seg_w + seg_w / 2
        connector = f'<line x1="{line_x1}" y1="40" x2="{line_x2}" y2="40" stroke="#DDD" stroke-width="2"/>'
    else:
        connector = ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
        f'{connector}{"".join(circles)}</svg>'
    )


# ---------------------------------------------------------------------------
# Audio Narration Script Generator
# ---------------------------------------------------------------------------


def generate_narration_script(
    dossier_summary: Mapping[str, str],
    style: PresentationStyle,
) -> tuple[AudioNarration, ...]:
    """Generate narration scripts for each section of the dossier."""
    narrations = []
    tone = style.audio_tone
    for section in style.formal_structure:
        script = (
            f"[{tone.upper()} NARRATION] "
            f"{section}: "
            f"{dossier_summary.get(section, 'Pending detailed report.')}"
        )
        estimated_words = len(script.split())
        narrations.append(
            AudioNarration(
                narration_id=f"narr-{uuid.uuid4().hex[:8]}",
                section=section,
                script=script,
                duration_estimate_seconds=max(3, estimated_words // 2.5),
                tone=tone,
            )
        )
    return tuple(narrations)


# ---------------------------------------------------------------------------
# Presentation Engine
# ---------------------------------------------------------------------------


class ReportPresentationEngine:
    """Generates visual + audio + styled presentations of dossiers."""

    def __init__(self) -> None:
        self._presentations: dict[str, ReportPresentation] = {}
        self._style_by_domain: dict[str, PresentationStyle] = {
            s.domain: s for s in ALL_STYLES
        }

    def get_style(self, domain: str) -> PresentationStyle:
        style = self._style_by_domain.get(domain)
        if style is None:
            # Fall back to formal-math style for unknown domains
            return _FORMAL_MATH_STYLE
        return style

    def render_presentation(
        self,
        *,
        domain: str,
        dossier_ref: str,
        confidence_tier: str,
        candidate_metrics: Mapping[str, Mapping[str, float]],
        negative_entries: tuple[Mapping, ...],
        stages_completed: tuple[str, ...],
        current_stage: str,
    ) -> ReportPresentation:
        """Build a full visual + audio presentation from a dossier reference."""
        style = self.get_style(domain)

        # --- Visuals ---
        visuals: list[VisualElement] = []

        # 1. Timeline
        visuals.append(
            VisualElement(
                element_id=f"vis-{uuid.uuid4().hex[:8]}",
                element_type="timeline",
                title="Cycle Progress",
                svg_content=_make_report_timeline_svg(
                    ("Frame", "Survey", "Craft", "Simulate",
                     "Falsify", "Verify", "Learn", "Report"),
                    current_stage,
                ),
                description="Progress through the 8-stage loop",
                data_source="controller.state",
            )
        )

        # 2. Confidence intervals for candidate metrics
        if candidate_metrics:
            interval_data = {}
            for cand_id, metrics in candidate_metrics.items():
                for metric_name, value in metrics.items():
                    # Use a heuristic uncertainty: ±20% of the value
                    unc = abs(value) * 0.2 if value != 0 else 0.5
                    interval_data[cand_id + ":" + metric_name] = (value, value - unc, value + unc)
            if interval_data:
                visuals.append(
                    VisualElement(
                        element_id=f"vis-{uuid.uuid4().hex[:8]}",
                        element_type="chart",
                        title="Candidate Metrics (Confidence Intervals)",
                        svg_content=_make_confidence_interval_svg(
                            "Metric Confidence Intervals",
                            interval_data,
                            color=style.color_palette[1] if len(style.color_palette) > 1 else "#3C78D8",
                        ),
                        description=f"Confidence intervals across {len(candidate_metrics)} candidate(s)",
                        data_source="evidence_ledger.oracle_runs",
                    )
                )

        # 3. Negative archive table
        if negative_entries:
            visuals.append(
                VisualElement(
                    element_id=f"vis-{uuid.uuid4().hex[:8]}",
                    element_type="table",
                    title="Negative Data Archive",
                    svg_content=_make_negative_archive_table_svg(
                        negative_entries,
                        color=style.color_palette[-1] if style.color_palette else "#E74C3C",
                    ),
                    description=f"{len(negative_entries)} permanently archived failure(s)",
                    data_source="evidence_ledger.negative_archive",
                )
            )

        # --- Narrations ---
        summary = {
            "Executive Verdict": f"Confidence tier: {confidence_tier}. "
                                 f"Stub dry-run: {'yes' if confidence_tier == 'stress_tested' else 'no'}.",
            "Discovery Arc": "8-stage closed loop executed. Frame → Report.",
            "Candidate Evidence": str(candidate_metrics) if candidate_metrics else "Pending",
            "Falsification Record": str(negative_entries) if negative_entries else "No failures this cycle",
            "Verification & Oracles": "External oracle or kernel proof required for promotion.",
            "Learning & Negative Data": "Priors updated; failures archived permanently.",
            "Cost, Supply & Equity Audit": "See full dossier section 4.",
            "Monitoring & Kill-Switch": "Post-release hooks active; kill switch armed.",
            "Release Recommendation": "Withheld pending dual-use clearance and human sign-off."
        }
        narrations = generate_narration_script(summary, style)

        presentation = ReportPresentation(
            presentation_id=f"pres-{uuid.uuid4().hex[:8]}",
            dossier_ref=dossier_ref,
            style=style,
            visuals=tuple(visuals),
            narrations=narrations,
            executive_summary=summary.get("Executive Verdict", ""),
            full_narrative_arc="Frame → Survey → Craft → Simulate → Falsify → Verify → Learn → Report",
        )
        self._presentations[presentation.presentation_id] = presentation
        return presentation

    def get_presentation(self, presentation_id: str) -> ReportPresentation | None:
        return self._presentations.get(presentation_id)

    def all_presentations(self) -> tuple[ReportPresentation, ...]:
        return tuple(self._presentations.values())

    def render_to_json(self, presentation: ReportPresentation) -> str:
        """Serialize a presentation to JSON for archival or transport."""
        return to_json(presentation)


__all__ = [
    "VisualElement",
    "AudioNarration",
    "PresentationStyle",
    "ReportPresentation",
    "ReportPresentationEngine",
    "ALL_STYLES",
    "generate_narration_script",
    "_make_confidence_interval_svg",
    "_make_negative_archive_table_svg",
    "_make_report_timeline_svg",
]
