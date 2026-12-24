# BriefReady

> **Turn vague client requests into clear, verified briefs and contract-ready PDFs.**

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS%20%2B%20ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Tests](https://img.shields.io/badge/pytest-116%20passing-4CAF50)
![Privacy](https://img.shields.io/badge/Engine-Offline--First%20%26%20Zero--Log-2b3320)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-briefready.ts.net-d4a373?logo=fastapi&logoColor=2b3320)](https://briefready.chameleon-likert.ts.net/)

**Live Demo:** https://briefready.chameleon-likert.ts.net/ ([Dashboard](https://briefready.chameleon-likert.ts.net/dashboard.html) · [API Docs](https://briefready.chameleon-likert.ts.net/docs) · [Health](https://briefready.chameleon-likert.ts.net/api/health))

Freelancers often receive messy, ambiguous requests like *"Build a modern website quickly, maybe with payments, budget around \$2000."*

**BriefReady** masks personal details first, runs a deterministic, network-free rules engine backed by a **Trust Gate**, walks you through hidden scope and unanswered questions **one question at a time**, lets you edit the final checklist, and exports either a **copyable freelancer brief** or a **draft Project Brief & Scope Summary PDF** (with confirmation/sign-off lines).

---

## Core Principles

| Principle | How BriefReady Enforces It |
| --- | --- |
| **Assumptions ≠ Facts** | Vague/hedge terms (English & Hinglish like `"maybe"`, `"around"`, `"quickly"`, `"shayad"`) cap items at **Unclear**, never **Confirmed**. |
| **Exact-Span Evidence** | Every non-missing claim carries `{text, start, end}` offsets verified verbatim against `masked_text`. |
| **Hidden Scope Never Assumed** | Implied work (e.g., payments, hosting, SEO, auth) is marked **Needs confirmation** with a clarifying question. |
| **Privacy-First** | UPI IDs, emails, phone numbers, URLs, `@handles`, and long numeric IDs are masked in memory before analysis. Raw request text is never written to disk or logged. |
| **Pure, Network-Free Engine** | `backend/app/engine/` makes zero HTTP/network calls (enforced by AST tests in `backend/tests/test_ast_no_network.py`). |
| **Fail-Open AI** | Optional OpenAI-compatible / NVIDIA NIM enhancement sits behind a circuit breaker and falls back seamlessly to rules-only if unconfigured or unavailable. |

---

## User Flow

```mermaid
flowchart LR
    A["Landing Page (/)"] -->|"Get Started"| B["Dashboard (/dashboard.html)"]
    B -->|"Paste request / preset"| C["PII Masker & Rules Engine"]
    C --> D["Guided Clarification Form<br/>(1 question at a time)"]
    D -->|"Multi-select + conflict checks"| E["Final Review Checklist<br/>(Confirmed / Needs Conf. / Missing)"]
    E -->|"Inline edit"| E
    E --> F["Copy for Freelancer"]
    E --> G["Download Contract PDF"]
```

1. **Landing Page (`/`)** — Overview of capabilities with **Get Started →** and **Try with a sample** (`/dashboard.html?sample=1`).
2. **Paste Client Request** — Auto-detects project domain (`web`, `ecommerce`) or pick manually; built-in presets for *Hedged*, *Negated ("no login")*, *E-commerce*, and *Hinglish*.
3. **Guided Clarification Form** — Presents one question at a time covering both **Hidden scope** prompts and unanswered **Questions**, with:
   - Progress bar & priority badge (`Blocking`, `Important`, `Nice to have`, `Hidden scope`)
   - Clickable option pills + free-text input
   - **Multi-select support** on multi-value decisions (features, payments, shipping, SEO, analytics, tech stack, etc.)
   - **Conflict prevention** (exclusive options like `"Not sure yet"` / `"Nothing excluded"` / `"No preference"` clear other picks; mutually exclusive groups auto-deselect conflicting tiers)
4. **Final Review Checklist** — Cleanly grouped into **Confirmed**, **Needs confirmation / Unclear**, and **Missing** with inline **Edit** (update value & status) on every row.
5. **Finalize & Share** — **Copy for Freelancer** (structured plain text for WhatsApp/Email/Slack) or **Download Contract PDF** (zero-dependency pure-Python PDF 1.4 Statement of Work with scope tables, terms, and signature lines).

---

## Key Features

- **Zero-dependency Contract PDF Generator** — [backend/app/pdf_generator.py](backend/app/pdf_generator.py) generates real multi-page PDF 1.4 draft scope summaries with grouped scope tables, terms, and confirmation/sign-off boxes (no LaTeX or external PDF library needed).
- **Persistent Version History, Visual Diff & Share Links** — Save/load/delete PII-masked snapshots (`GET/POST/DELETE /api/versions`), compare any two versions side by side (`POST /api/diff`), and generate expiring 7-day read-only, HTML-escaped share links (`POST /api/share`, `GET /share/{share_id}`).
- **Opt-In AI Assist, Live Masked Preview & Vague-Term Resolver** — Powered by OpenAI-compatible / NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a55b`), with a zero-network masked-payload preview modal, circuit breaker, fail-open to rules-only, bounded AI follow-up questions (`0`–`6`), plain-English explanations, and inline **✨ Tailor options (AI)** in both the form and checklist.
- **4 Domain Knowledge Bases & Contradiction Detection** — Active JSON packs for **Universal**, **Web**, **E-commerce**, **Design**, and **Writing** (28 decisions, 18 hidden-scope triggers, Hinglish support) plus rule-based contradiction warnings in [backend/app/engine/contradictions.py](backend/app/engine/contradictions.py).
- **Local PII Masking** — [backend/app/privacy/masker.py](backend/app/privacy/masker.py) redacts 6+ sensitive patterns with exact post-redaction offsets.
- **In-Memory TTL Cache & Rate Limiting** — [backend/app/privacy/cache.py](backend/app/privacy/cache.py) (15-min TTL, LRU cap 200) and [backend/app/rate_limiter.py](backend/app/rate_limiter.py).
- **Accessible, Zero-Build Frontend** — Plain HTML/CSS/Vanilla ES modules with design tokens ([frontend/css/tokens.css](frontend/css/tokens.css)), keyboard navigation, and WCAG AA contrast verified by [frontend/tools/check_contrast.py](frontend/tools/check_contrast.py).

---

## Quick Start

### Prerequisites
- Python **3.11+**

### 1. Install dependencies
```bash
# With uv (recommended)
uv sync --dev

# Or with pip inside a virtual environment
pip install -e ".[dev]"
```

### 2. Configure environment (optional)
```bash
cp .env.example .env
```
No API key is required — the rules engine works completely offline.

### 3. Start the server
```bash
# Local only
venv/bin/uvicorn backend.app.main:app --reload --port 8000

# Accessible from other devices on the same Wi-Fi / LAN
venv/bin/uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

Open:
- **Landing page:** http://localhost:8000
- **Dashboard:** http://localhost:8000/dashboard.html
- **Interactive API docs:** http://localhost:8000/docs
- **Health check:** http://localhost:8000/api/health

### 4. Run tests & contrast check
```bash
venv/bin/pytest -q
venv/bin/python frontend/tools/check_contrast.py
```

---

## Optional AI Configuration (OpenAI-Compatible / NVIDIA NIM)

Add these variables to your local `.env` (never commit `.env`) and restart the server:

```env
AI_BASE_URL=https://integrate.api.nvidia.com/v1
AI_API_KEY=nvapi-YOUR_KEY_HERE
AI_MODEL=meta/llama-3.1-70b-instruct
AI_TIMEOUT_SECONDS=15
```

All outgoing AI payloads contain **only PII-masked text and structured decision metadata**, pass through the Trust Gate on return, and automatically fall back to rules-only on error or timeout.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/analyse` | Mask PII, run rules engine (and optional AI), return evidence, hidden scope, questions, and brief |
| `POST` | `/api/merge` | Merge client reply / clarification form answers into the existing analysis |
| `POST` | `/api/export` | Generate and return a draft scope summary PDF (`application/pdf`, base64-encoded) |
| `POST` | `/api/ai-preview` | Zero-network preview of the exact PII-masked payload sent to AI |
| `POST` | `/api/resolve-vague` | Resolve vague terms or tailor question options via KB / optional AI |
| `GET` / `POST` / `DELETE` | `/api/versions` | List, save, load, and delete PII-masked version snapshots |
| `POST` | `/api/diff` | Compute field-level diff between any two saved versions |
| `POST` | `/api/share` | Create an expiring 7-day read-only share link |
| `GET` | `/share/{share_id}` | Render HTML-escaped read-only brief (styled `404` when expired/missing) |

---

## Project Structure

```text
hackathon-starter/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point & static frontend mount
│   │   ├── api.py                   # /api/health, /api/analyse, /api/merge, /api/export, /api/ai-preview
│   │   ├── contracts.py             # Shared Pydantic v2 models
│   │   ├── pdf_generator.py         # Zero-dependency pure-Python PDF 1.4 contract generator
│   │   ├── rate_limiter.py          # Per-IP rate limiting
│   │   ├── ai/                      # Optional OpenAI-compatible / NVIDIA NIM client & prompts
│   │   ├── engine/                  # Network-free rules engine, extractors, trust gate, merge
│   │   ├── kb/                      # Universal, web, e-commerce & Hinglish JSON knowledge bases
│   │   └── privacy/                 # Regex PII masker & in-memory TTL cache
│   └── tests/                       # 116 pytest + Hypothesis tests (incl. AST no-network check)
├── frontend/
│   ├── index.html                   # Landing page (Get Started -> /dashboard.html)
│   ├── dashboard.html               # Guided Clarification Form & Final Review Checklist
│   ├── css/                         # Design tokens & responsive styles (WCAG AA)
│   ├── js/                          # Vanilla ES modules (main.js, merge.js, brief-actions.js, tone-selector.js)
│   ├── fixtures/ & mock/            # Sample analysis & preview payloads
│   └── tools/check_contrast.py      # Automated WCAG contrast verifier
├── fixtures/analyse_example.json    # Golden test fixture
├── docs/DEMO.md                     # Demo walkthrough script
├── PRIVACY_AUDIT.md                 # Data flow & PII masking audit
├── pyproject.toml                   # Project & pytest/ruff configuration
└── .env.example                     # Safe environment variable template
```

---

## Privacy & Security

See [PRIVACY_AUDIT.md](PRIVACY_AUDIT.md) for full details on data flows, PII masking patterns, cache TTL/LRU limits, and no-logging guarantees. `.env`, `venv/`, `.venv/`, and cache directories are excluded via [.gitignore](.gitignore).

---

## Team

**Srijita, Anjali, Aniket, Aveek, Arkajit, Tapabrata**
