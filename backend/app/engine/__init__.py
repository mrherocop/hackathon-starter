"""Engine package for BriefReady - analysis logic.

IMPORTANT: This package must NOT import network libraries (httpx, requests, aiohttp, urllib.request, socket).
The rules-only path must always work with zero network calls.
"""

from backend.app.engine.analyse import analyse, analyse_full
from backend.app.engine._dev_kb import ALL_DECISIONS
from backend.app.engine.ai_enhance import merge_ai_suggestions, build_ai_enhance_request, merge_unclear_items
from backend.app.engine.merge import parse_client_reply, build_merge_response

__all__ = ["analyse", "analyse_full", "ALL_DECISIONS", "merge_ai_suggestions", "build_ai_enhance_request", "merge_unclear_items", "parse_client_reply", "build_merge_response"]