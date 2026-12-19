"""Tests for client reply merge."""

import pytest
from backend.app.engine.merge import parse_client_reply
from backend.app.contracts import Question, EvidenceItem, Decision, Span, Status, Modality, Source
from backend.app.kb import load_kb


def test_merge_updates_missing_to_confirmed():
    """Client reply provides missing budget info."""
    kb = load_kb("web")
    decisions = kb["decisions"]
    vague_terms = kb["vague_terms"]

    # Find the budget decision
    budget_decision = next((d for d in decisions if d.id == "core.budget"), None)
    assert budget_decision is not None

    # Previous: budget was Missing
    previous = [
        EvidenceItem(
            decision_id="core.budget",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Not mentioned in request"
        )
    ]

    questions = [
        Question(
            decision_id="core.budget",
            text="What is your budget range?",
            priority="Important",
            reason="Asked because 'Budget' was not mentioned.",
            options=["<$5k", "$5k-$15k", "$15k-$50k", ">$50k"]
        )
    ]

    reply = "My budget is around $15,000 to $20,000"

    merged = parse_client_reply(reply, questions, decisions, vague_terms, previous)

    budget_item = next((i for i in merged if i.decision_id == "core.budget"), None)
    assert budget_item is not None
    assert budget_item.verification_status in ("Confirmed", "Unclear")
    assert budget_item.extracted_value is not None
    # Budget was detected (either keyword or amount)
    assert budget_item.source == "reply"


def test_merge_keeps_unaddressed_items():
    """Items not mentioned in reply are preserved."""
    kb = load_kb("web")
    decisions = kb["decisions"]
    vague_terms = kb["vague_terms"]

    previous = [
        EvidenceItem(
            decision_id="core.deadline",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Not mentioned"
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
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Not mentioned"
        )
    ]

    questions = [
        Question(decision_id="core.deadline", text="When?", priority="Important", reason="...", options=[]),
        Question(decision_id="core.budget", text="Budget?", priority="Important", reason="...", options=[])
    ]

    reply = "Timeline is 3 months"  # Only addresses timeline

    merged = parse_client_reply(reply, questions, decisions, vague_terms, previous)

    # Both should be present
    assert len(merged) == 2
    timeline_item = next(i for i in merged if i.decision_id == "core.deadline")
    budget_item = next(i for i in merged if i.decision_id == "core.budget")

    # Timeline should be updated
    assert timeline_item.source == "reply"
    # Budget should be preserved from previous
    assert budget_item.source == "rules"


def test_merge_updates_existing_confirmed():
    """Reply can update a previously Confirmed item."""
    kb = load_kb("web")
    decisions = kb["decisions"]
    vague_terms = kb["vague_terms"]

    # Previous: deliverable was Confirmed as "website"
    previous = [
        EvidenceItem(
            decision_id="core.deliverable",
            exact_text_span=Span(text="website", start=9, end=16, origin="request"),
            extracted_value="website",
            negation_status=False,
            modality="required",
            verification_status="Confirmed",
            confidence=1.0,
            source="rules",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Found via keyword"
        )
    ]

    questions = [
        Question(decision_id="core.deliverable", text="What type?", priority="Blocking", reason="...", options=[])
    ]

    reply = "Actually I need a mobile app, not a website"

    merged = parse_client_reply(reply, questions, decisions, vague_terms, previous)

    deliverable_item = next((i for i in merged if i.decision_id == "core.deliverable"), None)
    assert deliverable_item is not None
    # The reply mentions "mobile app" which should update the deliverable
    assert deliverable_item.source == "reply"


def test_merge_handles_negation_in_reply():
    """Reply explicitly negates a feature."""
    kb = load_kb("web")
    decisions = kb["decisions"]
    vague_terms = kb["vague_terms"]

    previous = [
        EvidenceItem(
            decision_id="web.features",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Not mentioned"
        )
    ]

    questions = [
        Question(decision_id="web.features", text="Features?", priority="Important", reason="...", options=[])
    ]

    reply = "I don't need a chat feature"

    merged = parse_client_reply(reply, questions, decisions, vague_terms, previous)

    features_item = next((i for i in merged if i.decision_id == "web.features"), None)
    assert features_item is not None
    # Should detect negation
    assert features_item.negation_status is True or features_item.verification_status == "Unclear"


def test_merge_builds_response():
    """Test build_merge_response function."""
    from backend.app.engine.merge import build_merge_response
    from backend.app.contracts import Brief, BriefField

    kb = load_kb("web")
    decisions = kb["decisions"]

    merged_items = [
        EvidenceItem(
            decision_id="core.budget",
            exact_text_span=Span(text="$15,000", start=12, end=19, origin="request"),
            extracted_value="$15,000",
            negation_status=False,
            modality="required",
            verification_status="Confirmed",
            confidence=1.0,
            source="reply",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Updated from client reply"
        ),
        EvidenceItem(
            decision_id="core.deadline",
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp="2024-01-01T00:00:00Z",
            previous_values=[],
            note="Not mentioned"
        )
    ]

    original_questions = [
        Question(decision_id="core.budget", text="Budget?", priority="Important", reason="...", options=[]),
        Question(decision_id="core.deadline", text="Deadline?", priority="Important", reason="...", options=[])
    ]

    reply_text = "My budget is $15,000"
    masked_reply = "My budget is $15,000"

    response = build_merge_response(merged_items, decisions, original_questions, reply_text, masked_reply)

    assert len(response.merged_points) == 2
    assert len(response.updated_questions) > 0
    assert isinstance(response.brief, Brief)
    assert response.answered_count == 1  # Only budget is Confirmed from reply
    assert response.total_questions == 2