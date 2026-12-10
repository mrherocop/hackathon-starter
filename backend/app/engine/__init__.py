"""Engine package for BriefReady - analysis logic.

IMPORTANT: This package must NOT import network libraries (httpx, requests, aiohttp, urllib.request, socket).
The rules-only path must always work with zero network calls.
"""

from backend.app.engine.stub import analyse

__all__ = ["analyse"]