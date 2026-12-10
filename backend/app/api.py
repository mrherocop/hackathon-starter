"""
API routes for BriefReady.

POST /api/analyse - Analyse a project request
GET /api/health - Health check
"""

import logging
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import ValidationError

from backend.app.contracts import (
    AnalyseRequest,
    AnalyseResponse,
    MergeRequest,
    MergeResponse,
)
from backend.app.engine import analyse as engine_analyse
from backend.app.kb import load_kb
from backend.app.privacy import mask, cache_get, cache_set
from backend.app.rate_limiter import rate_limit_dependency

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


@router.post("/api/analyse", response_model=AnalyseResponse)
async def analyse_request(
    request: Request,
    payload: AnalyseRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> AnalyseResponse:
    """
    Analyse a freelance project request.

    Returns masked text, extracted points, hidden scope, questions, and a brief.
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

    # Step 2: Check cache
    cached = cache_get(payload.session_id, masked_text)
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

    # Step 5: Cache response
    cache_set(payload.session_id, masked_text, response)

    elapsed = time.time() - start_time
    logger.info(
        f"Analysed request for session {payload.session_id} in {elapsed:.3f}s "
        f"(text_len={len(payload.text)}, masked_len={len(masked_text)})"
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