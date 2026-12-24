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
        base_url = (os.getenv("AI_BASE_URL") or os.getenv("NVIDIA_BASE_URL") or "").strip().rstrip("/")
        api_key = (os.getenv("AI_API_KEY") or os.getenv("NVIDIA_API_KEY") or "").strip()
        model = (os.getenv("AI_MODEL") or os.getenv("NVIDIA_MODEL") or "").strip()
        timeout_raw = (os.getenv("AI_TIMEOUT_SECONDS") or os.getenv("NVIDIA_TIMEOUT_SECONDS") or "30").strip()
        return cls(
            base_url=base_url,
            api_key=api_key,
            model=model,
            timeout_seconds=float(timeout_raw),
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

    # Check circuit breaker before calling external provider
    if _circuit_breaker.is_open():
        return AIEnhanceResponse(
            suggestions=[],
            model="rules-only (circuit open)",
            latency_ms=int((time.time() - start) * 1000),
            truncated=False,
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
                "chat_template_kwargs": {"enable_thinking": False},
            },
        )
        resp.raise_for_status()
        data = resp.json()
        ai_text = data["choices"][0]["message"]["content"] or "[]"
        _circuit_breaker.record_success()
    except Exception:
        _circuit_breaker.record_failure()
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


async def resolve_vague_term(
    term: str,
    decision_id: str | None = None,
    masked_text: str = "",
    kb_explanation: str = "",
    kb_options: list[str] | None = None,
    use_ai: bool = False,
) -> dict:
    """
    Resolve an ambiguous term (e.g., "modern", "fast", "scalable") into concrete
    plain-language options. Uses KB options immediately; if use_ai=True and the
    provider is configured + circuit closed, requests sharper options via NVIDIA NIM
    and fails open to KB options on any error.
    """
    fallback_options = list(kb_options or [])
    result = {
        "term": term,
        "decision_id": decision_id,
        "explanation": kb_explanation or f"'{term}' is subjective or underspecified — clarify what it means concretely.",
        "options": fallback_options,
        "question": f"What specifically do you mean by '{term}'?",
        "source": "rules",
        "model": "rules-only",
    }

    if not use_ai or _circuit_breaker.is_open():
        return result

    client = get_client()
    if not client:
        return result

    cfg = get_config()
    prompt = (
        f"You help freelancers clarify ambiguous client wording.\n"
        f"Masked context: {masked_text[:800]}\n"
        f"Ambiguous term: \"{term}\" (decision: {decision_id or 'general'})\n"
        f"Return STRICT JSON only with keys: "
        f'{{"explanation": "1 short sentence", "question": "1 concrete question under 20 words", "options": ["opt1", "opt2", "opt3", "opt4"]}}'
    )
    try:
        resp = await client.post(
            f"{cfg.base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {cfg.api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": cfg.model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
                "max_tokens": 600,
                "chat_template_kwargs": {"enable_thinking": False},
            },
        )
        resp.raise_for_status()
        raw = resp.json()["choices"][0]["message"]["content"] or ""
        # Strip optional markdown fences
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```", 2)[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()
        parsed = json.loads(raw)
        if isinstance(parsed, dict) and isinstance(parsed.get("options"), list) and parsed["options"]:
            result["explanation"] = str(parsed.get("explanation") or result["explanation"])[:200]
            result["question"] = str(parsed.get("question") or result["question"])[:180]
            result["options"] = [str(o).strip()[:80] for o in parsed["options"][:6] if str(o).strip()]
            result["source"] = "ai"
            result["model"] = cfg.model
        _circuit_breaker.record_success()
    except Exception:
        _circuit_breaker.record_failure()
    finally:
        await client.aclose()

    return result


# ============================================================
# SMART AI FOLLOW-UP QUESTIONS (bounded, deduplicated, fail-open)
# ============================================================

MAX_AI_EXTRA_QUESTIONS = int(os.getenv("AI_MAX_EXTRA_QUESTIONS", "6"))
MAX_AI_QUESTION_WORDS = 28


def _word_tokens(text: str) -> set[str]:
    import re
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 2}


def _is_duplicate_question(candidate_text: str, existing_texts: list[str]) -> bool:
    cand_norm = candidate_text.strip().lower()
    cand_tokens = _word_tokens(cand_norm)
    for ex in existing_texts:
        ex_norm = ex.strip().lower()
        if cand_norm == ex_norm:
            return True
        ex_tokens = _word_tokens(ex_norm)
        if cand_tokens and ex_tokens:
            overlap = len(cand_tokens & ex_tokens) / max(1, min(len(cand_tokens), len(ex_tokens)))
            if overlap >= 0.7:
                return True
    return False


def filter_ai_extra_questions(
    raw_items: list,
    existing_questions: list[Question],
    max_questions: int = MAX_AI_EXTRA_QUESTIONS,
    covered_topics: set[str] | None = None,
) -> list[Question]:
    """
    Deterministic guardrails for AI-generated follow-up questions:
    - Must be a real question ending with '?'
    - Must be concise (<= 28 words)
    - Deduplicated against existing KB and already-accepted AI questions
    - Drops questions re-asking topics already covered in the client request
    - Bounded by max_questions (default 6, configurable via AI_MAX_EXTRA_QUESTIONS)
    - Always tagged source='ai'
    """
    import re

    seen_texts = [q.text for q in existing_questions]
    accepted: list[Question] = []
    valid_priorities = {"Blocking", "Important", "Nice to have"}
    blocked_topics = {t.lower() for t in (covered_topics or set())}

    topic_keywords = {
        "budget": ("budget", "price", "pricing", "cost", "how much"),
        "deadline": ("deadline", "timeline", "completion date", "launch date", "when do you need"),
        "revisions": ("revision", "revisions", "rounds of edits"),
        "content_owner": ("who provides", "content owner", "provide text", "supply content"),
        "page_count": ("how many pages", "page count", "number of pages"),
    }

    for idx, raw in enumerate(raw_items or []):
        if len(accepted) >= max_questions:
            break
        if not isinstance(raw, dict):
            continue
        text = str(raw.get("text") or "").strip()
        if not text or not text.endswith("?"):
            continue
        if len(text.split()) > MAX_AI_QUESTION_WORDS:
            continue
        if _is_duplicate_question(text, seen_texts):
            continue

        text_lower = text.lower()
        if any(
            topic in blocked_topics and any(kw in text_lower for kw in kws)
            for topic, kws in topic_keywords.items()
        ):
            continue

        priority = str(raw.get("priority") or "Important").strip()
        if priority not in valid_priorities:
            priority = "Important"

        reason = str(raw.get("reason") or "Important request-specific detail not yet settled.").strip()[:180]
        raw_opts = raw.get("options") or []
        options = [str(o).strip()[:60] for o in raw_opts[:5] if str(o).strip()] if isinstance(raw_opts, list) else []

        slug_base = str(raw.get("key") or raw.get("decision_id") or f"q{idx + 1}")
        slug = re.sub(r"[^a-z0-9_]+", "_", slug_base.lower()).strip("_")[:32] or f"q{idx + 1}"
        decision_id = slug if slug.startswith("ai.") else f"ai.custom.{slug}"

        q = Question(
            decision_id=decision_id,
            text=text,
            priority=priority,  # type: ignore[arg-type]
            reason=reason,
            options=options,
            source="ai",
        )
        accepted.append(q)
        seen_texts.append(text)

    return accepted


async def generate_extra_questions(
    masked_text: str,
    domain: str | None,
    existing_questions: list[Question],
    covered_topics: set[str] | None = None,
    extracted_summary: list[str] | None = None,
) -> list[Question]:
    """
    Ask the configured OpenAI-compatible / NVIDIA NIM model for 0..MAX_AI_EXTRA_QUESTIONS
    tailored follow-up questions covering gaps NOT already in existing_questions or covered_topics.
    Fails open to [] on any error, timeout, or open circuit breaker.
    """
    if _circuit_breaker.is_open():
        return []

    client = get_client()
    if not client:
        return []

    cfg = get_config()
    existing_list = "\n".join(f"- {q.text}" for q in existing_questions) or "- (none)"
    covered_list = ", ".join(sorted(covered_topics or set())) or "none"
    summary_list = "\n".join(f"- {line}" for line in (extracted_summary or [])) or "- (none yet)"
    prompt = (
        f"You are scoping a freelance project request (domain: {domain or 'auto-detect'}).\n"
        f"Masked client request:\n\"\"\"{masked_text[:1500]}\"\"\"\n\n"
        f"Already extracted by the rules engine (do NOT re-ask Confirmed items):\n{summary_list}\n\n"
        f"Topics ALREADY mentioned in the request (do NOT ask about these again unless completely unclear): {covered_list}\n\n"
        f"Questions already asked by the built-in checklist (do NOT repeat or rephrase these):\n{existing_list}\n\n"
        f"Return STRICT JSON ONLY: a list of 0 to {MAX_AI_EXTRA_QUESTIONS} NEW, relevant, request-specific questions "
        f"for important missing details NOT covered above. Return [] if nothing important is missing.\n"
        f"Do NOT invent facts. Do NOT repeat existing questions. Each question must end with '?' and be under 25 words.\n"
        f"Format: "
        f'[{{"key": "short_slug", "text": "Question?", "priority": "Blocking|Important|Nice to have", '
        f'"reason": "A simple 1-sentence plain-English explanation of what this question means and why it matters (no jargon)", "options": ["opt1", "opt2", "opt3"]}}]'
    )

    try:
        resp = await client.post(
            f"{cfg.base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {cfg.api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": cfg.model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
                "max_tokens": 2000,
                "chat_template_kwargs": {"enable_thinking": False},
            },
        )
        resp.raise_for_status()
        raw = resp.json()["choices"][0]["message"]["content"] or "[]"
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```", 2)[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()
        parsed = json.loads(raw)
        _circuit_breaker.record_success()
        if isinstance(parsed, list):
            return filter_ai_extra_questions(parsed, existing_questions, MAX_AI_EXTRA_QUESTIONS, covered_topics=covered_topics)
        return []
    except Exception:
        _circuit_breaker.record_failure()
        return []
    finally:
        await client.aclose()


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
