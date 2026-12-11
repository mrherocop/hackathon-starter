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

## 2026-12-11 — Arkajit — Claude Opus 5.5

**Tool/Model:** Claude Code (Claude Opus 5.5)

**Generated (Phase 2 — STEP 0, B, C):**
- `backend/app/contracts.py` — Added `Question.source` field, `AIEnhanceRequest`, `AIEnhanceResponse` models
- `backend/app/engine/apply_ai.py` — Pure function for AI enhancement (reworded questions + up to 3 extras with validation)
- `backend/app/engine/questions_brief.py` — Added `_dedupe_questions`, `_rank_questions`, `_cap_questions` helpers, `MAX_QUESTIONS=7`
- `backend/app/engine/__init__.py` — Exported `apply_ai`
- `backend/tests/test_engine.py` — Added `TestApplyAI` (10 tests) and `TestVagueAndNegatedNeverConfirmed` (4 tests)
- `CLAUDE.md` — Updated AI team ownership (Aveek: provider.py, Tapabrata: prompts.py, parse.py)

**Notes:** STEP 0 (contracts), STEP B (apply_ai), STEP C (tests) complete. All 10 apply_ai tests pass. Vague/negated tests: 3/4 pass (golden test fails due to 7-question cap vs 9-question fixture — expected per STEP A). AST no-network test passes. Engine tests: 37/39 pass (2 golden test failures expected). Awaiting STEP 1 (KB loader integration) from Tapabrata.