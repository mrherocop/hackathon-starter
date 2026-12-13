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
    Version,
    VersionListResponse,
    DiffRequest,
    DiffResponse,
    ExportRequest,
    ExportResponse,
    ShareRequest,
    ShareResponse,
)
from backend.app.engine import analyse as engine_analyse
from backend.app.engine.ai_enhance import merge_ai_suggestions, build_ai_enhance_request
from backend.app.engine.merge import parse_client_reply, build_merge_response
from backend.app.kb import load_kb
from backend.app.privacy import mask, cache_get, cache_set
from backend.app.rate_limiter import rate_limit_dependency
from backend.app.ai.provider import apply_ai
from backend.app.version_store import (
    save_version,
    get_version,
    list_versions,
    compute_diff,
    export_brief,
    create_share_link,
)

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
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text cannot be empty",
        )

    if len(payload.text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Request text exceeds 5000 character limit",
        )

    # Step 1: Mask PII
    masked_text, redactions = mask(payload.text)

    # Step 2: Load knowledge base
    kb = load_kb(payload.domain, include_all_domains=(payload.domain is None))

    # Step 3: Run engine (rules-only) to get questions
    response = engine_analyse(masked_text, payload.domain, kb)

    # Build AI request
    ai_request = build_ai_enhance_request(masked_text, payload.domain, response.points, response.questions)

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
    kb = load_kb(payload.domain, include_all_domains=(payload.domain is None))

    # Step 4: Run engine (rules-only) - pass full KB dict
    response = engine_analyse(masked_text, payload.domain, kb)

    # Add redactions to response (engine returns empty redactions since masked_text already has them)
    response.redactions = redactions

    # Step 5: AI enhancement (if opted in)
    if payload.ai_opt_in:
        from backend.app.ai.provider import AIProviderError

        # Build AI request
        ai_request = build_ai_enhance_request(masked_text, payload.domain, response.points, response.questions)

        # Call real AI
        ai_response = await apply_ai(ai_request, masked_text, response.points)

        # Merge AI suggestions with rules results
        merged_points = merge_ai_suggestions(
            rules_items=response.points,
            ai_suggestions=ai_response.suggestions,
            masked_text=masked_text,
            vague_terms=kb["vague_terms"]
        )
        response.points = merged_points

        # Rebuild questions and brief from merged points
        from backend.app.engine.questions_brief import build_questions, build_brief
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


# --- Round 2: Versioning & Export Endpoints ---


@router.get("/api/versions", response_model=VersionListResponse)
async def list_versions_endpoint(
    session_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> VersionListResponse:
    """List all saved versions for a session."""
    return list_versions(session_id)


@router.get("/api/versions/{version_id}")
async def get_version_endpoint(
    session_id: str,
    version_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> Version:
    """Get a specific version by ID."""
    version = get_version(session_id, version_id)
    if not version:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Version {version_id} not found for session {session_id}",
        )
    return version


@router.post("/api/versions")
async def save_version_endpoint(
    request: Request,
    payload: dict,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> Version:
    """Save current analysis as a new version."""
    session_id = payload.get("session_id")
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="session_id is required",
        )

    version = Version(
        version_id="",
        session_id=session_id,
        masked_text=payload["masked_text"],
        redactions=payload["redactions"],
        detected_domains=payload["detected_domains"],
        points=payload["points"],
        hidden_scope=payload["hidden_scope"],
        questions=payload["questions"],
        brief=payload["brief"],
        meta=payload["meta"],
        version_meta=None,
    )

    label = payload.get("label")
    source = payload.get("source", "manual")

    saved = save_version(session_id, version, label=label, source=source)
    return saved


@router.delete("/api/versions/{version_id}")
async def delete_version_endpoint(
    session_id: str,
    version_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> dict:
    """Delete a specific version."""
    from backend.app.version_store import _version_store
    if session_id in _version_store and version_id in _version_store[session_id]:
        del _version_store[session_id][version_id]
        from backend.app.version_store import _save_store
        _save_store()
        return {"ok": True, "version_id": version_id}
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Version {version_id} not found for session {session_id}",
    )


@router.post("/api/diff", response_model=DiffResponse)
async def diff_versions_endpoint(
    request: Request,
    payload: DiffRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> DiffResponse:
    """Compute diff between two versions."""
    try:
        return compute_diff(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(e),
        )


@router.post("/api/export", response_model=ExportResponse)
async def export_brief_endpoint(
    request: Request,
    payload: ExportRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> ExportResponse:
    """Export brief in specified format."""
    return export_brief(payload)


@router.post("/api/share", response_model=ShareResponse)
async def share_brief_endpoint(
    request: Request,
    payload: ShareRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> ShareResponse:
    """Create a shareable link for a brief."""
    return create_share_link(payload)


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
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Reply text cannot be empty",
        )

    # Load KB for domain context
    kb = load_kb(payload.domain, include_all_domains=(payload.domain is None))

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