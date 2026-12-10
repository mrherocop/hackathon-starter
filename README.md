# BriefReady

An intake and clarification engine for freelance project requests. A freelancer pastes a vague client request; the app returns labelled points (Confirmed / Unclear / Missing / Needs confirmation), each tied to an exact text span, plus ranked client questions, hidden-scope prompts, and a cautious brief.

## Tech Stack

- **Backend**: Python 3.11+, FastAPI, Uvicorn, Pydantic v2
- **Testing**: pytest, Hypothesis
- **Frontend**: Plain HTML/CSS/Vanilla JS (ES modules, no bundler)
- **Engine**: Pure Python, network-free, deterministic rules

## Project Structure

```
briefready/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point
│   │   ├── api.py               # API routes
│   │   ├── contracts.py         # Shared Pydantic models
│   │   ├── engine/              # Core analysis engine (Arkajit)
│   │   │   ├── __init__.py
│   │   │   ├── analyse.py       # Main analyse function
│   │   │   ├── extractors.py    # Typed extractors (durations, counts, budgets)
│   │   │   ├── silence.py       # Core evidence detection
│   │   │   ├── negation_modality.py  # Negation & modality (v1)
│   │   │   ├── trust_gate.py    # Span verification & status capping
│   │   │   ├── hidden_scope.py  # Hidden scope detection
│   │   │   ├── questions_brief.py # Question ranking & brief generation
│   │   │   └── _dev_kb.py       # Inline KB for development
│   │   ├── privacy/
│   │   │   ├── masker.py        # PII masking
│   │   │   └── cache.py         # In-memory session cache
│   │   └── kb/
│   │       └── loader.py        # KB loader (Tapabrata)
│   ├── tests/
│   │   ├── test_engine.py       # Engine tests (golden + Hypothesis)
│   │   └── test_ast_no_network.py # AST test for forbidden imports
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── css/main.css
│   └── js/main.js
├── fixtures/
│   └── analyse_example.json     # Golden example
├── docs/
│   └── AI_USAGE.md              # AI usage log
├── .env.example
├── .gitignore
└── CLAUDE.md
```

## Quick Start

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

Serve the frontend directory with any static server:

```bash
cd frontend
python -m http.server 3000
```

Or use the VS Code Live Server extension.

### Run Tests

```bash
cd backend
pytest tests/ -v
```

## API Endpoints

- `POST /api/analyse` - Analyse a client request
- `GET /api/health` - Health check

### Analyse Request

```json
{
  "text": "Build a modern website quickly. Need login and payment.",
  "session_id": "session_123",
  "domain": "web",
  "ai_opt_in": false
}
```

### Analyse Response

```json
{
  "masked_text": "Build a modern website quickly. Need login and payment.",
  "redactions": [],
  "detected_domains": ["web"],
  "points": [
    {
      "decision_id": "core.deliverable",
      "exact_text_span": {"text": "website", "start": 15, "end": 22, "origin": "request"},
      "extracted_value": "website",
      "negation_status": false,
      "modality": "required",
      "verification_status": "Confirmed",
      "confidence": 1.0,
      "source": "rules",
      "timestamp": "2026-01-15T10:00:00Z",
      "note": "Explicit deliverable mentioned"
    },
    ...
  ],
  "hidden_scope": [...],
  "questions": [...],
  "brief": {...},
  "meta": {"engine": "rules", "warnings": []}
}
```

## Engine Rules (Non-Negotiable)

1. **"Confirmed" only if**: exact span exists verbatim in masked_text, negation_status is false, modality is "required", and no unresolved vague/hedge term applies
2. **Implied work (hidden scope)** is NEVER a requirement - always "Needs confirmation" plus a question
3. **AI is OFF by default** - rules-only path must work with zero network calls
4. **Engine package must NOT import network libraries** (httpx, requests, aiohttp, urllib.request, socket)
5. **Never store request text on disk or in logs**
6. **UI inserts user/AI text with textContent only** - never innerHTML

## Development

### Adding New Decisions

Edit `backend/app/engine/_dev_kb.py` to add new `Decision` objects to `UNIVERSAL_DECISIONS` or `WEB_DECISIONS`.

### Adding Vague Terms

Add to `VAGUE_TERMS` list in `_dev_kb.py` with `kind: "vague"` or `"hedge"`.

### Adding Hidden Triggers

Add to `HIDDEN_TRIGGERS` list in `_dev_kb.py`.

## Team Roles

- **Arkajit**: Backend + Testing, core engine owner
- **Aveek**: API, privacy (masker, cache)
- **Tapabrata**: Knowledge base (JSON + loader)
- **Aniket**: Frontend, tests, fixtures

## License

MIT