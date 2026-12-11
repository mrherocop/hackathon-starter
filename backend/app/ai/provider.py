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
import os
import time
import logging
from typing import Optional
from dataclasses import dataclass, field
import httpx

from backend.app.contracts import AIEnhanceRequest, AIEnhanceResponse, Question

logger = logging.getLogger(__name__)

# ============================================================
# TEMPORARY FAKES (delete once real implementations land)
# Owner: Tapabrata - backend/app/ai/prompts.py, backend/app/ai/parse.py
# Owner: Arkajit  - backend/app/engine/__init__.py (apply_ai)
# ============================================================

def build_messages(req: AIEnhanceRequest) -> list[dict[str, str]]:
    """
    TEMPORARY FAKE: Build messages for AI provider.
    Replace with: from backend.app.ai.prompts import build_messages
    """
    system = (
        "You are a helpful assistant that improves client-facing questions. "
        "Given the masked request text and existing questions, you may:\n"
        "1. Reword existing questions for clarity (same decision_id, source='ai')\n"
        "2. Add up to 3 new questions for gaps (source='ai')\n\n"
        "Return ONLY valid JSON matching the AIEnhanceResponse schema."
    )
    user = (
        f"Masked request:\n{req.masked_text}\n\n"
        f"Existing questions ({len(req.questions)}):\n"
        + "\n".join(f"- {q.decision_id}: {q.text} (priority: {q.priority})" for q in req.questions)
        + f"\n\nMissing decision IDs: {req.missing_decision_ids}"
        + f"\n\nTone: {req.tone}"
    )
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def parse_ai_json(raw: str) -> AIEnhanceResponse:
    """
    TEMPORARY FAKE: Parse AI response JSON.
    Replace with: from backend.app.ai.parse import parse_ai_json
    """
    import json
    data = json.loads(raw)
    # Validate structure
    return AIEnhanceResponse(
        reworded=[Question(**q) for q in data.get("reworded", [])],
        extra=[Question(**q) for q in data.get("extra", [])],
    )


def apply_ai(response, ai: AIEnhanceResponse):
    """
    TEMPORARY FAKE: Apply AI enhancements to rules response.
    Replace with: from backend.app.engine import apply_ai
    """
    # Simple merge: replace reworded questions by decision_id, append extra
    existing = {q.decision_id: q for q in response.questions}
    for q in ai.reworded:
        existing[q.decision_id] = q
    response.questions = list(existing.values()) + ai.extra
    # Update meta
    response.meta.engine = "rules+ai"
    return response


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
    def from_env(cls) -> "ProviderConfig":
        return cls(
            base_url=os.getenv("AI_BASE_URL", "").rstrip("/"),
            api_key=os.getenv("AI_API_KEY", ""),
            model=os.getenv("AI_MODEL", ""),
            timeout_seconds=float(os.getenv("AI_TIMEOUT_SECONDS", "15")),
        )

    def is_configured(self) -> bool:
        return bool(self.base_url and self.api_key and self.model)


_config: Optional[ProviderConfig] = None


def get_config() -> ProviderConfig:
    global _config
    if _config is None:
        _config = ProviderConfig.from_env()
    return _config


# ============================================================
# AI PROVIDER
# ============================================================

class AIProviderError(Exception):
    """Raised when AI provider fails."""
    pass


async def enhance(req: AIEnhanceRequest) -> AIEnhanceResponse:
    """
    Call the AI provider to enhance questions.

    Returns AIEnhanceResponse on success.
    Raises AIProviderError on failure (caller must handle gracefully).
    """
    cfg = get_config()
    if not cfg.is_configured():
        raise AIProviderError("AI not configured")

    if _circuit_breaker.is_open():
        raise AIProviderError("Circuit breaker open")

    messages = build_messages(req)

    async with httpx.AsyncClient(timeout=cfg.timeout_seconds) as client:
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
                    "temperature": 0.3,
                    "max_tokens": 1500,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            raw = data["choices"][0]["message"]["content"]
            result = parse_ai_json(raw)
            _circuit_breaker.record_success()
            return result
        except httpx.TimeoutException as e:
            _circuit_breaker.record_failure()
            raise AIProviderError(f"AI timeout: {e}") from e
        except httpx.HTTPStatusError as e:
            _circuit_breaker.record_failure()
            raise AIProviderError(f"AI HTTP error: {e.response.status_code}") from e
        except Exception as e:
            _circuit_breaker.record_failure()
            raise AIProviderError(f"AI error: {e}") from e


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