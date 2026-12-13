"""
Main analyse function: pure function, deterministic, no
network, no globals mutated.
Timestamps injected via now() parameter so tests are
stable.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Optional, Callable
from ..contracts import (
    AnalyseResponse, Redaction, Meta, Span
)
from .silence import run_silence_analysis, detect_domains
from .trust_gate import apply_trust_gate
from .hidden_scope import find_hidden_scope
from .questions_brief import build_questions, build_brief


# Simple redaction patterns (email, phone, URL, etc.)
REDACTION_PATTERNS = [
    (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
     'email', '[EMAIL_{n}]'),
    (r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b', 'phone', '[PHONE_{n}]'),
    (r'https?://[^\s]+', 'url', '[URL_{n}]'),
    (r'\b\d{2,3}[-.\s]?\d{3}[-.\s]?\d{4}\b', 'upi', '[UPI_{n}]'),
    (r'@\w+', 'handle', '[HANDLE_{n}]'),
    (r'\b\d{10,}\b', 'number', '[NUMBER_{n}]'),
]


def mask_text(text: str) -> tuple[str, list[Redaction]]:
    """
    Mask PII in text and return masked_text + redactions
    list.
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
    kb: dict,  # Full KB dict from loader: {"decisions": [], "vague_terms": [], "hidden_triggers": []}
    now: Optional[Callable[[], str]] = None
) -> AnalyseResponse:
    """
    Pure analysis function.

    Args:
        masked_text: The text with PII already masked
        domain: Optional domain hint (e.g., "web")
        kb: Knowledge base dict with decisions, vague_terms, hidden_triggers
        now: Optional timestamp function for testing (defaults to now_iso)

    Returns:
        AnalyseResponse with all analysis results
    """
    timestamp_fn = now or now_iso
    timestamp = timestamp_fn()

    # Detect domains from text
    detected_domains = detect_domains(masked_text, kb["decisions"])
    if domain and domain not in detected_domains:
        detected_domains.append(domain)

    # Always run universal decisions (no domain)
    all_items = run_silence_analysis(masked_text, None, kb["decisions"], kb["vague_terms"], timestamp)

    # Run silence analysis for each detected domain
    for dom in detected_domains:
        dom_items = run_silence_analysis(masked_text, dom, kb["decisions"], kb["vague_terms"], timestamp)
        all_items.extend(dom_items)

    # Deduplicate by decision_id (keep first occurrence)
    seen = set()
    items = []
    for item in all_items:
        if item.decision_id not in seen:
            seen.add(item.decision_id)
            items.append(item)

    # Apply trust gate (span verification, status capping)
    trust_result = apply_trust_gate(masked_text, items, kb["vague_terms"])
    items = trust_result.items

    # Find hidden scope (universal triggers + triggers for active/detected domains)
    active_triggers = [
        t for t in kb["hidden_triggers"]
        if t.domain is None or t.domain in detected_domains
    ]
    hidden_scope = find_hidden_scope(masked_text, active_triggers)

    # Build questions
    questions = build_questions(items, kb["decisions"])

    # Build brief
    brief = build_brief(items, kb["decisions"])

    # Build meta
    meta = Meta(
        engine="rules",
        warnings=trust_result.warnings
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

    # Load KB (import here to avoid circular)
    from ..kb import load_kb
    kb = load_kb(domain, include_all_domains=(domain is None))

    # Run analysis
    response = analyse(masked_text, domain, kb, now)

    # Add redactions to response
    response.redactions = redactions

    return response