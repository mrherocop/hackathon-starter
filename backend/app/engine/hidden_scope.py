"""
Hidden scope detection: match HiddenTrigger.trigger in the text and return HiddenScopeItem.
Status is always "Needs confirmation" - implied work is NEVER a requirement.
"""
from __future__ import annotations
import re
from typing import Optional
from backend.app.contracts import HiddenScopeItem, Span
from backend.app.engine._dev_kb import HIDDEN_TRIGGERS


def find_hidden_scope(masked_text: str) -> list[HiddenScopeItem]:
    """
    Find hidden scope triggers in the masked text.
    Returns HiddenScopeItem with status "Needs confirmation".
    """
    results = []

    for trigger in HIDDEN_TRIGGERS:
        # Check if trigger's domain matches or is universal
        # For now, we check all triggers - domain filtering can be added later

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