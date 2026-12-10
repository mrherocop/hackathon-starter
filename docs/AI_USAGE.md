# AI Usage Log

This file tracks AI-assisted development for the BriefReady project.
Each session should append an entry with date, author, tool/model used, and what was generated.

---

## 2026-12-10 — Aveek Mukherjee — Claude Opus 5.5

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Generated:**
- Complete Phase 1 backend skeleton:
  - `pyproject.toml` with dependencies (FastAPI, Uvicorn, Pydantic, regex, pytest, Hypothesis)
  - `backend/app/contracts.py` — Shared Pydantic models (all types from spec)
  - `backend/app/privacy/masker.py` — PII masking with regex patterns (email, phone, URL, UPI, handle, numeric ID)
  - `backend/app/privacy/cache.py` — In-memory TTL cache (15 min, 200 entries, session+hash keyed)
  - `backend/app/rate_limiter.py` — Per-IP rate limiting (30 req/min, sliding window)
  - `backend/app/engine/__init__.py` + `stub.py` — Engine hook returning golden example
  - `backend/app/kb/loader.py` + JSON files — Knowledge base (universal/web decisions, vague terms, hidden triggers)
  - `backend/app/api.py` — POST /api/analyse, GET /api/health, input validation (5000 char cap, empty check)
  - `backend/app/main.py` — FastAPI app with static file serving, CORS, rate limit headers middleware
  - `backend/tests/test_masker.py` — Comprehensive masker tests (all PII types, offsets, UPI vs email precedence)
  - `backend/tests/test_cache.py` — Cache tests (TTL, LRU, session isolation, size limits)
  - `backend/tests/test_api.py` — API integration tests (valid/invalid requests, masking verification, cache, rate limit headers)
  - `.github/workflows/ci.yml` — GitHub Actions CI (pytest, ruff, frontend checks)
  - `frontend/index.html` — Semantic HTML with input, results sections
  - `frontend/css/main.css` — Complete styling with design tokens, dark mode, status badges, responsive
  - `frontend/js/main.js` — Vanilla ES module for API calls and rendering (textContent only)
  - `.env.example` — Environment template (no keys)
  - `README.md` — Full documentation with run instructions

**Notes:** All code follows non-negotiable rules: no network imports in engine, textContent only in UI, masked_text offsets correct, golden example returned by stub, CI configured.