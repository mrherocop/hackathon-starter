"""
AI Enhancement integration: merge AI suggestions with rules results.

Pure function, no network, deterministic given same inputs.
Applies trust gate to AI suggestions, then merges with rules items.
"""
from __future__ import annotations

from typing import Optional, Callable
from datetime import datetime, timezone

from ..contracts import EvidenceItem, AIEnhanceRequest
from .trust_gate import apply_trust_gate, TrustGateResult


def now_iso() -> str:
    """Current timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def merge_ai_suggestions(
    rules_items: list[EvidenceItem],
    ai_suggestions: list[EvidenceItem],
    masked_text: str,
    vague_terms: list,
    now: Optional[Callable[[], str]] = None
) -> list[EvidenceItem]:
    """
    Merge AI suggestions with rules engine results.

    Rules:
    1. AI suggestions go through trust gate first
    2. For each decision_id:
       - If rules has Confirmed -> keep rules (source="rules")
       - If rules has Unclear/Missing and AI has Confirmed -> use AI (source="ai")
       - If both Unclear -> prefer higher confidence, merge notes
       - If AI suggests Missing but rules has something -> keep rules
    3. Add timestamp to AI items if missing
    """
    timestamp_fn = now or now_iso
    timestamp = timestamp_fn()

    # Apply trust gate to AI suggestions
    if ai_suggestions:
        trust_result: TrustGateResult = apply_trust_gate(masked_text, ai_suggestions, vague_terms)
        ai_suggestions = trust_result.items

    # Build lookup maps
    rules_by_id = {item.decision_id: item for item in rules_items}
    ai_by_id = {item.decision_id: item for item in ai_suggestions}

    all_decision_ids = set(rules_by_id.keys()) | set(ai_by_id.keys())
    merged = []

    for decision_id in all_decision_ids:
        rules_item = rules_by_id.get(decision_id)
        ai_item = ai_by_id.get(decision_id)

        if rules_item and rules_item.verification_status == "Confirmed":
            # Rules confirmed wins
            merged.append(rules_item)
        elif ai_item and ai_item.verification_status == "Confirmed":
            # AI confirmed (and rules not confirmed) - use AI
            ai_item.timestamp = timestamp
            merged.append(ai_item)
        elif rules_item and ai_item:
            # Both have items, neither Confirmed - merge intelligently
            merged_item = merge_unclear_items(rules_item, ai_item, timestamp)
            merged.append(merged_item)
        elif rules_item:
            merged.append(rules_item)
        elif ai_item:
            ai_item.timestamp = timestamp
            merged.append(ai_item)

    # Sort by decision_id for deterministic output
    merged.sort(key=lambda x: x.decision_id)
    return merged


def merge_unclear_items(rules_item: EvidenceItem, ai_item: EvidenceItem, timestamp: str) -> EvidenceItem:
    """
    Merge two Unclear/Missing items, preferring higher confidence.
    """
    # Prefer higher confidence
    if ai_item.confidence > rules_item.confidence:
        base = ai_item
        other = rules_item
        source = "ai"
    else:
        base = rules_item
        other = ai_item
        source = "rules"

    # Merge notes
    notes = []
    if base.note:
        notes.append(base.note)
    if other.note and other.note != base.note:
        notes.append(f"({source}): {other.note}")

    return EvidenceItem(
        decision_id=base.decision_id,
        exact_text_span=base.exact_text_span,
        extracted_value=base.extracted_value,
        negation_status=base.negation_status,
        modality=base.modality,
        verification_status=base.verification_status,
        confidence=max(base.confidence, other.confidence),
        source=source,
        timestamp=timestamp,
        previous_values=base.previous_values + other.previous_values,
        note="; ".join(notes) if notes else base.note
    )


def build_ai_enhance_request(
    masked_text: str,
    domain: Optional[str],
    rules_items: list[EvidenceItem],
    questions: list
) -> AIEnhanceRequest:
    """Build AIEnhanceRequest from analysis context."""
    missing_ids = [item.decision_id for item in rules_items if item.verification_status in ("Missing", "Unclear")]
    return AIEnhanceRequest(
        masked_text=masked_text,
        questions=questions,
        domain=domain,
        missing_decision_ids=missing_ids
    )