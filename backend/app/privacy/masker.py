"""
PII Masking utilities.
Pure Python, no network calls.
"""
from __future__ import annotations
import re
from dataclasses import dataclass
from typing import Optional
from backend.app.contracts import Redaction


@dataclass
class MaskResult:
    masked_text: str
    redactions: list[Redaction]


# PII Patterns - ordered by specificity
PII_PATTERNS = [
    # Email addresses
    (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', 'email'),
    # Phone numbers (various formats)
    (r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b', 'phone'),
    # URLs
    (r'https?://[^\s]+', 'url'),
    # UPI IDs (simplified)
    (r'\b[\w.-]+@(?:okhdfcbank|okaxis|oksbi|okicici|ybl|ibl|paytm|phonepe|gpay|upi)\b', 'upi'),
    # Social handles (@username)
    (r'(?<!\w)@[A-Za-z0-9_]{1,30}\b', 'handle'),
    # Long numbers (credit cards, etc.) - 10+ digits
    (r'\b\d{10,}\b', 'number'),
]


def mask_pii(text: str) -> MaskResult:
    """
    Mask PII in text and return masked text with redactions.
    """
    masked = text
    redactions = []
    offset = 0
    counters = {kind: 0 for _, kind in PII_PATTERNS}

    for pattern, kind in PII_PATTERNS:
        matches = list(re.finditer(pattern, masked, re.IGNORECASE))
        for match in matches:
            start = match.start() + offset
            end = match.end() + offset
            original = match.group(0)

            counters[kind] += 1
            placeholder = f"[{kind.upper()}_{counters[kind]}]"

            masked = masked[:start] + placeholder + masked[end:]
            offset += len(placeholder) - (end - start)

            redactions.append(Redaction(
                kind=kind,
                placeholder=placeholder,
                start=start,
                end=start + len(placeholder)
            ))

    return MaskResult(masked_text=masked, redactions=redactions)


def unmask_pii(masked_text: str, redactions: list[Redaction], original_values: dict[str, str]) -> str:
    """
    Restore original values from masked text using redactions map.
    original_values maps placeholder -> original value.
    """
    result = masked_text
    # Sort by start descending to avoid offset issues
    for red in sorted(redactions, key=lambda r: r.start, reverse=True):
        original = original_values.get(red.placeholder)
        if original:
            result = result[:red.start] + original + result[red.end:]
    return result