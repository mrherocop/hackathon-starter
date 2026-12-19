"""
Negation and Modality detection (MINIMAL v1).
Fixed word lists only. No NLP libraries.

Rules documented in comments:
- Negation patterns: "no <x>", "without <x>", "don't need <x>", "not <x>"
- Modality: "must/need/should" => required; "would be nice/optional/maybe" => optional/hypothetical
"""
from __future__ import annotations
import re
from dataclasses import dataclass
from typing import Optional
from ..contracts import Span, Modality


@dataclass
class NegationModalityResult:
    """Result of negation and modality analysis for a span."""
    negation_status: bool
    modality: Modality
    note: Optional[str] = None


# Negation patterns (regex, description)
# Ordered by specificity - more specific patterns first
NEGATION_PATTERNS = [
    # "no <noun>" - e.g., "no login", "no payment"
    (r"\bno\s+(\w+)", "no_noun"),
    # "without <noun>" - e.g., "without login", "without payment"
    (r"\bwithout\s+(\w+)", "without_noun"),
    # "don't need <noun>", "dont need <noun>" - e.g., "don't need login"
    (r"\bdont?\s+need\s+(\w+)", "dont_need"),
    # "not <noun>" - e.g., "not required", "not needed"
    (r"\bnot\s+(\w+)", "not_adj"),
    # "no need for <noun>"
    (r"\bno\s+need\s+for\s+(\w+)", "no_need_for"),
    # "skip <noun>"
    (r"\bskip\s+(\w+)", "skip"),
    # "exclude <noun>"
    (r"\bexclude\s+(\w+)", "exclude"),
]

# Modality patterns (regex, modality, description)
# Ordered by specificity
MODALITY_PATTERNS = [
    # Required: "must have", "must include", "need to have", "should have", "required", "mandatory"
    (r"\bmust\s+(?:have|include|be)", "required", "must_have"),
    (r"\bneed\s+to\s+(?:have|include|be)", "required", "need_to_have"),
    (r"\bshould\s+(?:have|include|be)", "required", "should_have"),
    (r"\brequired\b", "required", "required"),
    (r"\bmandatory\b", "required", "mandatory"),
    (r"\bessential\b", "required", "essential"),
    # Optional: "optional", "nice to have", "would be nice", "could have"
    (r"\boptional\b", "optional", "optional"),
    (r"\bnice\s+to\s+have\b", "optional", "nice_to_have"),
    (r"\bwould\s+be\s+nice\b", "optional", "would_be_nice"),
    (r"\bcould\s+(?:have|include|be)\b", "optional", "could_have"),
    # Hypothetical: "maybe", "perhaps", "might", "possibly"
    (r"\bmaybe\b", "hypothetical", "maybe"),
    (r"\bperhaps\b", "hypothetical", "perhaps"),
    (r"\bmight\s+(?:have|include|be)\b", "hypothetical", "might"),
    (r"\bpossibly\b", "hypothetical", "possibly"),
]


def _sentence_bounds(text: str, start_idx: int, end_idx: int, window: int = 100) -> tuple[int, int]:
    """Clamp [start_idx - window, end_idx + window] to the same sentence."""
    left = max(0, start_idx - window)
    right = min(len(text), end_idx + window)
    for pos in range(start_idx - 1, left - 1, -1):
        if text[pos] in ".!?\n":
            left = pos + 1
            break
    for pos in range(end_idx, right):
        if text[pos] in ".!?\n":
            right = pos
            break
    return left, right


def check_negation(text: str, span: Span) -> tuple[bool, Optional[str]]:
    """
    Check if the span is negated in the text.
    Searches up to `span.end` within the same sentence so patterns like
    "no login", "without payments", "don't need auth" match the span itself.
    """
    sent_start, _ = _sentence_bounds(text, span.start, span.end, window=100)
    check_window = text[sent_start:span.end]
    span_text_lower = span.text.lower()
    span_words = set(re.findall(r"\w+", span_text_lower))

    for pattern, desc in NEGATION_PATTERNS:
        for match in re.finditer(pattern, check_window, re.IGNORECASE):
            negated_word = match.group(1).lower()
            if negated_word in span_words or negated_word in span_text_lower:
                return True, f"Negated by '{match.group(0)}' ({desc})"

    return False, None


def check_modality(text: str, span: Span) -> tuple[Modality, Optional[str]]:
    """
    Check modality of the span in the text (clamped to the same sentence).
    Returns (modality, note).
    """
    left, right = _sentence_bounds(text, span.start, span.end, window=50)
    window = text[left:right]

    for pattern, modality, desc in MODALITY_PATTERNS:
        if re.search(pattern, window, re.IGNORECASE):
            return modality, f"Modality '{modality}' detected by '{pattern}' ({desc})"

    return "none", None


def analyze_negation_modality(text: str, span: Span) -> NegationModalityResult:
    """
    Analyze both negation and modality for a span.
    """
    negation_status, neg_note = check_negation(text, span)
    modality, mod_note = check_modality(text, span)

    notes = []
    if neg_note:
        notes.append(neg_note)
    if mod_note:
        notes.append(mod_note)

    return NegationModalityResult(
        negation_status=negation_status,
        modality=modality,
        note="; ".join(notes) if notes else None
    )