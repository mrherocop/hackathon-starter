"""
BriefReady - FastAPI Application Entry Point.

Run with: uvicorn app.main:app --reload
Serves frontend at http://localhost:8000
API at http://localhost:8000/api/*
"""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError
from dotenv import load_dotenv

load_dotenv()

from backend.app.api import router as api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup
    print("Starting BriefReady...")
    print(f"Frontend directory: {get_frontend_dir()}")
    yield
    # Shutdown
    print("Shutting down BriefReady...")


def get_frontend_dir() -> Path:
    """Get the frontend directory path."""
    # backend/app/main.py -> backend/app/ -> backend/ -> project root / frontend
    return Path(__file__).parent.parent.parent / "frontend"


app = FastAPI(
    title="BriefReady",
    description="Intake and clarification engine for freelance project requests",
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS - limited to same origin by default
# In production, configure allowed_origins from environment
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:8000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


# Middleware to add rate limit headers to all responses
@app.middleware("http")
async def add_rate_limit_headers(request: Request, call_next):
    response = await call_next(request)
    # Add rate limit headers if they were set by the dependency
    if hasattr(request.state, "rate_limit_headers"):
        for key, value in request.state.rate_limit_headers.items():
            response.headers[key] = value
    return response


# Include API routes
app.include_router(api_router)


# Global exception handler for validation errors
@app.exception_handler(ValidationError)
async def validation_exception_handler(request: Request, exc: ValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
    )


# Serve frontend static files
frontend_dir = get_frontend_dir()
if frontend_dir.exists():
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
else:
    print(f"WARNING: Frontend directory not found at {frontend_dir}")


# Root redirect handled by StaticFiles html=True


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )