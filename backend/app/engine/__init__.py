"""Engine package for BriefReady - analysis logic.

IMPORTANT: This package must NOT import network libraries (httpx, requests, aiohttp, urllib.request, socket).
The rules-only path must always work with zero network calls.
"""

from backend.app.engine.analyse import analyse, analyse_full
from backend.app.engine._dev_kb import ALL_DECISIONS

__all__ = ["analyse", "analyse_full", "ALL_DECISIONS"]