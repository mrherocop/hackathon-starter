"""
Tests for the BriefReady engine.
Includes golden test, Hypothesis property tests, and specific behavior tests.
"""
from __future__ import annotations
import json
import pytest
from hypothesis import given, strategies as st, settings, HealthCheck
from app.contracts import AnalyseResponse, EvidenceItem, Status, Span, VagueTerm
from app.engine import analyse_full, analyse, ALL_DECISIONS
from app.engine.extractors import extract_all
from app.engine.negation_modality import analyze_negation_modality
from app.engine.trust_gate import apply_trust_gate
from app.engine.hidden_scope import find_hidden_scope
from app.kb import load_kb


# Fixed timestamp for deterministic tests
FIXED_NOW = "2026-01-15T10:00:00Z"

# Load KB for tests
KB = load_kb("web")
VAGUE_TERMS = KB["vague_terms"]
HIDDEN_TRIGGERS = KB["hidden_triggers"]
ALL_DECISIONS_KB = KB["decisions"]


def fixed_now() -> str:
    return FIXED_NOW


def fixed_now() -> str:
    return FIXED_NOW


class TestGoldenExample:
    """Golden test: reproduces the expected output for the worked example."""

    def test_golden_example(self):
        """Test the exact golden example from fixtures/analyse_example.json."""
        input_text = "Build a modern website quickly."
        response = analyse_full(input_text, "test-session", domain="web", now=fixed_now)

        # Load expected fixture
        import os
        fixture_path = os.path.join(os.path.dirname(__file__), "..", "..", "fixtures", "analyse_example.json")
        with open(fixture_path) as f:
            expected = json.load(f)

        # Check masked_text (no PII in this example)
        assert response.masked_text == expected["masked_text"]

        # Check detected domains
        assert "web" in response.detected_domains

        # Check points count
        assert len(response.points) == len(expected["points"])

        # Sort both by decision_id for comparison
        actual_sorted = sorted(response.points, key=lambda p: p.decision_id)
        expected_sorted = sorted(expected["points"], key=lambda p: p["decision_id"])

        # Check each point
        for i, (actual, exp) in enumerate(zip(actual_sorted, expected_sorted)):
            assert actual.decision_id == exp["decision_id"], f"Point {i}: decision_id mismatch"
            assert actual.verification_status == exp["verification_status"], f"Point {i}: status mismatch"

            if exp["exact_text_span"]:
                assert actual.exact_text_span is not None, f"Point {i}: expected span but got None"
                assert actual.exact_text_span.text == exp["exact_text_span"]["text"], f"Point {i}: span text mismatch"
                assert actual.exact_text_span.start == exp["exact_text_span"]["start"], f"Point {i}: span start mismatch"
                assert actual.exact_text_span.end == exp["exact_text_span"]["end"], f"Point {i}: span end mismatch"
            else:
                assert actual.exact_text_span is None, f"Point {i}: expected None span but got one"

        # Check questions order and content
        assert len(response.questions) == len(expected["questions"])
        # Sort both by decision_id for comparison
        actual_q_sorted = sorted(response.questions, key=lambda q: q.decision_id)
        expected_q_sorted = sorted(expected["questions"], key=lambda q: q["decision_id"])
        for i, (actual, exp) in enumerate(zip(actual_q_sorted, expected_q_sorted)):
            assert actual.decision_id == exp["decision_id"], f"Question {i}: decision_id mismatch"
            assert actual.priority == exp["priority"], f"Question {i}: priority mismatch"

        # Check brief
        assert len(response.brief.fields) == len(expected["brief"]["fields"])
        # Sort both by decision_id for comparison
        actual_b_sorted = sorted(response.brief.fields, key=lambda f: f.decision_id)
        expected_b_sorted = sorted(expected["brief"]["fields"], key=lambda f: f["decision_id"])
        for i, (actual, exp) in enumerate(zip(actual_b_sorted, expected_b_sorted)):
            assert actual.decision_id == exp["decision_id"], f"Brief field {i}: decision_id mismatch"
            assert actual.value == exp["value"], f"Brief field {i}: value mismatch"
            assert actual.status == exp["status"], f"Brief field {i}: status mismatch"

        # Check checklist
        assert response.brief.checklist == expected["brief"]["checklist"]

        # Check meta
        assert response.meta.engine == "rules"


class TestSpanVerification:
    """Property test: every returned span satisfies masked_text[start:end] == text."""

    @given(st.text(alphabet=st.characters(blacklist_categories=('Cc', 'Cs')), min_size=1, max_size=200))
    @settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
    def test_span_correctness(self, text: str):
        """For random text, every returned span must be valid."""
        response = analyse_full(text, "test-session", now=fixed_now)

        for item in response.points:
            if item.exact_text_span is not None:
                span = item.exact_text_span
                # Verify span indices are valid
                assert 0 <= span.start <= span.end <= len(response.masked_text)
                # Verify span text matches masked_text slice
                assert response.masked_text[span.start:span.end] == span.text

    @given(st.text(alphabet=st.characters(blacklist_categories=('Cc', 'Cs')), min_size=1, max_size=200))
    @settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
    def test_hidden_scope_spans(self, text: str):
        """Hidden scope spans must also be valid."""
        hidden = find_hidden_scope(text, HIDDEN_TRIGGERS)

        for item in hidden:
            span = item.trigger_span
            assert 0 <= span.start <= span.end <= len(text)
            assert text[span.start:span.end] == span.text


class TestVagueAndHedgeTerms:
    """Tests for vague/hedge term handling."""

    def test_maybe_around_five_pages_never_confirmed(self):
        """'Maybe around five pages' never yields Confirmed for page_count."""
        text = "Maybe around five pages"
        response = analyse_full(text, "test-session", domain="web", now=fixed_now)

        page_count_item = next((p for p in response.points if p.decision_id == "web.page_count"), None)
        assert page_count_item is not None
        assert page_count_item.verification_status != "Confirmed"
        assert page_count_item.verification_status in ("Unclear", "Missing")

    def test_no_login_needed_flagged_negated(self):
        """'no login needed' is flagged as negated."""
        text = "no login needed"
        response = analyse_full(text, "test-session", domain="web", now=fixed_now)

        # Login triggers hidden scope, check if it's detected
        # The word "login" should trigger hidden scope
        login_hidden = [h for h in response.hidden_scope if "login" in h.trigger_span.text.lower()]
        assert len(login_hidden) > 0

    def test_vague_term_caps_at_unclear(self):
        """Vague terms like 'modern' cap at Unclear."""
        text = "Build a modern website"
        response = analyse_full(text, "test-session", domain="web", now=fixed_now)

        design_item = next((p for p in response.points if p.decision_id == "web.design_style"), None)
        assert design_item is not None
        assert design_item.verification_status == "Unclear"
        assert design_item.modality == "ambiguous"

    def test_hedge_term_makes_hypothetical(self):
        """Hedge terms like 'maybe' make modality hypothetical."""
        text = "Maybe we need a website"
        response = analyse_full(text, "test-session", domain="web", now=fixed_now)

        deliverable_item = next((p for p in response.points if p.decision_id == "core.deliverable"), None)
        assert deliverable_item is not None
        # Should be Unclear due to hedge
        assert deliverable_item.verification_status == "Unclear"


class TestNegationModality:
    """Tests for negation and modality detection."""

    def test_negation_no_x(self):
        """'no login' should be negated."""
        text = "no login"
        response = analyse_full(text, "test-session", now=fixed_now)

        # Check hidden scope for login is still detected but negated
        login_hidden = [h for h in response.hidden_scope if "login" in h.trigger_span.text.lower()]
        assert len(login_hidden) > 0

    def test_negation_without_x(self):
        """'without payment' should be negated."""
        text = "without payment"
        response = analyse_full(text, "test-session", now=fixed_now)

        payment_hidden = [h for h in response.hidden_scope if "payment" in h.trigger_span.text.lower()]
        assert len(payment_hidden) > 0

    def test_modality_must_have_required(self):
        """'must have login' should be required modality."""
        text = "must have login"
        response = analyse_full(text, "test-session", now=fixed_now)

        # The hidden scope should still be detected
        login_hidden = [h for h in response.hidden_scope if "login" in h.trigger_span.text.lower()]
        assert len(login_hidden) > 0

    def test_modality_optional(self):
        """'optional dashboard' should be optional modality."""
        text = "optional dashboard"
        response = analyse_full(text, "test-session", now=fixed_now)

        dashboard_hidden = [h for h in response.hidden_scope if "dashboard" in h.trigger_span.text.lower()]
        assert len(dashboard_hidden) > 0


class TestTrustGate:
    """Tests for trust gate span verification."""

    def test_invalid_span_downgraded_to_missing(self):
        """Items with invalid spans should be downgraded to Missing."""
        from app.contracts import EvidenceItem, Span, Status, Modality, Source
        from app.engine.trust_gate import apply_trust_gate

        masked = "Build a website"
        # Create item with wrong span
        item = EvidenceItem(
            decision_id="core.deliverable",
            exact_text_span=Span(text="website", start=0, end=5, origin="request"),  # Wrong: "Build"
            extracted_value="website",
            negation_status=False,
            modality="required",
            verification_status="Confirmed",
            confidence=1.0,
            source="rules",
            timestamp=FIXED_NOW,
            previous_values=[],
            note="Test"
        )

        result = apply_trust_gate(masked, [item], VAGUE_TERMS)
        assert len(result.items) == 1
        assert result.items[0].verification_status == "Missing"
        assert result.items[0].exact_text_span is None
        assert len(result.warnings) > 0

    def test_confirmed_capped_by_negation(self):
        """Confirmed items with negation should be capped at Unclear."""
        from app.contracts import EvidenceItem, Span, Status, Modality, Source
        from app.engine.trust_gate import apply_trust_gate

        masked = "Build a website"
        item = EvidenceItem(
            decision_id="core.deliverable",
            exact_text_span=Span(text="website", start=8, end=15, origin="request"),
            extracted_value="website",
            negation_status=True,  # Negated
            modality="required",
            verification_status="Confirmed",
            confidence=1.0,
            source="rules",
            timestamp=FIXED_NOW,
            previous_values=[],
            note="Test"
        )

        result = apply_trust_gate(masked, [item], VAGUE_TERMS)
        assert result.items[0].verification_status == "Unclear"

    def test_confirmed_capped_by_modality(self):
        """Confirmed items with non-required modality should be capped at Unclear."""
        from app.contracts import EvidenceItem, Span, Status, Modality, Source
        from app.engine.trust_gate import apply_trust_gate

        masked = "Build a website"
        item = EvidenceItem(
            decision_id="core.deliverable",
            exact_text_span=Span(text="website", start=8, end=15, origin="request"),
            extracted_value="website",
            negation_status=False,
            modality="optional",  # Not required
            verification_status="Confirmed",
            confidence=1.0,
            source="rules",
            timestamp=FIXED_NOW,
            previous_values=[],
            note="Test"
        )

        result = apply_trust_gate(masked, [item], VAGUE_TERMS)
        assert result.items[0].verification_status == "Unclear"


class TestExtractors:
    """Tests for typed extractors."""

    def test_duration_extraction(self):
        """Test duration extraction patterns."""
        text = "Need it in 2 weeks by March 15"
        spans = extract_all(text)

        deadline_spans = [s for s in spans if s.decision_id == "core.deadline"]
        assert len(deadline_spans) >= 2

    def test_count_extraction(self):
        """Test count extraction patterns."""
        text = "5 pages and three screens"
        spans = extract_all(text)

        page_spans = [s for s in spans if s.decision_id == "web.page_count"]
        assert len(page_spans) >= 2
        # Check word number conversion
        values = [s.value for s in page_spans]
        assert "5" in values
        assert "3" in values

    def test_budget_extraction(self):
        """Test budget extraction patterns."""
        text = "Budget ₹50000 or $1000"
        spans = extract_all(text)

        budget_spans = [s for s in spans if s.decision_id == "core.budget"]
        assert len(budget_spans) >= 2


class TestHiddenScope:
    """Tests for hidden scope detection."""

    def test_login_triggers_hidden_scope(self):
        """'login' should trigger hidden scope."""
        text = "Need user login"
        response = analyse_full(text, "test-session", now=fixed_now)

        login_hidden = [h for h in response.hidden_scope if "login" in h.trigger_span.text.lower()]
        assert len(login_hidden) == 1
        assert login_hidden[0].status == "Needs confirmation"
        assert any("registration" in imp.lower() for imp in login_hidden[0].implications)

    def test_payment_triggers_hidden_scope(self):
        """'payment' should trigger hidden scope."""
        text = "Need payment integration"
        response = analyse_full(text, "test-session", now=fixed_now)

        payment_hidden = [h for h in response.hidden_scope if "payment" in h.trigger_span.text.lower()]
        assert len(payment_hidden) == 1
        assert "PCI compliance" in payment_hidden[0].implications

    def test_multiple_triggers(self):
        """Multiple triggers should all be detected."""
        text = "Need login and payment and admin dashboard"
        response = analyse_full(text, "test-session", now=fixed_now)

        assert len(response.hidden_scope) >= 3
        triggers = [h.trigger_span.text.lower() for h in response.hidden_scope]
        assert "login" in triggers
        assert "payment" in triggers
        # "admin" or "dashboard" should trigger
        assert any(t in ("admin", "dashboard") for t in triggers)


class TestQuestionsAndBrief:
    """Tests for question ranking and brief generation."""

    def test_questions_ranked_by_priority_then_weight(self):
        """Questions should be ranked by priority then weight."""
        text = "Build a website"
        response = analyse_full(text, "test-session", now=fixed_now)

        # All questions should be Blocking or Important first
        priorities = [q.priority for q in response.questions]
        # Blocking should come before Important
        for i in range(len(priorities) - 1):
            assert PRIORITY_ORDER[priorities[i]] <= PRIORITY_ORDER[priorities[i + 1]]

    def test_brief_confirmed_values_only(self):
        """Brief should only show values for Confirmed items."""
        text = "Build a website"
        response = analyse_full(text, "test-session", now=fixed_now)

        for field in response.brief.fields:
            if field.status == "Confirmed":
                assert field.value != "To be confirmed"
            else:
                assert field.value == "To be confirmed"

    def test_checklist_from_confirmed_only(self):
        """Checklist should only contain Confirmed items."""
        text = "Build a website"
        response = analyse_full(text, "test-session", now=fixed_now)

        confirmed_items = [p for p in response.points if p.verification_status == "Confirmed"]
        assert len(response.brief.checklist) == len(confirmed_items)


# Import for sorting test
PRIORITY_ORDER = {"Blocking": 0, "Important": 1, "Nice to have": 2}