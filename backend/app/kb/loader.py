"""
Knowledge Base Loader - Loads decisions, vague terms, hidden triggers from JSON files.
Stub for now - will be implemented by Tapabrata.
"""
from __future__ import annotations
from pathlib import Path
from typing import Optional
from backend.app.contracts import Decision, VagueTerm, HiddenTrigger


def load_decisions(kb_dir: Path) -> list[Decision]:
    """Load all decisions from KB directory."""
    # TODO: Implement when KB JSON files are ready
    # For now, return empty list - engine uses _dev_kb.py
    return []


def load_vague_terms(kb_dir: Path) -> list[VagueTerm]:
    """Load vague terms from KB directory."""
    # TODO: Implement
    return []


def load_hidden_triggers(kb_dir: Path) -> list[HiddenTrigger]:
    """Load hidden triggers from KB directory."""
    # TODO: Implement
    return []


def load_all(kb_dir: Optional[Path] = None) -> tuple[list[Decision], list[VagueTerm], list[HiddenTrigger]]:
    """Load all KB data."""
    if kb_dir is None:
        kb_dir = Path(__file__).parent
    decisions = load_decisions(kb_dir)
    vague_terms = load_vague_terms(kb_dir)
    hidden_triggers = load_hidden_triggers(kb_dir)
    return decisions, vague_terms, hidden_triggers