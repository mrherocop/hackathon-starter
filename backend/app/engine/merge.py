"""
Client Reply Merge: parse a client's free-text reply against previous questions.

Pure function, no network. Updates evidence items with new information from reply.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Optional, Callable

from ..contracts import (
    EvidenceItem, MergeRequest, MergeResponse, Question,
    Decision, Span, Status, Modality, Source, PreviousValue
)
from .silence import run_silence_analysis, run_silence_analysis_with_kb, detect_domains
from .trust_gate import apply_trust_gate
from .extractors import extract_all


def now_iso() -> str:
    """Current timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def parse_client_reply(
    reply_text: str,
    questions: list[Question],
    decisions: list[Decision],
    vague_terms: list,
    previous_items: list[EvidenceItem],
    now: Optional[Callable[[], str]] = None
) -> list[EvidenceItem]:
    """
    Parse client reply and update evidence items.

    Strategy:
    1. Mask the reply text
    2. Run silence analysis on reply (treating it as new evidence)
    3. For each question's decision_id, check if reply provides info
    4. Merge with previous items (reply takes precedence for same decision)
    5. Apply trust gate
    """
    timestamp_fn = now or now_iso
    timestamp = timestamp_fn()

    # Mask PII in reply
    from ..privacy.masker import mask as mask_text
    masked_reply, reply_redactions = mask_text(reply_text)

    # Run silence analysis on reply to extract evidence
    # Use the same decisions from the original analysis
    reply_items = run_silence_analysis_with_kb(masked_reply, decisions, vague_terms, timestamp)

    # Build decision -> question map for context
    question_map = {q.decision_id: q for q in questions}

    # Filter reply items to decisions that were either asked about OR were in previous analysis
    # This allows updates to previously confirmed items
    asked_decision_ids = {q.decision_id for q in questions}
    previous_decision_ids = {item.decision_id for item in previous_items}
    relevant_decision_ids = asked_decision_ids | previous_decision_ids
    filtered_reply_items = [item for item in reply_items if item.decision_id in relevant_decision_ids]

    # Merge: reply items take precedence over previous for same decision
    # Only update if reply actually provides evidence (has a span or extracted_value)
    previous_by_id = {item.decision_id: item for item in previous_items}
    merged = []
    evidence_decision_ids = set()

    for item in filtered_reply_items:
        prev = previous_by_id.get(item.decision_id)

        # Only treat as "reply update" if reply has actual evidence
        has_evidence = item.exact_text_span is not None or item.extracted_value is not None

        if prev and has_evidence:
            # Reply updates previous - combine with note
            prev_value = PreviousValue(
                value=prev.extracted_value,
                status=prev.verification_status,
                source=prev.source,
                modality=prev.modality,
                timestamp=prev.timestamp
            ) if prev.extracted_value else None
            merged_item = EvidenceItem(
                decision_id=item.decision_id,
                exact_text_span=item.exact_text_span,
                extracted_value=item.extracted_value,
                negation_status=item.negation_status,
                modality=item.modality,
                verification_status=item.verification_status,
                confidence=item.confidence,
                source="reply",
                timestamp=timestamp,
                previous_values=[prev_value] if prev_value else [],
                note=f"Updated from client reply: {item.note}"
            )
            merged.append(merged_item)
            evidence_decision_ids.add(item.decision_id)
        elif has_evidence:
            # New evidence from reply for a decision not in previous
            merged_item = item
            merged_item.source = "reply"
            merged_item.timestamp = timestamp
            merged.append(merged_item)
            evidence_decision_ids.add(item.decision_id)
        else:
            # No evidence in reply - keep previous
            if prev:
                merged.append(prev)
            continue

    # Keep previous items that weren't addressed with evidence in reply
    for prev in previous_items:
        if prev.decision_id not in evidence_decision_ids:
            # Check if already in merged (to avoid duplicates)
            if not any(m.decision_id == prev.decision_id for m in merged):
                merged.append(prev)

    # Apply trust gate only to reply-sourced items (which have spans in reply text)
    # Previous items keep their original spans from the initial analysis
    reply_items = [item for item in merged if item.source == "reply"]
    previous_items_kept = [item for item in merged if item.source != "reply"]

    if reply_items:
        trust_result = apply_trust_gate(masked_reply, reply_items, vague_terms)
        reply_items = trust_result.items

    # Combine back
    merged = reply_items + previous_items_kept

    # Sort by decision_id for deterministic output
    merged.sort(key=lambda x: x.decision_id)
    return merged


def build_merge_response(
    merged_items: list[EvidenceItem],
    decisions: list[Decision],
    original_questions: list[Question],
    reply_text: str,
    masked_reply: str
) -> MergeResponse:
    """Build the merge response with updated questions and brief."""
    from .questions_brief import build_questions, build_brief

    # Rebuild questions from merged items
    updated_questions = build_questions(merged_items, decisions)

    # Build brief
    brief = build_brief(merged_items, decisions)

    # Determine which questions were answered
    answered_ids = set()
    for item in merged_items:
        if item.source == "reply" and item.verification_status == "Confirmed":
            answered_ids.add(item.decision_id)

    return MergeResponse(
        merged_points=merged_items,
        updated_questions=updated_questions,
        brief=brief,
        answered_count=len(answered_ids),
        total_questions=len(original_questions)
    )