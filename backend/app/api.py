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
from fastapi.responses import HTMLResponse

from backend.app.contracts import (
    AnalyseRequest,
    AnalyseResponse,
    DiffRequest,
    DiffResponse,
    MergeRequest,
    MergeResponse,
    AIEnhanceRequest,
    Question,
    ShareRequest,
    ShareResponse,
    Version,
    VersionListResponse,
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
    Zero-network preview of the exact PII-masked payload that would be sent to AI.
    Used by the explicit Opt-In preview modal before any external call.
    """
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

    from backend.app.ai.provider import get_config

    masked_text, redactions = mask(payload.text)
    kb = load_kb(payload.domain)
    response = engine_analyse(masked_text, payload.domain, kb["decisions"])
    cfg = get_config()

    missing_ids = [
        p.decision_id for p in response.points if p.verification_status in ("Missing", "Unclear")
    ]

    return {
        "masked_text": masked_text,
        "redactions": [r.model_dump() for r in redactions],
        "questions": [q.model_dump() for q in response.questions],
        "missing_decision_ids": missing_ids,
        "provider_configured": cfg.is_configured(),
        "model": cfg.model if cfg.is_configured() else "Not configured (rules-only fallback)",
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

    # Step 5: AI enhancement (explicit opt-in only; strict fail-open to rules-only)
    if payload.ai_opt_in:
        import asyncio
        from backend.app.ai.provider import generate_extra_questions, get_config as get_ai_config

        try:
            ai_request = build_ai_enhance_request(masked_text, payload.domain, response.points, response.questions)
            covered_topics = {
                p.decision_id.split(".")[-1]
                for p in response.points
                if p.verification_status in ("Confirmed", "Unclear") and p.exact_text_span is not None
            }
            extracted_summary = [
                f"{p.decision_id}: {p.extracted_value or p.exact_text_span.text} [{p.verification_status}]"
                for p in response.points
                if p.exact_text_span is not None
            ]
            # Run evidence enhancement and extra question generation in parallel
            # so slow/timed-out evidence enhancement never blocks custom AI questions.
            ai_response, extra_qs = await asyncio.gather(
                apply_ai(ai_request, masked_text, response.points),
                generate_extra_questions(
                    masked_text,
                    payload.domain,
                    response.questions,
                    covered_topics=covered_topics,
                    extracted_summary=extracted_summary,
                ),
                return_exceptions=True,
            )

            ai_used = False
            if not isinstance(ai_response, Exception) and ai_response.model and not ai_response.model.startswith("rules-only"):
                merged_points = merge_ai_suggestions(
                    rules_items=response.points,
                    ai_suggestions=ai_response.suggestions,
                    masked_text=masked_text,
                    vague_terms=kb["vague_terms"],
                )
                response.points = merged_points

                from backend.app.engine.questions_brief import build_questions, build_brief
                response.questions = build_questions(merged_points, kb["decisions"])
                response.brief = build_brief(merged_points, kb["decisions"])

                response.meta.ai_latency_ms = ai_response.latency_ms
                response.meta.ai_model = ai_response.model
                ai_used = True

            if not isinstance(extra_qs, Exception) and extra_qs:
                # Re-deduplicate against current questions before appending
                from backend.app.ai.provider import filter_ai_extra_questions
                raw_dicts = [
                    {
                        "key": q.decision_id.replace("ai.custom.", ""),
                        "text": q.text,
                        "priority": q.priority,
                        "reason": q.reason,
                        "options": q.options,
                    }
                    for q in extra_qs
                ]
                deduped = filter_ai_extra_questions(raw_dicts, response.questions, covered_topics=covered_topics)
                if deduped:
                    response.questions = response.questions + deduped
                    response.meta.ai_model = response.meta.ai_model or get_ai_config().model
                    ai_used = True

            if ai_used:
                response.meta.engine = "rules+ai"
            else:
                response.meta.warnings.append("AI unavailable: rules only")
        except Exception as exc:
            logger.warning(f"AI enhancement failed, falling back to rules-only: {exc}")
            response.meta.warnings.append("AI unavailable: rules only")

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

    # Parse and merge against masked_reply so all span offsets match Trust Gate verification
    merged_items = parse_client_reply(
        reply_text=masked_reply,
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


@router.post("/api/resolve-vague")
async def resolve_vague_endpoint(
    payload: dict,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> dict:
    """
    Resolve an ambiguous term (e.g. "modern", "fast", "scalable") into concrete
    plain-language options. Uses KB options by default; uses NVIDIA NIM only when
    use_ai=True and configured, failing open to KB options on error.
    """
    from backend.app.ai.provider import resolve_vague_term

    term = str(payload.get("term") or "").strip()
    if not term:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="term is required",
        )

    decision_id = payload.get("decision_id")
    raw_text = str(payload.get("text") or "")
    masked_text, _ = mask(raw_text) if raw_text else ("", [])
    domain = payload.get("domain")
    use_ai = bool(payload.get("use_ai", False))

    kb = load_kb(domain)
    kb_explanation = ""
    kb_options: list[str] = []
    for vt in kb["vague_terms"]:
        if vt.term.lower() == term.lower():
            kb_explanation = vt.explanation
            kb_options = list(vt.options or [])
            if not decision_id:
                decision_id = vt.decision_id
            break

    # Fall back to matching decision's options if vague term didn't define its own
    if not kb_options and decision_id:
        for d in kb["decisions"]:
            if d.id == decision_id and d.options:
                kb_options = list(d.options[:6])
                break

    return await resolve_vague_term(
        term=term,
        decision_id=decision_id,
        masked_text=masked_text,
        kb_explanation=kb_explanation,
        kb_options=kb_options,
        use_ai=use_ai,
    )


# --- Persistent Version History, Visual Diff & Client Share Links ---

@router.get("/api/versions", response_model=VersionListResponse)
async def list_versions_endpoint(
    session_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> VersionListResponse:
    from backend.app.version_store import list_versions
    return list_versions(session_id)


@router.get("/api/versions/{version_id}", response_model=Version)
async def get_version_endpoint(
    session_id: str,
    version_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> Version:
    from backend.app.version_store import get_version
    version = get_version(session_id, version_id)
    if not version:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Version {version_id} not found for session {session_id}",
        )
    return version


@router.post("/api/versions", response_model=Version)
async def save_version_endpoint(
    payload: dict,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> Version:
    from backend.app.version_store import save_version
    session_id = str(payload.get("session_id") or "").strip()
    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="session_id is required",
        )
    version = Version(
        version_id="",
        session_id=session_id,
        masked_text=str(payload.get("masked_text") or ""),
        redactions=payload.get("redactions") or [],
        detected_domains=payload.get("detected_domains") or [],
        points=payload.get("points") or [],
        hidden_scope=payload.get("hidden_scope") or [],
        questions=payload.get("questions") or [],
        brief=payload["brief"],
        meta=payload.get("meta") or {},
        version_meta=None,
    )
    label = payload.get("label")
    source = payload.get("source", "manual")
    if source not in ("manual", "auto_merge", "ai_enhanced"):
        source = "manual"
    return save_version(session_id, version, label=label, source=source)


@router.delete("/api/versions/{version_id}")
async def delete_version_endpoint(
    session_id: str,
    version_id: str,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> dict:
    from backend.app.version_store import delete_version
    if delete_version(session_id, version_id):
        return {"ok": True, "version_id": version_id}
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Version {version_id} not found for session {session_id}",
    )


@router.post("/api/diff", response_model=DiffResponse)
async def diff_versions_endpoint(
    payload: DiffRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> DiffResponse:
    from backend.app.version_store import compute_diff
    try:
        return compute_diff(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )


@router.post("/api/share", response_model=ShareResponse)
async def share_brief_endpoint(
    payload: ShareRequest,
    _rate_limit: Annotated[None, Depends(rate_limit_dependency)],
) -> ShareResponse:
    from backend.app.version_store import create_share_link
    return create_share_link(payload)


@router.get("/share/{share_id}", response_class=HTMLResponse)
async def view_shared_brief(share_id: str) -> HTMLResponse:
    from backend.app.version_store import get_shared_version, render_shared_html
    version = get_shared_version(share_id)
    if not version:
        not_found = """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Shared Brief Not Found — BriefReady</title>
    <style>
        body { font-family: system-ui, sans-serif; background: #e9edc9; color: #2b3320; margin: 0; padding: 3rem 1rem; }
        .card { max-width: 520px; margin: 0 auto; background: #fefae0; border: 1px solid #ccd5ae; border-radius: 12px; padding: 2rem; text-align: center; }
        a { display: inline-block; margin-top: 1rem; padding: 0.6rem 1.2rem; background: #d4a373; color: #2b3320; text-decoration: none; font-weight: 600; border-radius: 8px; }
    </style>
</head>
<body>
    <div class="card">
        <h1>Brief not found or expired</h1>
        <p>This shared link is no longer available or has expired.</p>
        <a href="/dashboard.html">Open BriefReady</a>
    </div>
</body>
</html>"""
        return HTMLResponse(content=not_found, status_code=status.HTTP_404_NOT_FOUND)
    return HTMLResponse(content=render_shared_html(version))