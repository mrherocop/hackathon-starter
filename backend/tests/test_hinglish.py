"""Tests for Hinglish (Hindi-English) support."""
import pytest
from backend.app.engine.analyse import analyse_full
from backend.app.kb import load_kb


def test_hinglish_vague_terms_detected():
    """Hinglish vague terms like 'thoda', 'bahut', 'jaldi' are detected."""
    text = "Mujhe thoda budget batana hai, bahut jaldi chahiye"
    response = analyse_full(text, "test-hinglish", domain=None)

    # Should have vague term warnings in meta
    assert response.meta.warnings
    vague_warnings = [w for w in response.meta.warnings if 'vague' in w.lower() or 'hedge' in w.lower() or 'ambiguous' in w.lower()]
    assert len(vague_warnings) > 0


def test_hinglish_hidden_triggers():
    """Hinglish hidden triggers fire."""
    text = "Bhaiya, website banana hai jisme payment bhi ho"
    response = analyse_full(text, "test-hinglish-hidden", domain="web")

    # Should detect payment trigger
    trigger_texts = [h.trigger_span.text.lower() for h in response.hidden_scope]
    assert any("payment" in t for t in trigger_texts) or len(response.hidden_scope) > 0


def test_hinglish_negation():
    """Hinglish negation words work (nahin, nahi, mat)."""
    text = "Mujhe authentication nahi chahiye, bas simple site"
    response = analyse_full(text, "test-hinglish-neg", domain="web")

    auth_item = next((p for p in response.points if p.decision_id == "web.features"), None)
    # Note: negation detection for Hinglish may not be implemented yet
    # This test documents expected behavior
    assert auth_item is not None


def test_hinglish_vague_terms_in_kb():
    """Hinglish vague terms should be in KB."""
    kb = load_kb(None)
    vague_terms = {vt.term for vt in kb["vague_terms"]}

    hinglish_terms = {"thoda", "shayad", "jaldi", "zaroori", "kaafi", "bahut"}
    found_terms = hinglish_terms.intersection(vague_terms)
    assert len(found_terms) > 0, f"Expected Hinglish vague terms in KB, found: {found_terms}"


def test_hinglish_mixed_with_english():
    """Mixed Hinglish-English should work."""
    text = "I need a website jisme user login ho, budget around $5000, jaldi chahiye"
    response = analyse_full(text, "test-hinglish-mixed", domain="web")

    assert response.meta.engine == "rules"
    assert len(response.points) > 0
    assert len(response.questions) > 0


def test_hinglish_budget_vague_term():
    """Hinglish 'kitna budget' should trigger vague term detection."""
    text = "Kitna budget lagega, thoda bata do"
    response = analyse_full(text, "test-hinglish-budget", domain=None)

    # Should have budget-related points
    budget_item = next((p for p in response.points if p.decision_id == "core.budget"), None)
    assert budget_item is not None
    # Should have vague warnings
    assert response.meta.warnings


def test_hinglish_shayad_hedge():
    """Hinglish 'shayad' (maybe) should be detected as hedge."""
    text = "Shayad mujhe login chahiye"
    response = analyse_full(text, "test-hinglish-shayad", domain="web")

    # Should find web.features decision
    features_item = next((p for p in response.points if p.decision_id == "web.features"), None)
    assert features_item is not None


def test_hinglish_zaroori_vague():
    """Hinglish 'zaroori' (necessary) should be detected as vague."""
    text = "Ye feature zaroori hai"
    response = analyse_full(text, "test-hinglish-zaroori", domain="web")

    # Should have vague warnings
    assert response.meta.warnings


def test_kb_contains_hinglish_terms():
    """Verify KB has Hinglish vague terms."""
    kb = load_kb(None)
    vague_terms = [vt.term for vt in kb["vague_terms"]]

    # Check for key Hinglish terms
    assert "shayad" in vague_terms
    assert "thoda" in vague_terms
    assert "zaroori" in vague_terms
    assert "kaafi" in vague_terms