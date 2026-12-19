"""
Typed extractors returning spans: durations/dates, counts, budget amounts.
Uses simple regexes, no nested quantifiers.
"""
from __future__ import annotations
import re
from dataclasses import dataclass
from typing import Optional
from ..contracts import Span


@dataclass
class ExtractedSpan:
    """An extracted value with its span in the masked text."""
    value: str
    span: Span
    decision_id: str
    extractor_type: str  # "duration", "count", "budget"


# Duration/Date patterns
DURATION_PATTERNS = [
    # "in 2 weeks", "in 3 days", "in 1 month", "in 6 months"
    (r"\bin\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)\b", "duration_relative"),
    # "within 2 weeks", "within 3 days"
    (r"\bwithin\s+(\d+)\s+(day|days|week|weeks|month|months)\b", "duration_relative"),
    # "by 15 March", "by March 15", "by 15th March"
    (r"\bby\s+(\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{0,4})\b", "date_specific"),
    # "by March 15th", "by March 15"
    (r"\bby\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?)\b", "date_specific"),
    # "deadline March 15", "due March 15"
    (r"\b(?:deadline|due)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?)\b", "date_specific"),
    # "by Friday", "by Monday"
    (r"\bby\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b", "date_weekday"),
    # "in 2 weeks time", "in 3 days time"
    (r"\bin\s+(\d+)\s+(day|days|week|weeks|month|months)\s+time\b", "duration_relative"),
    # "timeline is 4 months", "deadline is 4 months", "delivery in 4 months"
    (r"\b(?:timeline|deadline|delivery|schedule)\s+(?:is\s+)?(\d+)\s+(day|days|week|weeks|month|months|year|years)\b", "duration_explicit"),
    # "timeline is now 3 months", "deadline now 3 months"
    (r"\b(?:timeline|deadline|delivery|schedule)\s+(?:is\s+)?(?:now\s+)?(\d+)\s+(day|days|week|weeks|month|months|year|years)\b", "duration_explicit"),
    # "4 months timeline", "4 month timeline"
    (r"\b(\d+)\s+(day|days|week|weeks|month|months|year|years)\s+(?:timeline|deadline|delivery)\b", "duration_explicit"),
]

# Count patterns
COUNT_PATTERNS = [
    # "5 pages", "three screens", "10 views"
    (r"\b(\d+)\s+(page|pages|screen|screens|view|views|section|sections)\b", "count_pages"),
    # "three pages", "five screens" (word numbers)
    (r"\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(page|pages|screen|screens|view|views|section|sections)\b", "count_pages_words"),
    # "about 5 pages", "around 10 screens"
    (r"\b(?:about|around|approx|approximately)\s+(\d+)\s+(page|pages|screen|screens|view|views|section|sections)\b", "count_pages_approx"),
]

# Budget patterns
BUDGET_PATTERNS = [
    # "₹50000", "Rs 50000", "Rs. 50,000", "INR 50000"
    (r"(?:₹|Rs\.?|INR)\s*(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)", "budget_inr"),
    # "$5000", "USD 5000", "5000 USD"
    (r"\$\s*(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)\s*(?:USD|usd)\b", "budget_usd"),
    # "budget 5000", "cost 5000", "price 5000"
    (r"\b(?:budget|cost|price)\s+(?:is\s+)?(?:₹|Rs\.?|INR|\$)?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)\b", "budget_generic"),
]

# Payment gateway patterns
PAYMENT_GATEWAY_PATTERNS = [
    # "Razorpay for payments", "Stripe for payments", "PayPal for payments"
    (r"\b(Razorpay|Stripe|PayPal|PhonePe|GPay|Google Pay|Apple Pay|Amazon Pay|Paytm|COD|cash on delivery)\s+(?:for\s+)?(?:payments?|payment)\b", "payment_gateway"),
    # "payments via Razorpay", "payment via Stripe"
    (r"\b(?:payments?|payment)\s+(?:via|using|through)\s+(Razorpay|Stripe|PayPal|PhonePe|GPay|Google Pay|Apple Pay|Amazon Pay|Paytm|COD|cash on delivery)\b", "payment_gateway"),
    # "we need Razorpay", "want Stripe"
    (r"\b(?:need|want|use|using)\s+(Razorpay|Stripe|PayPal|PhonePe|GPay|Google Pay|Apple Pay|Amazon Pay|Paytm|COD|cash on delivery)\b", "payment_gateway"),
]

# Shipping carrier patterns
SHIPPING_CARRIER_PATTERNS = [
    # "BlueDart for shipping", "FedEx for shipping", "UPS for shipping"
    (r"\b(BlueDart|FedEx|UPS|DHL|India Post|Delhivery|Ecom Express|XpressBees|Shiprocket|Pickrr)\s+(?:for\s+)?(?:shipping|delivery)\b", "shipping_carrier"),
    # "shipping via BlueDart", "delivery via FedEx"
    (r"\b(?:shipping|delivery)\s+(?:via|using|through)\s+(BlueDart|FedEx|UPS|DHL|India Post|Delhivery|Ecom Express|XpressBees|Shiprocket|Pickrr)\b", "shipping_carrier"),
    # "we need BlueDart", "want FedEx"
    (r"\b(?:need|want|use|using)\s+(BlueDart|FedEx|UPS|DHL|India Post|Delhivery|Ecom Express|XpressBees|Shiprocket|Pickrr)\b", "shipping_carrier"),
]

# Word to number mapping
WORD_TO_NUM = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12,
}


def extract_durations(text: str) -> list[ExtractedSpan]:
    """Extract duration/date spans from text."""
    results = []
    for pattern, extractor_type in DURATION_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            # For duration patterns, combine number + unit for full value
            if match.groups() and len(match.groups()) >= 2 and match.group(2):
                # Pattern has number + unit groups
                value = f"{match.group(1)} {match.group(2)}"
            else:
                value = match.group(1) if match.groups() else match.group(0)
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(ExtractedSpan(
                value=value.strip(),
                span=span,
                decision_id="core.deadline",
                extractor_type=extractor_type
            ))
    return results


def extract_counts(text: str) -> list[ExtractedSpan]:
    """Extract count spans from text."""
    results = []
    for pattern, extractor_type in COUNT_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            if extractor_type == "count_pages_words":
                word_num = match.group(1).lower()
                num = WORD_TO_NUM.get(word_num, 0)
                value = str(num)
            else:
                value = match.group(1) if match.groups() else match.group(0)
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(ExtractedSpan(
                value=value.strip(),
                span=span,
                decision_id="web.page_count",
                extractor_type=extractor_type
            ))
    return results


def extract_budgets(text: str) -> list[ExtractedSpan]:
    """Extract budget amount spans from text."""
    results = []
    for pattern, extractor_type in BUDGET_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            # Find the first non-None group
            value = None
            for group in match.groups():
                if group is not None:
                    value = group
                    break
            if value is None:
                value = match.group(0)
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(ExtractedSpan(
                value=value.strip(),
                span=span,
                decision_id="core.budget",
                extractor_type=extractor_type
            ))
    return results


def extract_payment_gateways(text: str) -> list[ExtractedSpan]:
    """Extract payment gateway names from text."""
    results = []
    for pattern, extractor_type in PAYMENT_GATEWAY_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            # Find the first non-None group (the gateway name)
            value = None
            for group in match.groups():
                if group is not None:
                    value = group
                    break
            if value is None:
                value = match.group(0)
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(ExtractedSpan(
                value=value.strip(),
                span=span,
                decision_id="payments",
                extractor_type=extractor_type
            ))
    return results


def extract_shipping_carriers(text: str) -> list[ExtractedSpan]:
    """Extract shipping carrier names from text."""
    results = []
    for pattern, extractor_type in SHIPPING_CARRIER_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            # Find the first non-None group (the carrier name)
            value = None
            for group in match.groups():
                if group is not None:
                    value = group
                    break
            if value is None:
                value = match.group(0)
            span = Span(
                text=match.group(0),
                start=match.start(),
                end=match.end(),
                origin="request"
            )
            results.append(ExtractedSpan(
                value=value.strip(),
                span=span,
                decision_id="shipping",
                extractor_type=extractor_type
            ))
    return results


def extract_all(text: str) -> list[ExtractedSpan]:
    """Extract all typed spans from text."""
    results = []
    results.extend(extract_durations(text))
    results.extend(extract_counts(text))
    results.extend(extract_budgets(text))
    results.extend(extract_payment_gateways(text))
    results.extend(extract_shipping_carriers(text))
    # Sort by start position for deterministic output
    results.sort(key=lambda x: x.span.start)
    return results