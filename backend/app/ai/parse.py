"""
Parse and validate AI JSON responses.

Handles:
- JSON parsing with error recovery
- Schema validation against EvidenceItem contract
- Span verification against masked_text
- Filtering out invalid/hallucinated suggestions
"""
from __future__ import annotations

import json
import re
from typing import Optional

from ..contracts import EvidenceItem, Span, Status, Modality, Source, Decision, VagueTerm


class AIParseError(Exception):
    """Raised when AI response cannot be parsed or validated."""
    pass


def parse_ai_json(
    ai_response: str,
    masked_text: str,
    decisions: list[Decision],
    vague_terms: list[VagueTerm]
) -> list[EvidenceItem]:
    """
    Parse AI JSON response into validated EvidenceItem list.

    Args:
        ai_response: Raw text from AI (should be JSON array)
        masked_text: The masked text for span verification
        decisions: Decision list for decision_id validation
        vague_terms: Vague terms for modality capping

    Returns:
        List of validated EvidenceItem objects

    Raises:
        AIParseError: If JSON is invalid or no valid items found
    """
    # Try to extract JSON from response (handles markdown code blocks)
    json_text = extract_json(ai_response)
    if not json_text:
        raise AIParseError("No JSON found in AI response")

    try:
        raw_items = json.loads(json_text)
    except json.JSONDecodeError as e:
        raise AIParseError(f"Invalid JSON: {e}")

    if not isinstance(raw_items, list):
        raise AIParseError("AI response must be a JSON array")

    # Validate each item
    decision_ids = {d.id for d in decisions}
    valid_items = []

    for idx, raw in enumerate(raw_items):
        try:
            item = validate_and_build_item(raw, masked_text, decision_ids, vague_terms, idx)
            if item:
                valid_items.append(item)
        except Exception as e:
            # Log but continue - don't fail entire batch for one bad item
            print(f"[AI Parse] Skipping item {idx}: {e}")
            continue

    if not valid_items:
        raise AIParseError("No valid items after validation")

    return valid_items


def extract_json(text: str) -> Optional[str]:
    """Extract JSON from text, handling markdown code blocks."""
    # Try to find ```json ... ``` or ``` ... ```
    code_block = re.search(r'```(?:json)?\s*(\[.*?\])\s*```', text, re.DOTALL)
    if code_block:
        return code_block.group(1).strip()

    # Try to find bare array
    array_match = re.search(r'(\[.*?\])', text, re.DOTALL)
    if array_match:
        return array_match.group(1).strip()

    return None


def validate_and_build_item(
    raw: dict,
    masked_text: str,
    decision_ids: set[str],
    vague_terms: list[VagueTerm],
    idx: int
) -> Optional[EvidenceItem]:
    """Validate a single raw item and build EvidenceItem."""
    # Required fields
    decision_id = raw.get("decision_id")
    if not decision_id or decision_id not in decision_ids:
        raise ValueError(f"Invalid or missing decision_id: {decision_id}")

    # Span validation
    span_data = raw.get("exact_text_span")
    if not span_data:
        raise ValueError("Missing exact_text_span")

    span = validate_span(span_data, masked_text)
    if not span:
        raise ValueError(f"Span verification failed for decision {decision_id}")

    # Status validation
    status = raw.get("verification_status")
    if status not in ("Confirmed", "Unclear", "Missing", "Needs confirmation"):
        raise ValueError(f"Invalid status: {status}")

    # Modality validation
    modality = raw.get("modality", "none")
    if modality not in ("required", "optional", "hypothetical", "ambiguous", "none"):
        raise ValueError(f"Invalid modality: {modality}")

    # Negation
    negation = bool(raw.get("negation_status", False))

    # Confidence
    confidence = float(raw.get("confidence", 0.5))
    confidence = max(0.0, min(1.0, confidence))

    # Extracted value
    extracted_value = raw.get("extracted_value")
    if extracted_value is None:
        extracted_value = ""

    # Note
    note = raw.get("note", "")

    # Apply vague term capping (same as trust gate)
    if status == "Confirmed" and not negation:
        vague_near = find_vague_terms_near_span(masked_text, span, vague_terms, decision_id)
        if vague_near:
            status = "Unclear"
            modality = "ambiguous"
            confidence = min(confidence, 0.6)
            vague_descs = [f"'{vt.term}' ({vt.kind})" for vt in vague_near]
            note = f"{note}; AI: Vague terms nearby: {', '.join(vague_descs)}".strip("; ")

    # Cap Confirmed at Unclear if modality not required
    if status == "Confirmed" and modality != "required":
        status = "Unclear"
        confidence = min(confidence, 0.7)
        note = f"{note}; AI: Modality '{modality}' not required".strip("; ")

    # Cap if negated
    if status == "Confirmed" and negation:
        status = "Unclear"
        confidence = min(confidence, 0.5)
        note = f"{note}; AI: Negated".strip("; ")

    return EvidenceItem(
        decision_id=decision_id,
        exact_text_span=span,
        extracted_value=extracted_value,
        negation_status=negation,
        modality=modality,
        verification_status=status,
        confidence=confidence,
        source="ai",
        timestamp="",  # Will be set by caller
        previous_values=[],
        note=note
    )


def validate_span(span_data: dict, masked_text: str) -> Optional[Span]:
    """Validate span coordinates match masked_text exactly."""
    try:
        start = int(span_data.get("start", -1))
        end = int(span_data.get("end", -1))
        text = span_data.get("text", "")
        origin = span_data.get("origin", "request")

        if start < 0 or end > len(masked_text) or start >= end:
            return None

        actual = masked_text[start:end]
        if actual != text:
            return None

        return Span(text=text, start=start, end=end, origin=origin)
    except Exception:
        return None


def find_vague_terms_near_span(
    masked_text: str,
    span: Span,
    vague_terms: list[VagueTerm],
    decision_id: str,
    window: int = 50
) -> list[VagueTerm]:
    """Find vague terms near span (mirrors trust_gate logic)."""
    start = max(0, span.start - window)
    end = min(len(masked_text), span.end + window)
    window_text = masked_text[start:end].lower()

    found = []
    for vt in vague_terms:
        if vt.decision_id is None or vt.decision_id == decision_id:
            pattern = r'\b' + re.escape(vt.term.lower()) + r'\b'
            if re.search(pattern, window_text):
                found.append(vt)
    return found