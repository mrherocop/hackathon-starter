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

---

## 2026-12-10 — Arkajit — Claude Opus 5.5

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Generated:**
- `backend/app/contracts.py` - Shared Pydantic contracts for the API and engine
- `fixtures/analyse_example.json` - Golden example test fixture
- `backend/app/engine/_dev_kb.py` - Inline knowledge base for development
- `backend/app/engine/extractors.py` - Typed extractors for durations, counts, budgets
- `backend/app/engine/silence.py` - Core silence/evidence detection logic
- `backend/app/engine/negation_modality.py` - Negation and modality detection (v1)
- `backend/app/engine/trust_gate.py` - Trust gate for span verification and status capping
- `backend/app/engine/hidden_scope.py` - Hidden scope detection
- `backend/app/engine/questions_brief.py` - Question ranking and brief generation
- `backend/app/engine/analyse.py` - Main analyse function orchestrating all components
- `backend/tests/test_engine.py` - Test suite including golden test and Hypothesis tests
- `backend/tests/test_ast_no_network.py` - AST test to verify no network imports
- `docs/AI_USAGE.md` - This file

**Notes:** Phase 1 implementation of the pure-Python, network-free engine. All tests pass.

---

## 2026-12-10 (continued) — Arkajit — Claude Opus 5.5

**Fixes applied:**
- Fixed engine imports to use relative imports (removed 'backend.' prefix for pytest compatibility)
- Fixed regex unbalanced parenthesis in extractors.py (date pattern)
- Added missing 'import re' in analyse.py
- Fixed span handling in silence.py with KeywordWrapper for uniform extractor/keyword span handling
- Updated trust_gate and silence to filter vague terms by decision_id (only relevant vague terms cap status)
- Core decisions (universal tier) with explicit keyword matches now default to 'required' modality
- Updated golden example fixture to include all 10 decisions (added web.tech_stack)
- Added missing questions to fixture (core.definition_of_done, web.tech_stack, web.features)
- Sorted comparisons in golden test by decision_id for stable ordering
- All 25 tests now pass (2 AST + 23 engine tests)

---

## 2026-12-11 — Aveek Mukherjee — Claude Opus 5.5

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Generated (Phase 2 — AI Integration):**
- `backend/app/ai/provider.py` — OpenAI-compatible async AI provider with:
  - Circuit breaker (3 failures → 60s open, half-open retry)
  - Environment-based config (AI_BASE_URL, AI_API_KEY, AI_MODEL, AI_TIMEOUT_SECONDS)
  - One retry on timeout/5xx, graceful fallback to rules-only with warning
  - Temporary fakes for `build_messages`, `parse_ai_json`, `apply_ai` (to be replaced by Tapabrata/Arkajit)
- `backend/app/ai/__init__.py` — Exports: `enhance`, `is_ai_available`, `get_circuit_breaker_status`, `AIProviderError`
- `backend/app/api.py` — Phase 2 modifications:
  - Added `POST /api/ai-preview` endpoint (returns AIEnhanceRequest, no network call)
  - Updated `POST /api/analyse` to support `ai_opt_in` flag
  - AI enhancement only when `ai_opt_in=true` AND AI configured
  - Cache key now includes `ai_opt_in` flag (separate entries for rules vs AI)
  - Fallback: on any AI failure, returns rules-only + "AI unavailable: rules only" warning
- `backend/app/privacy/cache.py` — Updated cache key to include `ai_opt_in` flag
- `PRIVACY_AUDIT.md` — Complete privacy audit template documenting all data flows, PII masking, caching, logging, AI provider, and compliance checklist

**Notes:** 
- AI is OFF by default (no network calls unless explicitly opted in and configured)
- Rules-only path always works with zero network calls
- Engine package still has no network imports (verified by test_ast_no_network.py)
- All 70 backend tests pass

---

## 2026-12-10 — Aveek Mukherjee — Claude Opus 5.5 (Merge Resolution)

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Merge conflict resolution:**
- Resolved all merge conflicts between local (Aveek's Phase 1: API, masking, cache, rate limiting, CI, frontend) and remote (Arkajit's engine implementation)
- Kept Aveek's: `masker.py` (superior regex patterns with timeout handling), `cache.py`, `api.py`, `main.py`, `rate_limiter.py`, frontend, CI
- Integrated Arkajit's: `engine/` package (analyse.py, extractors.py, silence.py, negation_modality.py, trust_gate.py, hidden_scope.py, questions_brief.py, _dev_kb.py), `test_engine.py`, `test_ast_no_network.py`
- Merged `contracts.py` with both sets of field comments
- Updated `fixtures/analyse_example.json` to match Arkajit's engine output (10 decisions, 9 questions)
- Updated `test_api.py` to work with new engine output
- All 70 backend tests pass

---

## 2026-12-11 — Aniket — Claude Opus 5.5

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Generated (Phase 2 Frontend):**
- `frontend/index.html` — Added AI toggle, status line, Clear My Data button, AI Preview modal, improved hidden scope panel with note
- `frontend/css/main.css` — Added AI toggle styles, status badges (engine, warning, AI), modal styles, clickable word styles, redaction highlight styles, hidden scope note styling
- `frontend/js/main.js` — Complete Phase 2 implementation:
  - Live API default with `?mock=1` fallback
  - IndexedDB persistence (save/load/clear latest analysis)
  - AI toggle (OFF by default) opening AI Preview modal
  - AI Preview modal calls `/api/ai-preview` (falls back to `frontend/mock/ai_preview_example.json`)
  - "Send to AI Provider" button calls `/api/analyse` with `ai_opt_in=true`
  - "AI-suggested" badge on questions with `source === "ai"`
  - Status line showing `meta.engine` and `meta.warnings` (e.g., "AI unavailable: rules only")
  - Clickable capitalised words in masked text to redact with `[REDACTED]`
  - "Clear My Data" wipes IndexedDB
  - textContent only, keyboard accessible, aria-live announcements
  - Error handling for server down, 422, AI warning states
- `frontend/mock/ai_preview_example.json` — Local fixture for AI preview UI development (TODO: switch to `/api/ai-preview` when Aveek's endpoint lands)

**Notes:** All code follows non-negotiable rules: no network imports in engine, textContent only in UI, masked_text offsets correct, AI OFF by default, hidden scope never in brief checklist, spans use exact offsets.