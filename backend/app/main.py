"""
BriefReady FastAPI Application Entry Point.
"""
from __future__ import annotations
from fastapi import FastAPI
from backend.app.api import router as api_router

app = FastAPI(
    title="BriefReady API",
    description="Intake and clarification engine for freelance project requests",
    version="0.1.0",
)

app.include_router(api_router, prefix="/api")


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)