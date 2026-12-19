# BriefReady

Intake and clarification engine for freelance project requests.

A freelancer pastes a vague client request; the app returns labelled points (Confirmed / Unclear / Missing / Needs confirmation), each tied to an exact text span, plus ranked client questions, hidden-scope prompts, and a cautious brief.

## Tech Stack

- **Backend**: Python 3.11+, FastAPI, Uvicorn, Pydantic v2
- **Frontend**: Plain HTML/CSS/Vanilla JS (ES modules, no bundler)
- **Testing**: pytest, pytest-asyncio, Hypothesis
- **CI**: GitHub Actions
- **Engine**: Pure Python, network-free, deterministic rules

## Project Structure

```
hackathon-starter/
├── .github/workflows/ci.yml      # GitHub Actions CI
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app entry point
│   │   ├── api.py                # API routes (/api/analyse, /api/health, /api/merge)
│   │   ├── contracts.py          # Shared Pydantic models (DO NOT EDIT without approval)
│   │   ├── engine/
│   │   │   ├── __init__.py
│   │   │   ├── analyse.py        # Main analyse function (Arkajit)
│   │   │   ├── extractors.py     # Typed extractors (durations, counts, budgets)
│   │   │   ├── silence.py        # Core evidence detection
│   │   │   ├── negation_modality.py  # Negation & modality
│   │   │   ├── trust_gate.py     # Span verification & status capping
│   │   │   ├── hidden_scope.py   # Hidden scope detection
│   │   │   ├── questions_brief.py # Question ranking & brief generation
│   │   │   └── _dev_kb.py        # Inline KB for development
│   │   ├── kb/
│   │   │   ├── loader.py         # Knowledge base loader
│   │   │   ├── *.json            # Decisions, vague terms, hidden triggers
│   │   ├── privacy/
│   │   │   ├── masker.py         # PII masking (regex-based)
│   │   │   └── cache.py          # In-memory TTL cache
│   │   └── rate_limiter.py       # Per-IP rate limiting
│   ├── tests/
│   │   ├── test_masker.py        # Masker unit tests
│   │   ├── test_cache.py         # Cache unit tests
│   │   ├── test_api.py           # API integration tests
│   │   ├── test_engine.py        # Engine tests (golden + Hypothesis)
│   │   └── test_ast_no_network.py # AST test for forbidden imports
│   ├── requirements.txt
│   └── pyproject.toml            # Project config
├── frontend/
│   ├── index.html                # Main UI
│   ├── css/main.css              # Styles
│   └── js/main.js                # Vanilla JS (ES modules)
├── fixtures/
│   └── analyse_example.json      # Golden example response
├── docs/
│   └── AI_USAGE.md               # AI usage log
├── .env.example                  # Environment template
├── .gitignore
├── CLAUDE.md                     # Project instructions
├── pyproject.toml                # Root config
└── README.md
```

## Quick Start

### Prerequisites

- Python 3.11+
- uv (recommended) or pip

### Installation

```bash
# Clone and enter directory
cd hackathon-starter

# Install dependencies (using uv)
uv sync --dev

# Or with pip
pip install -e ".[dev]"
```

### Configuration

```bash
# Copy example env file (no secrets required for Phase 1)
cp .env.example .env
```

### Run Development Server

```bash
# From project root
uvicorn backend.app.main:app --reload
```

Server starts at: **http://localhost:8000**

- Frontend UI: http://localhost:8000
- API docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

### Run Tests

```bash
# From project root
cd backend
pytest -v

# Or from root with working directory
pytest backend/tests -v
```

### Code Quality

```bash
# Lint
ruff check .

# Format
ruff format .

# Type check (if using mypy)
# mypy backend/app
```

## API Endpoints

### `GET /api/health`

Health check.

**Response:**
```json
{"status": "ok", "service": "briefready"}
```

### `POST /api/analyse`

Analyse a project request.

**Request:**
```json
{
  "text": "Build a modern website quickly.",
  "session_id": "unique-session-id",
  "domain": "web",
  "ai_opt_in": false
}
```

**Response:** `AnalyseResponse` (see `backend/app/contracts.py`)

Key fields:
- `masked_text`: Input with PII replaced by placeholders
- `redactions`: List of what was masked and where
- `points`: Extracted decisions with status (Confirmed/Unclear/Missing/Needs confirmation)
- `hidden_scope`: Implied work that needs confirmation
- `questions`: Ranked questions for the client
- `brief`: Draft brief with checklist

### `POST /api/merge` (Phase 2 - Not Implemented)

Merge a client reply into the analysis.

## PII Masking

The masker replaces:
- **Emails**: `user@example.com` → `[EMAIL_1]`
- **Phones**: `+91 9876543210` → `[PHONE_1]`
- **URLs**: `https://example.com` → `[URL_1]`
- **UPI IDs**: `name@bank` → `[UPI_1]`
- **Handles**: `@username` → `[HANDLE_1]`
- **Long numbers**: `123456789012` → `[NUMBER_1]`

Offsets in redactions refer to the **masked text**.

## Golden Example

Input: `"Build a modern website quickly."`

Expected output (abbreviated):
- **Confirmed**: `core.deliverable` = "website" (required)
- **Unclear**: `web.design_style` = "modern" (ambiguous), `core.deadline` = "quickly" (ambiguous)
- **Missing**: `web.page_count`, `web.features`, `core.content_owner`, `core.budget`, `core.revisions`, `core.definition_of_done`, `web.tech_stack`
- **Hidden scope**: Website implies responsive design, cross-browser testing, SEO, analytics
- **Questions**: 9 ranked questions (3 Blocking, 4 Important, 2 Nice to have)
- **Brief**: Deliverable = "website", everything else "To be confirmed"

See `fixtures/analyse_example.json` for full structure.

## Development Notes

### Non-Negotiable Rules

1. **Confirmed** only if: exact span in masked_text, negation_status=false, modality=required, no unresolved vague/hedge terms
2. **Hidden scope** is NEVER a requirement — always "Needs confirmation" + question
3. **AI OFF by default** — rules-only path works with zero network calls
4. **Engine package** must NOT import network libraries (httpx, requests, aiohttp, urllib, socket)
5. **Never store request text** on disk or in logs
6. **UI inserts text with textContent only** — never innerHTML
7. **Don't edit `contracts.py`** without approval from Arkajit and Tapabrata
8. **Small commits** with clear messages
9. **Log AI usage** in `docs/AI_USAGE.md`

### Swap Points

- `backend/app/engine/analyse.py` — Main engine entry point (Arkajit)
- `backend/app/kb/*.json` — Extend knowledge base (Tapabrata)
- `backend/app/api.py` — Add `/api/merge` endpoint (Phase 2)

### Team Areas

| Area | Owner | Files |
|------|-------|-------|
| Backend API, masking, cache, CI | Aveek | `backend/app/main.py`, `api.py`, `privacy/*`, `rate_limiter.py`, tests, `.github/workflows/ci.yml` |
| Engine (pure functions) | Arkajit | `backend/app/engine/` |
| Knowledge base | Tapabrata | `backend/app/kb/*.json`, `loader.py` |
| Frontend | Aniket | `frontend/*` |

## License

MIT (or as determined by hackathon rules)