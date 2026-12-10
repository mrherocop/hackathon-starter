"""
Question ranking and brief generation.

Rank by priority then weight; each Question has a human "Asked because ..." reason.
Brief contains only Confirmed values, everything else "To be confirmed".
Checklist from Confirmed items only.
"""
from __future__ import annotations
from typing import Optional
from backend.app.contracts import (
    EvidenceItem, Question, Brief, BriefField, Priority, Decision, Status
)
from backend.app.engine._dev_kb import ALL_DECISIONS


# Priority order for sorting
PRIORITY_ORDER = {"Blocking": 0, "Important": 1, "Nice to have": 2}


def build_questions(items: list[EvidenceItem], decisions: list[Decision]) -> list[Question]:
    """
    Build ranked questions from evidence items.
    Only generates questions for items that are not Confirmed.
    """
    # Create decision lookup
    decision_map = {d.id: d for d in decisions}

    questions = []
    for item in items:
        if item.verification_status == "Confirmed":
            continue  # No question needed for confirmed items

        decision = decision_map.get(item.decision_id)
        if not decision:
            continue

        # Build reason text
        if item.verification_status == "Missing":
            reason = f"Asked because '{decision.label}' was not mentioned in the request."
        elif item.verification_status == "Unclear":
            if item.negation_status:
                reason = f"Asked because '{decision.label}' appears to be negated - please confirm."
            elif item.modality in ("ambiguous", "hypothetical"):
                reason = f"Asked because '{decision.label}' ('{item.extracted_value}') is vague - we need specifics."
            else:
                reason = f"Asked because '{decision.label}' needs clarification."
        else:  # Needs confirmation
            reason = f"Asked because '{decision.label}' implies additional work - please confirm scope."

        questions.append(Question(
            decision_id=item.decision_id,
            text=decision.question,
            priority=decision.priority,
            reason=reason,
            options=decision.options
        ))

    # Sort by priority then weight (descending)
    questions.sort(key=lambda q: (
        PRIORITY_ORDER.get(q.priority, 3),
        -next((d.weight for d in decisions if d.id == q.decision_id), 0)
    ))

    return questions


def build_brief(items: list[EvidenceItem], decisions: list[Decision]) -> Brief:
    """
    Build brief from evidence items.
    Confirmed items show their value, everything else "To be confirmed".
    Checklist from Confirmed items only.
    """
    decision_map = {d.id: d for d in decisions}

    fields = []
    checklist = []

    for item in items:
        decision = decision_map.get(item.decision_id)
        if not decision:
            continue

        if item.verification_status == "Confirmed":
            value = item.extracted_value or "Yes"
            status: Status = "Confirmed"
            checklist.append(f"{decision.label}: {value}")
        else:
            value = "To be confirmed"
            status = item.verification_status

        fields.append(BriefField(
            decision_id=item.decision_id,
            label=decision.label,
            value=value,
            status=status
        ))

    return Brief(fields=fields, checklist=checklist)