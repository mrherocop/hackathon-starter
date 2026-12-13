"""
Knowledge base loader for BriefReady.

Loads domain-specific decisions, vague terms, and hidden triggers from JSON files.
"""

import json
from pathlib import Path
from typing import Any

from backend.app.contracts import Decision, VagueTerm, HiddenTrigger


# Path to KB directory
KB_DIR = Path(__file__).parent


def load_decisions(domain: str | None = None, include_all_domains: bool = False) -> list[Decision]:
    """
    Load decision definitions from JSON files.

    Args:
        domain: Optional domain filter ("web", "ecommerce", "design", "writing")
                If None and include_all_domains is False, loads only universal decisions.
        include_all_domains: If True and domain is None, also loads all domain-specific decision packs.

    Returns:
        List of Decision objects
    """
    decisions = []

    # Load universal decisions
    universal_path = KB_DIR / "universal_decisions.json"
    if universal_path.exists():
        with open(universal_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            for item in data:
                decisions.append(Decision(**item))

    # Load domain-specific decisions
    if domain:
        domain_path = KB_DIR / f"{domain}_decisions.json"
        if domain_path.exists():
            with open(domain_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                for item in data:
                    decisions.append(Decision(**item))
    elif include_all_domains:
        for domain_path in sorted(KB_DIR.glob("*_decisions.json")):
            if domain_path.name == "universal_decisions.json":
                continue
            with open(domain_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                for item in data:
                    decisions.append(Decision(**item))

    return decisions


def load_vague_terms() -> list[VagueTerm]:
    """Load vague/hedge term definitions."""
    path = KB_DIR / "vague_terms.json"
    if not path.exists():
        return []

    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
        return [VagueTerm(**item) for item in data]


def load_hidden_triggers(domain: str | None = None, include_all_domains: bool = False) -> list[HiddenTrigger]:
    """
    Load hidden scope triggers.

    Args:
        domain: Optional domain filter
        include_all_domains: If True and domain is None, also loads all domain-specific hidden trigger packs.

    Returns:
        List of HiddenTrigger objects
    """
    triggers = []

    # Load universal triggers
    universal_path = KB_DIR / "universal_hidden.json"
    if universal_path.exists():
        with open(universal_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            for item in data:
                triggers.append(HiddenTrigger(**item))

    # Load domain-specific triggers
    if domain:
        domain_path = KB_DIR / f"{domain}_hidden.json"
        if domain_path.exists():
            with open(domain_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                for item in data:
                    triggers.append(HiddenTrigger(**item))
    elif include_all_domains:
        for domain_path in sorted(KB_DIR.glob("*_hidden.json")):
            if domain_path.name == "universal_hidden.json":
                continue
            with open(domain_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                for item in data:
                    triggers.append(HiddenTrigger(**item))

    return triggers


def load_kb(domain: str | None = None, include_all_domains: bool = False) -> dict[str, Any]:
    """
    Load complete knowledge base for a domain.

    Args:
        domain: Optional domain filter
        include_all_domains: If True and domain is None, include all domain-specific packs.

    Returns:
        Dict with 'decisions', 'vague_terms', 'hidden_triggers'
    """
    return {
        "decisions": load_decisions(domain, include_all_domains=include_all_domains),
        "vague_terms": load_vague_terms(),
        "hidden_triggers": load_hidden_triggers(domain, include_all_domains=include_all_domains),
    }