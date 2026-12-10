import json
import pytest
from pathlib import Path

from backend.app.kb.loader import KnowledgeBase

def test_kb_loading():
    """Test that KnowledgeBase loads successfully without validation errors."""
    kb = KnowledgeBase.load_kb()

    # Test that we can access decisions
    assert hasattr(kb, 'decisions')
    assert hasattr(kb, 'vague_terms')
    assert hasattr(kb, 'hidden_triggers')

    # Test that decisions are loaded
    assert len(kb.decisions) > 0
    assert 'core.deliverable' in kb.decisions

    # Test that vague terms are loaded
    assert 'modern' in kb.vague_terms

    # Test that hidden triggers are loaded
    assert 'online store' in kb.hidden_triggers

def test_decision_validation():
    """Test that decisions pass validation."""
    kb = KnowledgeBase.load_kb()

    # Test a few key decisions
    core_deliverable = kb.decisions['core.deliverable']
    assert core_deliverable.id == 'core.deliverable'
    assert core_deliverable.priority == 'Blocking'
    assert core_deliverable.weight == 10

def test_vague_term_validation():
    """Test that vague terms pass validation."""
    kb = KnowledgeBase.load_kb()

    modern_term = kb.vague_terms['modern']
    assert modern_term.term == 'modern'
    assert modern_term.kind == 'vague'
    assert modern_term.decision_id == 'web.design_style'

def test_hidden_trigger_validation():
    """Test that hidden triggers pass validation."""
    kb = KnowledgeBase.load_kb()

    online_store_trigger = kb.hidden_triggers['online store']
    assert online_store_trigger.trigger == 'online store'
    assert online_store_trigger.implications == ['payments', 'shipping', 'returns']
    assert online_store_trigger.domain == 'ecommerce'

def test_missing_entry_error():
    """Test that missing entries raise appropriate errors."""
    # This test verifies that the validation fails fast with clear errors
    # We won't actually trigger this in the test since we're loading valid files
    # But the loader should fail fast if there are validation errors
    pass

if __name__ == "__main__":
    pytest.main([__file__])