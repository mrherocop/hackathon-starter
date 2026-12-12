"""
Build chat messages for AI enhancement.

System prompt enforces:
- JSON-only output
- Exact field names matching EvidenceItem
- "assumptions never presented as facts" - only suggest when text evidence exists
- Suggestions must include span references from masked_text
"""
from __future__ import annotations

from typing import Optional
from ..contracts import EvidenceItem, Decision, VagueTerm, HiddenTrigger


SYSTEM_PROMPT = """You are a freelance project intake analyst. Your job is to extract structured information from a client's request.

RULES:
1. Output ONLY valid JSON - no markdown, no explanation, no extra text.
2. Only suggest information that has EXPLICIT text evidence in the request. Do not assume, infer, or hallucinate.
3. Every suggested value MUST include the exact span (start, end) from the masked_text where it was found.
4. If information is not in the text, do not include it in your output.
5. Status must be one of: "Confirmed", "Unclear", "Missing", "Needs confirmation"
6. Modality must be one of: "required", "ambiguous", "hypothetical", "none"
7. Negation_status: true only if the text explicitly negates the decision (e.g., "no auth", "without payment")

OUTPUT SCHEMA (array of objects):
[
  {
    "decision_id": "string",
    "exact_text_span": {"text": "string", "start": int, "end": int, "origin": "request"},
    "extracted_value": "string",
    "negation_status": boolean,
    "modality": "required|ambiguous|hypothetical|none",
    "verification_status": "Confirmed|Unclear|Missing|Needs confirmation",
    "confidence": 0.0-1.0,
    "note": "string explaining evidence"
  }
]

The masked_text has PII replaced with placeholders like [EMAIL_1], [PHONE_1], etc. Use these in spans.
"""


def build_user_prompt(
    masked_text: str,
    decisions: list[Decision],
    vague_terms: list[VagueTerm],
    hidden_triggers: list[HiddenTrigger],
    current_items: list[EvidenceItem]
) -> str:
    """
    Build the user prompt with context for AI enhancement.
    """
    # Format decisions for the prompt
    decisions_json = []
    for d in decisions:
        decisions_json.append({
            "id": d.id,
            "label": d.label,
            "question": d.question,
            "keywords": d.keywords,
            "tier": d.tier,
            "domain": d.domain,
            "priority": d.priority,
            "weight": d.weight
        })

    # Format vague terms
    vague_json = []
    for vt in vague_terms:
        vague_json.append({
            "term": vt.term,
            "kind": vt.kind,
            "decision_id": vt.decision_id
        })

    # Format hidden triggers
    hidden_json = []
    for ht in hidden_triggers:
        hidden_json.append({
            "trigger": ht.trigger,
            "implications": ht.implications,
            "question": ht.question
        })

    # Format current items (what rules already found)
    current_json = []
    for item in current_items:
        current_json.append({
            "decision_id": item.decision_id,
            "extracted_value": item.extracted_value,
            "verification_status": item.verification_status,
            "span_text": item.exact_text_span.text if item.exact_text_span else None,
            "span_start": item.exact_text_span.start if item.exact_text_span else None,
            "span_end": item.exact_text_span.end if item.exact_text_span else None
        })

    prompt = f"""MASKED TEXT:
{masked_text}

DECISIONS TO ANALYZE:
{decisions_json}

VAGUE/HEDGE TERMS (cap Confirmed at Unclear if near a decision):
{vague_json}

HIDDEN SCOPE TRIGGERS (always "Needs confirmation"):
{hidden_json}

RULES ENGINE CURRENT FINDINGS (do not contradict these - only add missing or refine unclear):
{current_json}

TASK: Analyze the masked_text and return ONLY the JSON array of EvidenceItem suggestions.
Focus on decisions where current status is "Missing" or "Unclear".
If a decision is already "Confirmed" with high confidence, do not include it unless you have stronger evidence.
Every suggestion must have exact span coordinates from the masked_text.
"""

    return prompt


def build_messages(
    masked_text: str,
    decisions: list[Decision],
    vague_terms: list[VagueTerm],
    hidden_triggers: list[HiddenTrigger],
    current_items: list[EvidenceItem]
) -> list[dict]:
    """
    Build the messages array for OpenAI-compatible chat completion.
    """
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": build_user_prompt(masked_text, decisions, vague_terms, hidden_triggers, current_items)}
    ]