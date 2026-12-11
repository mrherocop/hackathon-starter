"""Engine package for BriefReady - analysis logic.

IMPORTANT: This package must NOT import network libraries (httpx, requests, aiohttp, urllib.request, socket).
The rules-only path must always work with zero network calls.
"""

from .analyse import analyse, analyse_full
from ._dev_kb import ALL_DECISIONS
from .apply_ai import apply_ai

__all__ = ["analyse", "analyse_full", "ALL_DECISIONS", "apply_ai"]