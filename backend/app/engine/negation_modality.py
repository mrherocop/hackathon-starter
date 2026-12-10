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
from backend.app.contracts import Span, Modality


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


def check_negation(text: str, span: Span) -> tuple[bool, Optional[str]]:
    """
    Check if the span is negated in the text.
    Returns (is_negated, note).
    """
    # Look for negation patterns before the span
    before_text = text[:span.start]

    # Check last 100 chars before span for negation
    check_window = before_text[-100:] if len(before_text) > 100 else before_text

    for pattern, desc in NEGATION_PATTERNS:
        match = re.search(pattern, check_window, re.IGNORECASE)
        if match:
            # Check if the captured noun matches something in our span
            negated_word = match.group(1).lower()
            span_text_lower = span.text.lower()
            # Simple heuristic: if negated word appears in span text or is a key term
            if negated_word in span_text_lower or any(negated_word in kw for kw in span_text_lower.split()):
                return True, f"Negated by '{match.group(0)}' ({desc})"

    return False, None


def check_modality(text: str, span: Span) -> tuple[Modality, Optional[str]]:
    """
    Check modality of the span in the text.
    Returns (modality, note).
    """
    # Look at window around the span (50 chars before, 50 after)
    start = max(0, span.start - 50)
    end = min(len(text), span.end + 50)
    window = text[start:end]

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