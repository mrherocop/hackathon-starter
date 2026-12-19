"""
AI Provider for BriefReady.

OpenAI-compatible async client with circuit breaker.
Environment variables (all optional, AI off by default):
  AI_BASE_URL     - Base URL (e.g. https://api.openai.com/v1)
  AI_API_KEY      - API key
  AI_MODEL        - Model name (e.g. gpt-4o-mini)
  AI_TIMEOUT_SECONDS - Request timeout (default 15)
"""

from __future__ import annotations

import json
import logging
import os
import time
from dataclasses import dataclass

import httpx

from backend.app.contracts import AIEnhanceRequest, AIEnhanceResponse, Question
from .prompts import build_messages
from .parse import parse_ai_json, AIParseError
from ..engine.trust_gate import apply_trust_gate
from ..contracts import EvidenceItem
from ..kb import load_kb

logger = logging.getLogger(__name__)


# ============================================================
# CIRCUIT BREAKER
# ============================================================


@dataclass
class CircuitBreaker:
    """Simple circuit breaker: open after 3 failures, close after 60s."""
    failures: int = 0
    opened_at: float = 0.0
    threshold: int = 3
    reset_after: float = 60.0

    def record_success(self) -> None:
        self.failures = 0
        self.opened_at = 0.0

    def record_failure(self) -> None:
        self.failures += 1
        if self.failures >= self.threshold and self.opened_at == 0.0:
            self.opened_at = time.time()

    def is_open(self) -> bool:
        if self.opened_at == 0.0:
            return False
        if time.time() - self.opened_at >= self.reset_after:
            # Half-open: allow one request through
            self.opened_at = 0.0
            self.failures = 0
            return False
        return True


_circuit_breaker = CircuitBreaker()


# ============================================================
# PROVIDER CONFIG
# ============================================================


@dataclass
class ProviderConfig:
    base_url: str = ""
    api_key: str = ""
    model: str = ""
    timeout_seconds: float = 15.0

    @classmethod
    def from_env(cls) -> ProviderConfig:
        return cls(
            base_url=os.getenv("AI_BASE_URL", "").rstrip("/"),
            api_key=os.getenv("AI_API_KEY", ""),
            model=os.getenv("AI_MODEL", ""),
            timeout_seconds=float(os.getenv("AI_TIMEOUT_SECONDS", "15")),
        )

    def is_configured(self) -> bool:
        return bool(self.base_url and self.api_key and self.model)


_config: ProviderConfig | None = None


def get_config() -> ProviderConfig:
    global _config
    if _config is None:
        _config = ProviderConfig.from_env()
    return _config


# ============================================================
# AI PROVIDER - Real implementation using prompts.py and parse.py
# ============================================================


class AIProviderError(Exception):
    """Raised when AI provider fails."""
    pass


def get_client():
    """Get configured httpx client for AI calls."""
    cfg = get_config()
    if not cfg.is_configured():
        return None
    return httpx.AsyncClient(timeout=cfg.timeout_seconds)


async def apply_ai(
    request: AIEnhanceRequest,
    masked_text: str,
    current_items: list[EvidenceItem]
) -> AIEnhanceResponse:
    """
    Apply AI enhancement with trust gate verification.
    This is the real implementation replacing the fake.
    """
    import time
    start = time.time()

    # Load KB for this domain
    kb = load_kb(request.domain)

    # Build messages using prompts.py
    messages = build_messages(
        masked_text=masked_text,
        decisions=kb["decisions"],
        vague_terms=kb["vague_terms"],
        hidden_triggers=kb["hidden_triggers"],
        current_items=current_items
    )

    # Call AI provider (uses existing client)
    client = get_client()
    if not client:
        return AIEnhanceResponse(
            suggestions=[],
            model="rules-only",
            latency_ms=int((time.time() - start) * 1000),
            truncated=False
        )

    cfg = get_config()
    try:
        resp = await client.post(
            f"{cfg.base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {cfg.api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": cfg.model,
                "messages": messages,
                "temperature": 0.1,
                "max_tokens": 2000,
            },
        )
        resp.raise_for_status()
        data = resp.json()
        ai_text = data["choices"][0]["message"]["content"] or "[]"
    except Exception as e:
        # Fallback to rules-only on any AI error
        return AIEnhanceResponse(
            suggestions=[],
            model="rules-only (AI error)",
            latency_ms=int((time.time() - start) * 1000),
            truncated=False
        )
    finally:
        await client.aclose()

    # Parse and validate using parse.py
    try:
        suggestions = parse_ai_json(
            ai_text,
            masked_text,
            kb["decisions"],
            kb["vague_terms"]
        )
    except AIParseError:
        suggestions = []

    # Apply trust gate to AI suggestions (same rules as engine)
    if suggestions:
        trust_result = apply_trust_gate(masked_text, suggestions, kb["vague_terms"])
        suggestions = trust_result.items

    return AIEnhanceResponse(
        suggestions=suggestions,
        model=cfg.model,
        latency_ms=int((time.time() - start) * 1000),
        truncated=False
    )


# Keep the old enhance function for backwards compatibility
# It works with the old Question-based schema
async def enhance(req: AIEnhanceRequest) -> AIEnhanceResponse:
    """
    Call the AI provider to enhance questions (legacy Question-based API).

    Returns AIEnhanceResponse on success.
    Raises AIProviderError on failure (caller must handle gracefully).
    """
    cfg = get_config()
    if not cfg.is_configured():
        raise AIProviderError("AI not configured")

    if _circuit_breaker.is_open():
        raise AIProviderError("Circuit breaker open")

    # Convert to new format for prompts
    from ..contracts import EvidenceItem, Span, Status, Modality, Source
    current_items = [
        EvidenceItem(
            decision_id=q.decision_id,
            exact_text_span=None,
            extracted_value=q.text,
            verification_status="Confirmed",
            source="rules",
            timestamp="",
        )
        for q in req.questions
    ]

    messages = build_messages(
        masked_text=req.masked_text,
        decisions=[],  # Legacy path - empty decisions
        vague_terms=[],
        hidden_triggers=[],
        current_items=current_items
    )

    try:
        async with httpx.AsyncClient(timeout=cfg.timeout_seconds) as client:
            resp = await client.post(
                f"{cfg.base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {cfg.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": cfg.model,
                    "messages": messages,
                    "temperature": 0.3,
                    "max_tokens": 1500,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            raw = data["choices"][0]["message"]["content"]
            # Parse using legacy parse function
            result = _parse_ai_json_legacy(raw)
            _circuit_breaker.record_success()
    except httpx.TimeoutException as e:
        _circuit_breaker.record_failure()
        raise AIProviderError(f"AI timeout: {e}") from e
    except httpx.HTTPStatusError as e:
        _circuit_breaker.record_failure()
        raise AIProviderError(f"AI HTTP error: {e.response.status_code}") from e
    except Exception as e:
        _circuit_breaker.record_failure()
        raise AIProviderError(f"AI error: {e}") from e
    else:
        return result


def _parse_ai_json_legacy(raw: str) -> AIEnhanceResponse:
    """Legacy parse function for Question-based response."""
    data = json.loads(raw)
    reworded = [Question(**q) for q in data.get("reworded", [])]
    extra = [Question(**q) for q in data.get("extra", [])]
    # Convert to EvidenceItem suggestions for new format
    suggestions = []
    for q in reworded + extra:
        suggestions.append(EvidenceItem(
            decision_id=q.decision_id,
            exact_text_span=None,
            extracted_value=q.text,
            verification_status="Confirmed",
            source="ai",
            timestamp="",
            note=f"AI suggestion: {q.reason}"
        ))
    return AIEnhanceResponse(
        suggestions=suggestions,
        model="legacy",
        latency_ms=0,
        truncated=False
    )


def is_ai_available() -> bool:
    """Check if AI is configured and circuit breaker is closed."""
    cfg = get_config()
    return cfg.is_configured() and not _circuit_breaker.is_open()


def get_circuit_breaker_status() -> dict:
    """Get circuit breaker status for debugging."""
    return {
        "failures": _circuit_breaker.failures,
        "is_open": _circuit_breaker.is_open(),
        "opened_at": _circuit_breaker.opened_at,
    }