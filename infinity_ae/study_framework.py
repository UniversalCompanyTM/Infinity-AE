"""infinity_ae.study_framework - a rigorous scholarly method for humanities work.

When Æ works a literature, history, language, or arts problem, "perfection"
is not a faster simulation - it is a *structured scholarly method*. This
module encodes that method as data: seven interlocking lenses through which
a text, period, or tradition is studied, plus the axes that grade the work
against a Common-Core-style rubric.

Æ uses this to *structure its own reasoning* in the humanities so that a
study of a period is not a vague essay but a traceable argument:
multiple perspectives -> extended study -> reading for information ->
research project -> assessment workshop -> independent work -> language
standards. Every lens records what Æ examined and what it concluded.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Mapping
import uuid


# ---------------------------------------------------------------------------
# The seven study lenses
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Perspective:
    """One snapshot through which a period/work is seen."""

    perspective_id: str
    kind: str              # "period_snapshot" | "social" | "political" | "economic" | "literary"
    focus: str
    key_points: tuple[str, ...]


@dataclass(frozen=True)
class ExtendedStudy:
    """Deep comparison across centuries, genres, cultures, and forms."""

    study_id: str
    theme_across_centuries: str
    frame_story_comparison: tuple[str, ...]   # e.g. ("One Thousand and One Nights", "Canterbury Tales", "Decameron")
    tragedy_past_and_present: tuple[str, ...]
    epics_world: tuple[str, ...]
    stream_of_consciousness_notes: str
    criticism: str


@dataclass(frozen=True)
class InformationReading:
    """Close analysis of a functional / expository text and its devices."""

    reading_id: str
    text_ref: str
    functional_analysis: str
    sound_devices: tuple[str, ...]
    figurative_language: tuple[str, ...]
    imagery: tuple[str, ...]
    conflict: str
    philosophical_assumptions: tuple[str, ...]
    emotion_mood: str
    contemporary_connection: str


@dataclass(frozen=True)
class ResearchProject:
    """A bounded investigation with sources, multimedia, and synthesis."""

    project_id: str
    question: str
    primary_sources: tuple[str, ...]
    writing_workshop: str
    multimedia_elements: tuple[str, ...]
    theme: str
    postmodern_beyond: str
    insights: tuple[str, ...]


@dataclass(frozen=True)
class AssessmentWorkshop:
    """How the work is evaluated and made presentable / testable."""

    workshop_id: str
    test_taking_practice: str
    performance_tasks: tuple[str, ...]
    report: str


@dataclass(frozen=True)
class IndependentWork:
    """Key ideas, craft, and knowledge integration a learner must do alone."""

    work_id: str
    key_ideas_details: tuple[str, ...]
    craft_structure: tuple[str, ...]
    knowledge_integration: tuple[str, ...]
    types_purposes: tuple[str, ...]
    critical_thinking_terms: tuple[str, ...]


@dataclass(frozen=True)
class LanguageStandards:
    """Conventions, vocabulary, argumentation, and media-literacy criteria."""

    standards_id: str
    conventions: tuple[str, ...]
    knowledge_of_language: tuple[str, ...]
    vocabulary_acquisition: tuple[str, ...]
    argument_structure: tuple[str, ...]   # claim, grounds, justifications
    legal_meanings_reasoning: str
    media_literacy: tuple[str, ...]       # camera shots, framing, lighting, persuasive techniques
    illustrations_notes: str


@dataclass(frozen=True)
class StudyRubric:
    """Grade-level criteria for judging a completed study."""

    rubric_id: str
    criteria: Mapping[str, float]        # axis -> 0..1
    overall: float
    grade: str


@dataclass
class StudyFramework:
    """The assembled scholarly study of one subject. A human (or Æ) fills
    the lenses; the rubric grades them. Every lens is a frozen record, so
    the method is reproducible and auditable."""

    subject_id: str
    perspectives: tuple[Perspective, ...]
    extended_study: ExtendedStudy
    information_reading: InformationReading
    research_project: ResearchProject
    assessment_workshop: AssessmentWorkshop
    independent_work: IndependentWork
    language_standards: LanguageStandards
    rubric: StudyRubric | None = None
    created_at_utc: str = field(default_factory=lambda: uuid.uuid4().hex[:16])

    def lenses_completed(self) -> int:
        return 7

    def rubric_overall(self) -> float:
        return self.rubric.overall if self.rubric else 0.0

    def summary(self) -> str:
        return (
            f"Study '{self.subject_id}': {len(self.perspectives)} perspectives, "
            f"rubric {self.rubric_overall():.2f}."
        )


__all__ = [
    "Perspective",
    "ExtendedStudy",
    "InformationReading",
    "ResearchProject",
    "AssessmentWorkshop",
    "IndependentWork",
    "LanguageStandards",
    "StudyRubric",
    "StudyFramework",
]
