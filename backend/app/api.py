"""
BriefReady API Routes.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException
from backend.app.contracts import AnalyseRequest, AnalyseResponse
from backend.app.engine import analyse_full

router = APIRouter()


@router.post("/analyse", response_model=AnalyseResponse)
async def analyse_endpoint(request: AnalyseRequest):
    """
    Analyse a client request and return structured clarification points.
    """
    try:
        response = analyse_full(
            text=request.text,
            session_id=request.session_id,
            domain=request.domain,
            ai_opt_in=request.ai_opt_in,
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/health")
async def health():
    return {"status": "ok", "engine": "rules"}