"""
Main analyse function: pure function, deterministic, no network, no globals mutated.
Timestamps injected via now() parameter so tests are stable.
"""
from __future__ import annotations
import re
from datetime import datetime, timezone
from typing import Optional, Callable
from ..contracts import (
    AnalyseResponse, Redaction, Meta, Span
)
from ._dev_kb import ALL_DECISIONS
from .silence import run_silence_analysis, detect_domains
from .trust_gate import apply_trust_gate
from .hidden_scope import find_hidden_scope
from .questions_brief import build_questions, build_brief
from .contradictions import detect_contradictions


# Simple redaction patterns (email, phone, URL, etc.)
REDACTION_PATTERNS = [
    (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', 'email', '[EMAIL_{n}]'),
    (r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b', 'phone', '[PHONE_{n}]'),
    (r'https?://[^\s]+', 'url', '[URL_{n}]'),
    (r'\b\d{2,3}[-.\s]?\d{3}[-.\s]?\d{4}\b', 'upi', '[UPI_{n}]'),
    (r'@\w+', 'handle', '[HANDLE_{n}]'),
    (r'\b\d{10,}\b', 'number', '[NUMBER_{n}]'),
]


def mask_text(text: str) -> tuple[str, list[Redaction]]:
    """
    Mask PII in text and return masked_text + redactions list.
    Simple non-overlapping replacement.
    """
    masked = text
    redactions = []
    offset = 0
    counters = {'email': 0, 'phone': 0, 'url': 0, 'upi': 0, 'handle': 0, 'number': 0}

    # Sort patterns by priority (more specific first)
    for pattern, kind, placeholder_template in REDACTION_PATTERNS:
        matches = list(re.finditer(pattern, masked))
        for match in matches:
            start = match.start() + offset
            end = match.end() + offset
            original = match.group(0)

            counters[kind] += 1
            placeholder = placeholder_template.format(n=counters[kind])

            # Replace in masked text
            masked = masked[:start] + placeholder + masked[end:]
            offset += len(placeholder) - (end - start)

            redactions.append(Redaction(
                kind=kind,
                placeholder=placeholder,
                start=start,
                end=start + len(placeholder)
            ))

    return masked, redactions


def now_iso() -> str:
    """Current timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def analyse(
    masked_text: str,
    domain: Optional[str],
    kb_decisions: list,  # Accept decisions from KB (will be ALL_DECISIONS in practice)
    now: Optional[Callable[[], str]] = None
) -> AnalyseResponse:
    """
    Pure analysis function.

    Args:
        masked_text: The text with PII already masked
        domain: Optional domain hint (e.g., "web")
        kb_decisions: List of Decision objects from knowledge base
        now: Optional timestamp function for testing (defaults to now_iso)

    Returns:
        AnalyseResponse with all analysis results
    """
    timestamp_fn = now or now_iso
    timestamp = timestamp_fn()

    # Detect domains from text
    detected_domains = detect_domains(masked_text)
    if domain and domain not in detected_domains:
        detected_domains.append(domain)

    # Always run universal decisions (no domain)
    all_items = run_silence_analysis(masked_text, None, timestamp)

    # Run silence analysis for each detected domain
    for dom in detected_domains:
        items = run_silence_analysis(masked_text, dom, timestamp)
        all_items.extend(items)

    # Deduplicate by decision_id (keep first occurrence)
    seen = set()
    items = []
    for item in all_items:
        if item.decision_id not in seen:
            seen.add(item.decision_id)
            items.append(item)

    # Apply trust gate (span verification, status capping)
    trust_result = apply_trust_gate(masked_text, items)
    items = trust_result.items

    # Find hidden scope
    hidden_scope = find_hidden_scope(masked_text)

    # Build questions
    questions = build_questions(items, kb_decisions)

    # Build brief
    brief = build_brief(items, kb_decisions)

    # Detect contradicting scope statements
    contradiction_warnings = detect_contradictions(masked_text)

    # Build meta
    meta = Meta(
        engine="rules",
        warnings=list(trust_result.warnings) + contradiction_warnings
    )

    return AnalyseResponse(
        masked_text=masked_text,
        redactions=[],  # Redactions already applied before calling analyse
        detected_domains=detected_domains,
        points=items,
        hidden_scope=hidden_scope,
        questions=questions,
        brief=brief,
        meta=meta
    )


def analyse_full(
    text: str,
    session_id: str,
    domain: Optional[str] = None,
    ai_opt_in: bool = False,
    now: Optional[Callable[[], str]] = None
) -> AnalyseResponse:
    """
    Full analysis pipeline: mask -> analyse.
    This is the main entry point for the API.
    """
    # Mask PII first
    masked_text, redactions = mask_text(text)

    # Run analysis
    response = analyse(masked_text, domain, ALL_DECISIONS, now)

    # Add redactions to response
    response.redactions = redactions

    return response