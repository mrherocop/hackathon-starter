"""
Engine stub for BriefReady.

This is a TEMPORARY stub that returns the golden example response
regardless of input. It will be replaced by Arkajit's real engine.

SWAP POINT: Replace this entire module with the real engine implementation.
The real engine must have the same `analyse(masked_text, domain, kb)` signature.
"""

from datetime import datetime, timezone
from typing import Any, Optional

from backend.app.contracts import (
    AnalyseResponse,
    Brief,
    BriefField,
    EvidenceItem,
    HiddenScopeItem,
    Meta,
    Question,
    Redaction,
    Span,
    Status,
)


def _now() -> str:
    """Return current UTC timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat()


def analyse(
    masked_text: str,
    domain: Optional[str] = None,
    kb: Optional[Any] = None
) -> AnalyseResponse:
    """
    Stub analysis function - returns golden example for any input.

    Args:
        masked_text: Text with PII already masked
        domain: Optional domain hint (web, ecommerce, design, writing)
        kb: Knowledge base (unused in stub)

    Returns:
        AnalyseResponse matching fixtures/analyse_example.json
    """
    # Golden example spans (based on "Build a modern website quickly.")
    # In masked text, these positions would be the same since no PII in example
    deliverable_span = Span(text="website", start=15, end=22, origin="request")
    design_span = Span(text="modern", start=8, end=14, origin="request")
    deadline_span = Span(text="quickly", start=23, end=30, origin="request")

    points = [
        EvidenceItem(
            decision_id="core.deliverable",
            exact_text_span=deliverable_span,
            extracted_value="website",
            negation_status=False,
            modality="required",
            verification_status="Confirmed",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Explicit deliverable mentioned: 'website'",
        ),
        EvidenceItem(
            decision_id="web.design_style",
            exact_text_span=design_span,
            extracted_value="modern",
            negation_status=False,
            modality="ambiguous",
            verification_status="Unclear",
            confidence=0.7,
            source="rules",
            timestamp=_now(),
            note="'modern' is subjective - needs concrete references",
        ),
        EvidenceItem(
            decision_id="core.deadline",
            exact_text_span=deadline_span,
            extracted_value="quickly",
            negation_status=False,
            modality="ambiguous",
            verification_status="Unclear",
            confidence=0.6,
            source="rules",
            timestamp=_now(),
            note="'quickly' is vague - needs specific date",
        ),
        EvidenceItem(
            decision_id="web.page_count",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Page count not mentioned",
        ),
        EvidenceItem(
            decision_id="web.features",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Features/functionality not specified",
        ),
        EvidenceItem(
            decision_id="core.content_owner",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Who supplies text/images/logo not mentioned",
        ),
        EvidenceItem(
            decision_id="core.budget",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Budget not mentioned",
        ),
        EvidenceItem(
            decision_id="core.revisions",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Revision limit not mentioned",
        ),
        EvidenceItem(
            decision_id="core.definition_of_done",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=_now(),
            note="Acceptance criteria not defined",
        ),
    ]

    hidden_scope = [
        HiddenScopeItem(
            trigger_span=deliverable_span,
            implications=["responsive design", "cross-browser testing", "basic SEO", "analytics setup"],
            question="Should the website include responsive design, cross-browser testing, basic SEO, and analytics setup?",
        )
    ]

    questions = [
        Question(
            decision_id="core.deadline",
            text="What is your target launch date?",
            priority="Blocking",
            reason="Asked because 'quickly' is vague — we need a concrete date to plan sprints.",
            options=["ASAP", "2 weeks", "1 month", "2-3 months", "Flexible"],
        ),
        Question(
            decision_id="web.page_count",
            text="How many pages do you need, and what should each page do?",
            priority="Blocking",
            reason="Asked because page count and page purposes were not mentioned.",
            options=["1-3 pages", "4-10 pages", "10+ pages", "Not sure yet"],
        ),
        Question(
            decision_id="core.content_owner",
            text="Who will provide the text, images, and logo?",
            priority="Blocking",
            reason="Asked because content ownership was not specified — this blocks design start.",
            options=["Client provides all", "Freelancer writes/curates", "Mix of both", "Need stock content"],
        ),
        Question(
            decision_id="web.design_style",
            text="Which 2-3 websites look 'modern' to you? Share links.",
            priority="Important",
            reason="Asked because 'modern' is subjective — references align expectations.",
            options=[],
        ),
        Question(
            decision_id="core.budget",
            text="What is your budget range, and how many revision rounds are included?",
            priority="Important",
            reason="Asked because budget and revision limit were not mentioned.",
            options=["<$1,000", "$1,000-$5,000", "$5,000-$15,000", "$15,000+", "Prefer not to say"],
        ),
    ]

    brief_fields = [
        BriefField(decision_id="core.deliverable", label="Deliverable", value="website", status="Confirmed"),
        BriefField(decision_id="web.design_style", label="Design Style", value="To be confirmed", status="Missing"),
        BriefField(decision_id="core.deadline", label="Deadline", value="To be confirmed", status="Missing"),
        BriefField(decision_id="web.page_count", label="Page Count", value="To be confirmed", status="Missing"),
        BriefField(decision_id="web.features", label="Features", value="To be confirmed", status="Missing"),
        BriefField(decision_id="core.content_owner", label="Content Owner", value="To be confirmed", status="Missing"),
        BriefField(decision_id="core.budget", label="Budget", value="To be confirmed", status="Missing"),
        BriefField(decision_id="core.revisions", label="Revision Limit", value="To be confirmed", status="Missing"),
        BriefField(decision_id="core.definition_of_done", label="Definition of Done", value="To be confirmed", status="Missing"),
    ]

    brief = Brief(
        fields=brief_fields,
        checklist=["Deliverable: website"],
    )

    meta = Meta(engine="rules", warnings=[])

    return AnalyseResponse(
        masked_text=masked_text,
        redactions=[],  # No PII in golden example
        detected_domains=["web"],
        points=points,
        hidden_scope=hidden_scope,
        questions=questions,
        brief=brief,
        meta=meta,
    )