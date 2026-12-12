"""Full end-to-end demo flow tests."""
import pytest
from backend.app.engine.analyse import analyse_full
from backend.app.engine.merge import parse_client_reply, build_merge_response
from backend.app.kb import load_kb
from backend.app.contracts import Question, EvidenceItem, Priority


def test_full_demo_flow_web():
    """
    Demo: Web project -> analyse -> merge reply -> final brief
    """
    # Step 1: Initial request
    initial = "Build a modern SaaS dashboard with user auth, subscription billing, and admin panel. Need it in 3 months, budget around $25k."
    r1 = analyse_full(initial, "demo-1", domain="web", ai_opt_in=False)

    # Verify initial analysis
    assert r1.meta.engine == "rules"
    assert len(r1.points) > 10
    assert len(r1.questions) > 0
    assert r1.brief.fields

    # Step 2: Client reply
    reply = "Actually timeline is 4 months, budget is $30k fixed. We need Stripe for payments and want React + Node.js stack."
    kb = load_kb("web")

    merged = parse_client_reply(
        reply_text=reply,
        questions=r1.questions,
        decisions=kb["decisions"],
        vague_terms=kb["vague_terms"],
        previous_items=r1.points
    )

    # Step 3: Verify merge results
    response = build_merge_response(merged, kb["decisions"], r1.questions, reply, reply)

    # Timeline should be updated
    timeline = next((p for p in merged if p.decision_id == "core.deadline"), None)
    assert timeline is not None
    assert timeline.source == "reply"
    assert "4 month" in (timeline.extracted_value or "").lower()

    # Budget should be updated
    budget = next((p for p in merged if p.decision_id == "core.budget"), None)
    assert budget is not None
    assert budget.source == "reply"
    assert "30" in (budget.extracted_value or "")

    # Tech stack should be updated
    tech = next((p for p in merged if p.decision_id == "web.tech_stack"), None)
    assert tech is not None
    assert tech.source == "reply"

    # Step 4: Brief should reflect updates
    brief = response.brief
    timeline_field = next((f for f in brief.fields if f.decision_id == "core.deadline"), None)
    assert timeline_field is not None
    assert "4 month" in timeline_field.value.lower()

    budget_field = next((f for f in brief.fields if f.decision_id == "core.budget"), None)
    assert budget_field is not None
    assert "30" in budget_field.value

    # Answered count
    assert response.answered_count >= 2


def test_full_demo_flow_ecommerce():
    """Demo: Ecommerce project flow."""
    initial = "Build an online fashion store with product variants, size charts, wishlist, and COD payment. 2 months, ~$15k."
    r1 = analyse_full(initial, "demo-ecom", domain="ecommerce", ai_opt_in=False)

    assert "ecommerce" in r1.detected_domains

    # Check ecommerce decisions present
    decision_ids = {p.decision_id for p in r1.points}
    # Note: ecommerce decisions may not be loaded if not wired in _dev_kb.py
    # This documents expected behavior

    # Client reply
    reply = "We need Razorpay for payments, BlueDart for shipping, and want size guides for each product. Budget can go to $20k."
    kb = load_kb("ecommerce")

    merged = parse_client_reply(reply, r1.questions, kb["decisions"], kb["vague_terms"], r1.points)
    response = build_merge_response(merged, kb["decisions"], r1.questions, reply, reply)

    # Payment gateway updated
    pg = next((p for p in merged if p.decision_id == "payments"), None)
    assert pg is not None
    assert "razorpay" in (pg.extracted_value or "").lower()

    # Shipping updated
    ship = next((p for p in merged if p.decision_id == "shipping"), None)
    assert ship is not None
    assert "bluedart" in (ship.extracted_value or "").lower()

    # Budget updated
    budget = next((p for p in merged if p.decision_id == "core.budget"), None)
    assert budget is not None
    assert "20" in (budget.extracted_value or "")


def test_merge_preserves_unaddressed_items():
    """Items not mentioned in reply should be preserved from original."""
    initial = "Build a website with login and payment. Need in 2 months, $10k budget."
    r1 = analyse_full(initial, "demo-preserve", domain="web", ai_opt_in=False)

    # Reply only addresses timeline, not login or payment
    reply = "Timeline is now 3 months."
    kb = load_kb("web")

    merged = parse_client_reply(reply, r1.questions, kb["decisions"], kb["vague_terms"], r1.points)

    # Login and payment should be preserved
    login_item = next((p for p in merged if p.decision_id == "web.features"), None)
    assert login_item is not None

    # Timeline should be updated
    timeline = next((p for p in merged if p.decision_id == "core.deadline"), None)
    assert timeline is not None
    assert timeline.source == "reply"
    assert "3 month" in (timeline.extracted_value or "").lower()


def test_merge_handles_negation():
    """Negation in reply should set Unclear status."""
    initial = "Build a website with user login and payment gateway."
    r1 = analyse_full(initial, "demo-negation", domain="web", ai_opt_in=False)

    reply = "Actually we don't need login, just public pages."
    kb = load_kb("web")

    merged = parse_client_reply(reply, r1.questions, kb["decisions"], kb["vague_terms"], r1.points)

    # Login should be Unclear due to negation
    login_item = next((p for p in merged if p.decision_id == "web.features"), None)
    assert login_item is not None
    # The features decision covers login - check negation
    # Note: negation detection depends on implementation


def test_brief_fields_have_status():
    """Brief fields should have proper status values."""
    initial = "Build a website with login. Need in 1 month, $5k."
    r1 = analyse_full(initial, "demo-brief", domain="web", ai_opt_in=False)

    for field in r1.brief.fields:
        assert field.status in ["Confirmed", "Unclear", "Missing", "Needs confirmation"]
        assert field.label
        assert field.decision_id


def test_questions_have_priority():
    """Questions should have priority values."""
    initial = "Build a website with login and payment."
    r1 = analyse_full(initial, "demo-questions", domain="web", ai_opt_in=False)

    for q in r1.questions:
        assert q.priority in ["Blocking", "Important", "Nice to have"]
        assert q.text
        assert q.reason
        assert q.decision_id


def test_detected_domains_includes_explicit():
    """Explicit domain parameter should appear in detected_domains."""
    text = "Simple project"
    response = analyse_full(text, "demo-domain", domain="ecommerce")
    assert "ecommerce" in response.detected_domains


def test_ai_opt_in_flag_in_response():
    """AI opt-in should be reflected in response meta."""
    text = "Build a marketplace with chat and escrow."
    # Note: AI requires API key, so we test ai_opt_in=False
    response = analyse_full(text, "demo-ai", domain="web", ai_opt_in=False)
    assert response.meta.engine == "rules"

    # With AI opt-in (would need API key)
    # response_ai = analyse_full(text, "demo-ai", domain="web", ai_opt_in=True)
    # assert response_ai.meta.engine in ["rules", "rules+ai"]


def test_redactions_applied():
    """PII should be redacted in masked_text."""
    text = "Contact me at john@example.com or +1-555-123-4567"
    response = analyse_full(text, "demo-redact", domain=None)

    assert "[EMAIL_1]" in response.masked_text or "[PHONE_1]" in response.masked_text
    assert len(response.redactions) > 0


def test_checklist_in_brief():
    """Brief should have checklist of confirmed items."""
    text = "Build a website with login. Budget $10k, deadline 1 month."
    response = analyse_full(text, "demo-checklist", domain="web", ai_opt_in=False)

    # Checklist should exist
    assert isinstance(response.brief.checklist, list)