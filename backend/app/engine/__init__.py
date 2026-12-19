"""Engine package for BriefReady - analysis logic.

IMPORTANT: This package must NOT import network libraries (httpx, requests, aiohttp, urllib.request, socket).
The rules-only path must always work with zero network calls.
"""

from .analyse import analyse, analyse_full
from ._dev_kb import ALL_DECISIONS
from .ai_enhance import merge_ai_suggestions, build_ai_enhance_request, merge_unclear_items
from .apply_ai import apply_ai
from .merge import parse_client_reply, build_merge_response

__all__ = [
    "analyse", "analyse_full", "ALL_DECISIONS",
    "merge_ai_suggestions", "build_ai_enhance_request", "merge_unclear_items",
    "apply_ai",
    "parse_client_reply", "build_merge_response",
]