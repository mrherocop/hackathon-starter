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
from backend.app.engine.ai_enhance import merge_ai_suggestions, build_ai_enhance_request
from backend.app.engine.merge import parse_client_reply, build_merge_response
from backend.app.kb import load_kb
from backend.app.privacy import mask, cache_get, cache_set
from backend.app.rate_limiter import rate_limit_dependency
from backend.app.ai.provider import apply_ai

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


@router.post("/api/ai-preview")
async def ai_preview(
    request: Request,
    payload: AnalyseRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
):
    """
    Preview AI suggestions without merging - for UI preview modal.
    Makes actual AI call if configured, otherwise returns empty suggestions.
    """
    # Input validation: empty text
    if not payload.text or not payload.text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Request text cannot be empty",
        )

    if len(payload.text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Request text exceeds 5000 character limit",
        )

    # Step 1: Mask PII
    masked_text, redactions = mask(payload.text)

    # Step 2: Load knowledge base
    kb = load_kb(payload.domain)

    # Step 3: Run engine (rules-only) to get current items
    response = engine_analyse(masked_text, payload.domain, kb["decisions"])

    # Build AI request
    ai_request = build_ai_enhance_request(masked_text, payload.domain, response.points)

    # Call AI (will return empty if not configured)
    ai_response = await apply_ai(ai_request, masked_text, response.points)

    return {
        "suggestions": [s.model_dump() for s in ai_response.suggestions],
        "model": ai_response.model,
        "latency_ms": ai_response.latency_ms,
        "truncated": ai_response.truncated,
    }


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
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Request text cannot be empty",
        )

    # Input validation: max 5000 chars (also enforced by Pydantic)
    if len(payload.text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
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

    # Step 5: AI enhancement (if opted in)
    if payload.ai_opt_in:
        from backend.app.ai.provider import AIProviderError

        # Build AI request
        ai_request = build_ai_enhance_request(masked_text, payload.domain, response.points, response.questions)

        # Call real AI
        ai_response = await apply_ai(ai_request, masked_text, response.points)

        # Merge AI suggestions with rules results
        kb = load_kb(payload.domain)
        merged_points = merge_ai_suggestions(
            rules_items=response.points,
            ai_suggestions=ai_response.suggestions,
            masked_text=masked_text,
            vague_terms=kb["vague_terms"]
        )
        response.points = merged_points

        # Rebuild questions and brief from merged points
        from backend.app.engine.questions_brief import build_questions, build_brief
        kb = load_kb(payload.domain)
        response.questions = build_questions(merged_points, kb["decisions"])
        response.brief = build_brief(merged_points, kb["decisions"])

        # Update meta
        response.meta.engine = "rules+ai"
        response.meta.ai_latency_ms = ai_response.latency_ms
        response.meta.ai_model = ai_response.model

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
    Merge a client's reply into the analysis.

    Takes the previous analysis questions + client's free-text reply,
    extracts new evidence, updates points, rebuilds questions and brief.
    """
    from backend.app.privacy.masker import mask as mask_text

    # Input validation: empty reply text
    if not payload.reply_text or not payload.reply_text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Reply text cannot be empty",
        )

    # Load KB for domain context
    kb = load_kb(payload.domain)

    # Mask reply text
    masked_reply, reply_redactions = mask_text(payload.reply_text)

    # Parse and merge
    merged_items = parse_client_reply(
        reply_text=payload.reply_text,
        questions=payload.questions,
        decisions=kb["decisions"],
        vague_terms=kb["vague_terms"],
        previous_items=payload.previous_points
    )

    # Build response
    response = build_merge_response(
        merged_items=merged_items,
        decisions=kb["decisions"],
        original_questions=payload.questions,
        reply_text=payload.reply_text,
        masked_reply=masked_reply
    )

    return response


@router.post("/api/export")
async def export_brief_endpoint(
    payload: dict,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> dict:
    """Export a project brief as a contract-ready PDF (base64)."""
    import base64
    from types import SimpleNamespace
    from backend.app.contracts import Brief, BriefField, HiddenScopeItem, Span
    from backend.app.pdf_generator import generate_contract_pdf

    version_data = payload.get("version") or {}
    include_checklist = bool(payload.get("include_checklist", True))

    brief_data = version_data.get("brief") or {}
    fields = [BriefField(**f) for f in (brief_data.get("fields") or [])]
    checklist = list(brief_data.get("checklist") or [])

    hidden_items = []
    for hs in version_data.get("hidden_scope") or []:
        if isinstance(hs, dict) and hs.get("trigger_span"):
            hidden_items.append(HiddenScopeItem(**hs))
        elif isinstance(hs, dict):
            hidden_items.append(
                HiddenScopeItem(
                    trigger_span=Span(text=hs.get("trigger", "Implied scope"), start=0, end=0),
                    implications=list(hs.get("implications") or []),
                    question=hs.get("question") or "Confirm this implied scope item?",
                )
            )

    version_obj = SimpleNamespace(
        version_id=version_data.get("version_id") or "draft",
        detected_domains=list(version_data.get("detected_domains") or []),
        brief=Brief(fields=fields, checklist=checklist),
        hidden_scope=hidden_items,
        version_meta=SimpleNamespace(
            created_at=(version_data.get("version_meta") or {}).get("created_at", ""),
            label=(version_data.get("version_meta") or {}).get("label"),
        ) if version_data.get("version_meta") else None,
    )

    pdf_bytes = generate_contract_pdf(version_obj, include_checklist=include_checklist)
    return {
        "content": base64.b64encode(pdf_bytes).decode("ascii"),
        "content_type": "application/pdf",
        "filename": f"brief-contract-{version_obj.version_id}.pdf",
    }