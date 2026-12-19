"""
Core silence/evidence detection logic.

For every Decision in the universal core plus domain packs:
- If any keyword/extractor matches => EvidenceItem with exact span
- Otherwise status "Missing" with no span

Detect vague/hedge terms from KB and attach them:
- A vague term near a decision caps it at Unclear, modality "ambiguous"
- Hedges give "hypothetical" modality
"""
from __future__ import annotations
import re
from datetime import datetime, timezone
from typing import Optional
from ..contracts import (
    Decision, EvidenceItem, Span, Status, Modality, Source, VagueTerm, PreviousValue
)
from ._dev_kb import ALL_DECISIONS, DOMAIN_PACKS, VAGUE_TERMS, UNIVERSAL_DECISIONS
from .extractors import extract_all, ExtractedSpan
from .negation_modality import analyze_negation_modality


def now_iso() -> str:
    """Current timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def find_keyword_spans(text: str, keywords: list[str]) -> list[Span]:
    """
    Find all occurrences of keywords in text as whole words.
    Returns spans for each match.
    """
    spans = []
    for kw in keywords:
        # Word boundary regex for whole word matching
        pattern = r'\b' + re.escape(kw) + r'\b'
        for match in re.finditer(pattern, text, re.IGNORECASE):
            spans.append(Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            ))
    # Sort by start position, deduplicate overlapping
    spans.sort(key=lambda s: s.start)
    # Simple deduplication: keep first of overlapping spans
    deduped = []
    for span in spans:
        if not deduped or span.start >= deduped[-1].end:
            deduped.append(span)
    return deduped


def _same_sentence_window(text: str, start_idx: int, end_idx: int, window: int = 50) -> str:
    """Return text within `window` chars around [start_idx:end_idx] without crossing sentence boundaries."""
    sent_start = max(0, start_idx - window)
    sent_end = min(len(text), end_idx + window)
    for pos in range(start_idx - 1, sent_start - 1, -1):
        if text[pos] in ".!?\n":
            sent_start = pos + 1
            break
    for pos in range(end_idx, sent_end):
        if text[pos] in ".!?\n":
            sent_end = pos
            break
    return text[sent_start:sent_end].lower()


def find_vague_terms_near_span(text: str, span: Span, vague_terms: list[VagueTerm], window: int = 50, decision_id: str | None = None) -> list[VagueTerm]:
    """Find vague/hedge terms near a span (within the same sentence) relevant to decision_id."""
    window_text = _same_sentence_window(text, span.start, span.end, window)

    found = []
    for vt in vague_terms:
        pattern = r'\b' + re.escape(vt.term.lower()) + r'\b'
        if re.search(pattern, window_text):
            # Only include if decision_id matches or is None (generic)
            if vt.decision_id is None or vt.decision_id == decision_id:
                found.append(vt)
    return found


def build_evidence_for_decision(
    masked_text: str,
    decision: Decision,
    extracted_spans: list[ExtractedSpan],
    now: str,
    vague_terms: list[VagueTerm]
) -> EvidenceItem:
    """
    Build an EvidenceItem for a single decision.
    Checks keywords, extractors, vague terms, negation/modality.
    """
    # Try to find keyword spans
    keyword_spans = find_keyword_spans(masked_text, decision.keywords)

    # Try to find extractor spans for this decision
    extractor_spans = [es for es in extracted_spans if es.decision_id == decision.id]

    # Combine spans, preferring extractors (more specific) over keywords
    # Wrap keyword spans in a simple object with .span and .value for uniform handling
    class KeywordWrapper:
        def __init__(self, span: Span):
            self.span = span
            self.value = span.text

    # If we have extractors, use them exclusively (they're more specific)
    if extractor_spans:
        all_spans = extractor_spans
    else:
        all_spans = [KeywordWrapper(s) for s in keyword_spans]

    # Deduplicate by position
    all_spans.sort(key=lambda es: es.span.start)
    unique_spans = []
    for es in all_spans:
        if not unique_spans or es.span.start >= unique_spans[-1].span.end:
            unique_spans.append(es)

    if unique_spans:
        # Use the first (leftmost) span as the primary evidence
        primary = unique_spans[0]
        span = primary.span
        extracted_value = primary.value

        # Analyze negation and modality
        neg_mod = analyze_negation_modality(masked_text, span)

        # Check for vague/hedge terms near the span
        vague_terms_near = find_vague_terms_near_span(masked_text, span, vague_terms, decision_id=decision.id)
        vague_note = None
        modality = neg_mod.modality
        if vague_terms_near:
            vague_descs = [f"'{vt.term}' ({vt.kind})" for vt in vague_terms_near]
            vague_note = f"Vague/hedge terms nearby: {', '.join(vague_descs)}"
            # Vague terms cap modality to ambiguous
            if modality == "none":
                modality = "ambiguous"

        # Core decisions (universal tier) with any match (keyword or extractor) are implicitly required
        is_core_decision = decision.tier == "universal"
        # Check if primary came from keyword_spans (not extractor)
        is_from_keyword = hasattr(primary, 'span') and not hasattr(primary, 'extractor_type')
        is_from_extractor = hasattr(primary, 'extractor_type')

        if is_core_decision and (is_from_keyword or is_from_extractor) and modality == "none":
            modality = "required"

        # Determine initial status
        if neg_mod.negation_status:
            status: Status = "Unclear"
        elif modality == "hypothetical":
            status = "Unclear"
        elif modality == "ambiguous" or vague_terms_near:
            status = "Unclear"
        elif modality == "required" and not neg_mod.negation_status:
            status = "Confirmed"
        else:
            status = "Unclear"  # Default to Unclear for found but not clearly required

        # Build note
        note_parts = []
        if vague_note:
            note_parts.append(vague_note)
        if neg_mod.note:
            note_parts.append(neg_mod.note)
        if not note_parts:
            note_parts.append(f"Found via {'extractor' if primary in extractor_spans else 'keyword'}")

        return EvidenceItem(
            decision_id=decision.id,
            exact_text_span=span,
            extracted_value=extracted_value,
            negation_status=neg_mod.negation_status,
            modality=modality,
            verification_status=status,
            confidence=1.0 if status == "Confirmed" else 0.8,
            source="rules",
            timestamp=now,
            previous_values=[],
            note="; ".join(note_parts)
        )
    else:
        # No span found - Missing
        return EvidenceItem(
            decision_id=decision.id,
            exact_text_span=None,
            extracted_value=None,
            negation_status=False,
            modality="none",
            verification_status="Missing",
            confidence=1.0,
            source="rules",
            timestamp=now,
            previous_values=[],
            note="Not mentioned in request"
        )


def detect_domains(masked_text: str) -> list[str]:
    """Detect domains from text based on activate_on keywords and keywords."""
    detected = set()
    text_lower = masked_text.lower()

    for decision in ALL_DECISIONS:
        if decision.tier == "domain" and decision.domain:
            # Check activates_on first (explicit domain triggers)
            for trigger in decision.activates_on:
                if re.search(r'\b' + re.escape(trigger) + r'\b', text_lower):
                    detected.add(decision.domain)
                    break  # Found a trigger, no need to check more

            # If not detected yet, check keywords as fallback
            if decision.domain not in detected:
                for kw in decision.keywords:
                    if re.search(r'\b' + re.escape(kw) + r'\b', text_lower):
                        detected.add(decision.domain)
                        break

    return sorted(detected)


def get_active_decisions(domain: Optional[str]) -> list[Decision]:
    """Get all decisions active for the given domain (or all if None)."""
    decisions = list(UNIVERSAL_DECISIONS)  # Universal decisions always included
    if domain and domain in DOMAIN_PACKS:
        decisions.extend(DOMAIN_PACKS[domain])
    return decisions


def run_silence_analysis(
    masked_text: str,
    domain: Optional[str],
    now: str
) -> list[EvidenceItem]:
    """
    Run the full silence analysis: for each active decision, build evidence.
    """
    extracted_spans = extract_all(masked_text)
    active_decisions = get_active_decisions(domain)

    items = []
    for decision in active_decisions:
        item = build_evidence_for_decision(masked_text, decision, extracted_spans, now, VAGUE_TERMS)
        items.append(item)

    return items


def run_silence_analysis_with_kb(
    masked_text: str,
    decisions: list[Decision],
    vague_terms: list[VagueTerm],
    now: str
) -> list[EvidenceItem]:
    """
    Run silence analysis with explicit decisions and vague terms (for merge).
    """
    extracted_spans = extract_all(masked_text)

    items = []
    for decision in decisions:
        item = build_evidence_for_decision(masked_text, decision, extracted_spans, now, vague_terms)
        items.append(item)

    return items