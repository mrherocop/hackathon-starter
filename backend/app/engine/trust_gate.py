"""
Trust Gate: guards spans against hallucination and enforces status rules.

Rules:
1. Downgrade any item whose span text is not exactly masked_text[start:end] (to Missing, span removed)
2. Cap Confirmed at Unclear unless:
   - modality == "required"
   - negation_status is false
   - no unresolved vague term applies
3. Hedges ("maybe", "around", "shayad") cap at Unclear
4. Vague terms near a decision cap it at Unclear, modality "ambiguous"
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Optional
from ..contracts import EvidenceItem, Span, Status, Modality, VagueTerm
from ._dev_kb import VAGUE_TERMS


@dataclass
class TrustGateResult:
    items: list[EvidenceItem]
    warnings: list[str]


def verify_span(masked_text: str, item: EvidenceItem) -> tuple[bool, Optional[str]]:
    """
    Verify that item.exact_text_span matches masked_text exactly.
    Returns (is_valid, warning_message).
    """
    if item.exact_text_span is None:
        # Missing items don't have spans - that's valid
        return True, None

    span = item.exact_text_span
    if span.start < 0 or span.end > len(masked_text) or span.start > span.end:
        return False, f"Invalid span indices: [{span.start}, {span.end}] for text length {len(masked_text)}"

    actual_text = masked_text[span.start:span.end]
    if actual_text != span.text:
        return False, f"Span mismatch: expected '{span.text}', got '{actual_text}' at [{span.start}:{span.end}]"

    return True, None


def find_vague_terms_near_span(
    masked_text: str,
    span: Span,
    window: int = 50,
    decision_id: str | None = None,
    vague_terms: list[VagueTerm] | None = None,
) -> list[VagueTerm]:
    """Find vague/hedge terms near a span (within the same sentence) relevant to decision_id."""
    sent_start = max(0, span.start - window)
    sent_end = min(len(masked_text), span.end + window)
    for pos in range(span.start - 1, sent_start - 1, -1):
        if masked_text[pos] in ".!?\n":
            sent_start = pos + 1
            break
    for pos in range(span.end, sent_end):
        if masked_text[pos] in ".!?\n":
            sent_end = pos
            break
    window_text = masked_text[sent_start:sent_end].lower()

    terms_source = vague_terms if vague_terms is not None else VAGUE_TERMS
    found = []
    for vt in terms_source:
        # Simple word boundary check
        pattern = r'\b' + re.escape(vt.term.lower()) + r'\b'
        if re.search(pattern, window_text):
            # Only include if decision_id matches or is None (generic)
            if vt.decision_id is None or vt.decision_id == decision_id:
                found.append(vt)
    return found


import re


def apply_trust_gate(
    masked_text: str,
    items: list[EvidenceItem],
    vague_terms: list[VagueTerm] | None = None,
) -> TrustGateResult:
    """
    Apply trust gate rules to evidence items.
    """
    warnings = []
    result_items = []

    for item in items:
        # Rule 1: Verify span matches masked_text exactly
        is_valid, warning = verify_span(masked_text, item)
        if not is_valid:
            warnings.append(f"[{item.decision_id}] {warning}")
            # Downgrade to Missing, remove span
            result_items.append(EvidenceItem(
                decision_id=item.decision_id,
                exact_text_span=None,
                extracted_value=None,
                negation_status=item.negation_status,
                modality=item.modality,
                verification_status="Missing",
                confidence=1.0,
                source=item.source,
                timestamp=item.timestamp,
                previous_values=item.previous_values,
                note=f"Span verification failed: {warning}"
            ))
            continue

        # Rule 2 & 3: Cap Confirmed at Unclear based on modality, negation, vague terms
        new_status = item.verification_status
        new_modality = item.modality
        new_note = item.note
        confidence = item.confidence

        # Check vague/hedge terms near span for ALL items with spans (not just Confirmed)
        if item.exact_text_span is not None:
            matched_vague = find_vague_terms_near_span(
                masked_text,
                item.exact_text_span,
                decision_id=item.decision_id,
                vague_terms=vague_terms,
            )
            if matched_vague:
                vague_descs = [f"'{vt.term}' ({vt.kind})" for vt in matched_vague]
                # Add to warnings
                warnings.append(f"[{item.decision_id}] Vague/hedge terms nearby: {', '.join(vague_descs)}")
                # If currently Confirmed, cap at Unclear
                if item.verification_status == "Confirmed":
                    new_status = "Unclear"
                    confidence = min(confidence, 0.6)
                    new_modality = "ambiguous"
                    note_parts = [item.note] if item.note else []
                    note_parts.append(f"Vague/hedge terms nearby: {', '.join(vague_descs)} - capped at Unclear")
                    new_note = "; ".join(note_parts)

        if item.verification_status == "Confirmed":
            # Check negation
            if item.negation_status:
                new_status = "Unclear"
                confidence = min(confidence, 0.5)
                note_parts = [item.note] if item.note else []
                note_parts.append("Negated - capped at Unclear")
                new_note = "; ".join(note_parts)

            # Check modality
            elif item.modality not in ("required",):
                new_status = "Unclear"
                confidence = min(confidence, 0.7)
                note_parts = [item.note] if item.note else []
                note_parts.append(f"Modality '{item.modality}' not required - capped at Unclear")
                new_note = "; ".join(note_parts)

        result_items.append(EvidenceItem(
            decision_id=item.decision_id,
            exact_text_span=item.exact_text_span,
            extracted_value=item.extracted_value,
            negation_status=item.negation_status,
            modality=new_modality,
            verification_status=new_status,
            confidence=confidence,
            source=item.source,
            timestamp=item.timestamp,
            previous_values=item.previous_values,
            note=new_note
        ))

    return TrustGateResult(items=result_items, warnings=warnings)