"""
Rule-based contradiction detector for BriefReady.

Pure Python, zero network imports, deterministic.
Flags conflicting scope statements inside a single client request so impossible
or incompatible expectations are surfaced before quoting.
"""

from __future__ import annotations

import re

# Each rule: (id, pattern_a, pattern_b, warning_message)
CONTRADICTION_RULES: list[tuple[str, str, str, str]] = [
    (
        "single_page_vs_large_scope",
        r"\b(?:single|one|1)[\s-]*(?:landing\s+)?page\b|\blanding\s+page\s+only\b",
        r"\b(?:multi[\s-]?vendor|marketplace|full\s+e[\s-]?commerce|online\s+store|50\+?\s*products|20\+?\s*pages)\b",
        "Conflicting scope: request asks for a single landing page alongside a large marketplace/multi-page scope.",
    ),
    (
        "static_vs_dynamic_auth",
        r"\b(?:static\s+(?:site|website|html)|no\s+backend|frontend\s+only)\b",
        r"\b(?:user\s+(?:login|auth|authentication|accounts)|admin\s+(?:panel|dashboard)|database|real[\s-]?time\s+chat|payment\s+gateway)\b",
        "Conflicting architecture: 'static / no backend' conflicts with dynamic features (auth, admin, database, chat, or payments).",
    ),
    (
        "tiny_deadline_vs_large_scope",
        r"\b(?:today|tomorrow|24\s*hours?|in\s+1\s+day|within\s+1\s+day|overnight)\b",
        r"\b(?:e[\s-]?commerce|marketplace|multi[\s-]?vendor|mobile\s+app|saas|admin\s+dashboard|payment\s+integration)\b",
        "Tight timeline conflict: 1-day/ASAP delivery conflicts with a large multi-feature scope.",
    ),
    (
        "tiny_budget_vs_large_scope",
        r"(?:\$\s*(?:50|100|150|200)\b|₹\s*(?:1000|2000|3000|5000|10000)\b)",
        r"\b(?:e[\s-]?commerce|marketplace|multi[\s-]?vendor|saas|mobile\s+app|custom\s+crm)\b",
        "Budget/scope mismatch: very low stated budget conflicts with a complex application scope.",
    ),
]


def detect_contradictions(masked_text: str) -> list[str]:
    """Return human-readable contradiction warnings found in masked_text."""
    if not masked_text:
        return []
    warnings: list[str] = []
    for _rule_id, pat_a, pat_b, message in CONTRADICTION_RULES:
        if re.search(pat_a, masked_text, re.IGNORECASE) and re.search(pat_b, masked_text, re.IGNORECASE):
            warnings.append(f"[Contradiction] {message}")
    return warnings
