"""
API routes for BriefReady.

POST /api/analyse - Analyse a project request
GET /api/health - Health check
POST /api/ai-preview - Preview the AI enhance request (no network call)
"""

import logging
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status

from backend.app.contracts import (
    AnalyseRequest,
    AnalyseResponse,
    MergeRequest,
    MergeResponse,
    AIEnhanceRequest,
    Question,
)
from backend.app.engine import analyse as engine_analyse
from backend.app.kb import load_kb
from backend.app.privacy import mask, cache_get, cache_set
from backend.app.rate_limiter import rate_limit_dependency
from backend.app.ai import enhance, is_ai_available, AIProviderError

# Configure logging to NOT log request bodies
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Disable logging of request bodies
class NoBodyFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # Remove any request body from log records
        if hasattr(record, "body"):
            record.body = "[REDACTED]"
        return True

logger.addFilter(NoBodyFilter())

router = APIRouter()


@router.get("/api/health")
async def health_check() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "service": "briefready"}


@router.post("/api/ai-preview", response_model=AIEnhanceRequest)
async def ai_preview(
    request: Request,
    payload: AnalyseRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> AIEnhanceRequest:
    """
    Preview the exact AIEnhanceRequest that would be sent to the AI provider.
    No network call is made. Useful for debugging and testing.
    """
    # Input validation: empty text
    if not payload.text or not payload.text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text cannot be empty",
        )

    if len(payload.text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text exceeds 5000 character limit",
        )

    # Step 1: Mask PII
    masked_text, _ = mask(payload.text)

    # Step 2: Load knowledge base
    kb = load_kb(payload.domain)

    # Step 3: Run engine (rules-only) to get questions
    response = engine_analyse(masked_text, payload.domain, kb["decisions"])

    # Build AIEnhanceRequest
    missing_ids = [q.decision_id for q in response.questions if q.source == "rules"]
    # Also include decisions that have no questions (truly missing)
    all_decision_ids = {d.id for d in kb["decisions"]}
    asked_ids = {q.decision_id for q in response.questions}
    missing_ids.extend(list(all_decision_ids - asked_ids))

    return AIEnhanceRequest(
        masked_text=masked_text,
        questions=response.questions,
        missing_decision_ids=list(set(missing_ids)),
        tone="neutral",
    )


@router.post("/api/analyse", response_model=AnalyseResponse)
async def analyse_request(
    request: Request,
    payload: AnalyseRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> AnalyseResponse:
    """
    Analyse a freelance project request.

    Returns masked text, extracted points, hidden scope, questions, and a brief.
    If ai_opt_in is true and AI is configured, enhances with AI.
    """
    start_time = time.time()

    # Input validation: empty text
    if not payload.text or not payload.text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text cannot be empty",
        )

    # Input validation: max 5000 chars (also enforced by Pydantic)
    if len(payload.text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text exceeds 5000 character limit",
        )

    # Step 1: Mask PII
    masked_text, redactions = mask(payload.text)

    # Step 2: Check cache (includes ai_opt_in in key)
    cached = cache_get(payload.session_id, masked_text, payload.ai_opt_in)
    if cached is not None:
        logger.info(f"Cache hit for session {payload.session_id}")
        return cached

    # Step 3: Load knowledge base
    kb = load_kb(payload.domain)

    # Step 4: Run engine (rules-only)
    response = engine_analyse(masked_text, payload.domain, kb["decisions"])

    # Override masked_text and redactions with our computed values
    response.masked_text = masked_text
    response.redactions = redactions

    # Step 5: AI enhancement (only if opted in AND configured)
    if payload.ai_opt_in and is_ai_available():
        try:
            # Build AI enhance request
            missing_ids = [q.decision_id for q in response.questions if q.source == "rules"]
            all_decision_ids = {d.id for d in kb["decisions"]}
            asked_ids = {q.decision_id for q in response.questions}
            missing_ids.extend(list(all_decision_ids - asked_ids))

            ai_req = AIEnhanceRequest(
                masked_text=masked_text,
                questions=response.questions,
                missing_decision_ids=list(set(missing_ids)),
                tone="neutral",
            )

            # Call AI provider (one retry is handled inside enhance)
            ai_resp = await enhance(ai_req)

            # Apply AI enhancements
            from backend.app.ai.provider import apply_ai
            response = apply_ai(response, ai_resp)

        except AIProviderError as e:
            # AI failed - return rules-only with warning
            logger.warning(f"AI enhancement failed: {e}")
            response.meta.warnings.append("AI unavailable: rules only")
            response.meta.engine = "rules"
        except Exception as e:
            # Any other error - return rules-only with warning
            logger.warning(f"AI enhancement unexpected error: {e}")
            response.meta.warnings.append("AI unavailable: rules only")
            response.meta.engine = "rules"

    # Step 6: Cache response (includes ai_opt_in in key)
    cache_set(payload.session_id, masked_text, response, payload.ai_opt_in)

    elapsed = time.time() - start_time
    logger.info(
        f"Analysed request for session {payload.session_id} in {elapsed:.3f}s "
        f"(text_len={len(payload.text)}, masked_len={len(masked_text)}, ai_opt_in={payload.ai_opt_in})"
    )

    return response


@router.post("/api/merge", response_model=MergeResponse)
async def merge_reply(
    request: Request,
    payload: MergeRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> MergeResponse:
    """
    Merge a client reply into the analysis.

    Phase 2 implementation - currently returns a placeholder response.
    """
    # TODO: Implement merge logic in Phase 2
    # For now, return a minimal valid response
    from datetime import datetime, timezone
    from backend.app.contracts import EvidenceItem, Question, Brief, BriefField, Meta, ChangeLogEntry

    return MergeResponse(
        points=payload.points,
        change_log=[],
        questions=[],
        brief=Brief(fields=[], checklist=[]),
        meta=Meta(engine="rules", warnings=["Merge endpoint not yet implemented (Phase 2)"]),
    )