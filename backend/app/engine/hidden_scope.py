"""
Hidden scope detection: match HiddenTrigger.trigger in the text and return HiddenScopeItem.
Status is always "Needs confirmation" - implied work is NEVER a requirement.
"""
from __future__ import annotations
import re
from typing import Optional
from ..contracts import HiddenScopeItem, Span, HiddenTrigger


def find_hidden_scope(masked_text: str, hidden_triggers: list[HiddenTrigger]) -> list[HiddenScopeItem]:
    """
    Find hidden scope triggers in the masked text.
    Returns HiddenScopeItem with status "Needs confirmation".
    """
    results = []

    for trigger in hidden_triggers:
        # Use word boundary regex for exact word matching
        pattern = r'\b' + re.escape(trigger.trigger) + r'\b'
        for match in re.finditer(pattern, masked_text, re.IGNORECASE):
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(HiddenScopeItem(
                trigger_span=span,
                implications=trigger.implications,
                status="Needs confirmation",
                question=trigger.question
            ))

    # Sort by start position for deterministic output
    results.sort(key=lambda x: x.trigger_span.start)
    return results