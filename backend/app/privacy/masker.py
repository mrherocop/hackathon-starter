"""
PII masking module for BriefReady.

Replaces sensitive information with placeholders like [EMAIL_1], [PHONE_1], etc.
All offsets refer to the MASKED text (not the original).
"""

import re
import regex
from typing import List, Tuple
from backend.app.contracts import Redaction


# Compiled regex patterns with timeouts (using regex module for safety)
# Order matters: more specific patterns first to avoid conflicts
# Timeout is set via the timeout parameter in finditer/search

# UPI ID: name@bank (must come before email to avoid confusion)
# UPI handles typically end with short bank/PSP identifiers (no dots, no dashes), unlike email domains
# Use atomic group to prevent backtracking, then negative lookahead for dot or dash
UPI_PATTERN = regex.compile(
    r'\b([a-zA-Z0-9.\-_]{1,64})@(?>[a-zA-Z][a-zA-Z0-9]{2,20})(?![\.\-])'
)

# Email addresses
EMAIL_PATTERN = regex.compile(
    r'\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b'
)

# Phone numbers: Indian (+91) and international
# Matches: +91 9876543210, +91-9876543210, 9876543210, 98765 43210, +1-555-123-4567, +44 20 7946 0958, +1 (555) 123-4567, etc.
# Requires + prefix and at least one formatting char (space, dash, parenthesis) for international
# Indian mobile without +91 must not be part of a longer digit sequence
PHONE_PATTERN = regex.compile(
    r'(?:\+?91[\s-]?)?(?<!\d)(?:[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})(?!\d)|(?:\+\d{1,3}[\s-]?(?:\(\d{1,4}\)[\s-]?)?(?:\d{1,4}[\s-]?){2,5})'
)

# URLs (http/https/www)
URL_PATTERN = regex.compile(
    r'\b(?:https?://|www\.)[^\s<>"{}|\\^`\[\]]+'
)

# @handles (Twitter, Instagram, etc.)
HANDLE_PATTERN = regex.compile(
    r'(?<!\w)@([a-zA-Z0-9_]{1,30})\b'
)

# Long numeric IDs (10+ digits) - credit cards, order IDs, etc.
# But not phone numbers already caught above
NUMERIC_ID_PATTERN = regex.compile(
    r'\b\d{10,}\b'
)

# Timeout for regex operations (seconds)
REGEX_TIMEOUT = 1.0


# Pattern definitions with their placeholder prefixes
PATTERNS = [
    ("upi", UPI_PATTERN),
    ("email", EMAIL_PATTERN),
    ("phone", PHONE_PATTERN),
    ("url", URL_PATTERN),
    ("handle", HANDLE_PATTERN),
    ("number", NUMERIC_ID_PATTERN),
]


def mask(text: str) -> Tuple[str, List[Redaction]]:
    """
    Mask PII in text and return masked text with redaction info.

    Args:
        text: Original text that may contain PII

    Returns:
        Tuple of (masked_text, list_of_Redaction)
        Redaction offsets refer to the MASKED text.
    """
    if not text:
        return text, []

    # First pass: find all matches in original text
    # We need to track original positions and build masked text
    matches: List[Tuple[int, int, str, str]] = []  # (orig_start, orig_end, kind, matched_text)

    for kind, pattern in PATTERNS:
        for match in pattern.finditer(text, timeout=REGEX_TIMEOUT):
            start, end = match.span()
            matched = match.group(0)

            # Skip if this match overlaps with an already recorded match
            # (prefer earlier patterns in PATTERNS list)
            overlap = False
            for existing_start, existing_end, _, _ in matches:
                if not (end <= existing_start or start >= existing_end):
                    overlap = True
                    break
            if not overlap:
                matches.append((start, end, kind, matched))

    # Sort matches by original start position
    matches.sort(key=lambda x: x[0])

    # Build masked text and track redactions with masked offsets
    masked_parts: List[str] = []
    redactions: List[Redaction] = []
    counters: dict[str, int] = {}
    last_end = 0
    masked_offset = 0

    for orig_start, orig_end, kind, matched in matches:
        # Add text before this match
        before = text[last_end:orig_start]
        masked_parts.append(before)
        masked_offset += len(before)

        # Create placeholder
        counters[kind] = counters.get(kind, 0) + 1
        placeholder = f"[{kind.upper()}_{counters[kind]}]"

        # Add placeholder
        masked_parts.append(placeholder)

        # Record redaction with masked offsets
        redaction_start = masked_offset
        redaction_end = masked_offset + len(placeholder)
        redactions.append(Redaction(
            kind=kind,
            placeholder=placeholder,
            start=redaction_start,
            end=redaction_end
        ))

        masked_offset = redaction_end
        last_end = orig_end

    # Add remaining text
    masked_parts.append(text[last_end:])

    masked_text = "".join(masked_parts)
    return masked_text, redactions


def unmask(masked_text: str, redactions: List[Redaction], original_values: dict[str, str]) -> str:
    """
    Restore original values from a masked text (for testing/debugging).

    Args:
        masked_text: Text with placeholders
        redactions: List of redactions from mask()
        original_values: Mapping of placeholder -> original value

    Returns:
        Text with placeholders replaced by original values
    """
    # Sort redactions by start offset descending to replace from end
    sorted_redactions = sorted(redactions, key=lambda r: r.start, reverse=True)
    result = masked_text
    for redaction in sorted_redactions:
        original = original_values.get(redaction.placeholder, redaction.placeholder)
        result = result[:redaction.start] + original + result[redaction.end:]
    return result