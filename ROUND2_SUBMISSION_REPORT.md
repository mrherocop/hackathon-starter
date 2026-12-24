# BriefReady — Round 2 Submission Report (The Build)

**Team:** Cyber Squad — National Institute of Technology Durgapur
**Live Demo (HTTPS):** https://briefready.chameleon-likert.ts.net/
**Dashboard:** https://briefready.chameleon-likert.ts.net/dashboard.html
**API Docs (Swagger):** https://briefready.chameleon-likert.ts.net/docs
**Health Check:** https://briefready.chameleon-likert.ts.net/api/health
**Repository:** https://github.com/mrherocop/hackathon-starter
**Latest Verified Commit:** `9756e0f` (`main`)

---

## 1. Executive Summary

Freelancers and small teams routinely receive ambiguous, one-line project requests such as _"Build a modern website quickly."_ General-purpose AI tools often fill in the gaps with plausible assumptions presented as facts. **BriefReady** does the opposite: it masks personal information first, runs a deterministic, network-free rules engine behind a **Trust Gate**, separates **Confirmed**, **Unclear**, **Missing**, and **Needs confirmation** facts with exact quoted text spans, walks the user through unanswered questions and implied scope **one question at a time**, lets them edit the final checklist, and exports either a **copyable freelancer brief** or a **draft Project Brief & Scope Summary PDF**.

---

## 2. Implemented Features

### Core Intake & Analysis Engine

- **Single-paste request analysis (`POST /api/analyse`)** — Accepts raw client messages (up to 5,000 characters) and auto-detects project domain (`web`, `ecommerce`) or accepts a manual domain selection.
- **Built-in sample presets** — One-click presets for _Hedged_, _Negated ("no login")_, _E-commerce_, and _Hinglish_, plus `?sample=1` auto-load from the landing page.
- **Local PII Masking before processing** — Redacts emails, Indian/international phone numbers, UPI IDs, URLs, `@handles`, and long numeric IDs in memory before analysis. Offsets refer strictly to `masked_text`.
- **Structured `EvidenceItem` extraction** — Every decision returns `{decision_id, exact_text_span, extracted_value, negation_status, modality, verification_status, confidence, source, timestamp, previous_values, note}`.
- **Typed extractors** — Extracts durations/dates, page/screen counts, budget amounts (full comma-formatted or plain numbers, e.g., `$2000`, `₹50,000`), payment gateways, and shipping carriers.
- **Same-sentence vague/hedge & modality checks** — Flags vague/hedge terms (English & Romanized Hinglish such as `"modern"`, `"quickly"`, `"maybe"`, `"around"`, `"shayad"`, `"jaldi"`) and caps affected decisions at **Unclear**, without bleeding across sentence boundaries.
- **Negation detection** — Scans up to `span.end` within the same sentence so statements like `"No login needed."` are marked `negation_status: true` and are never promoted to **Confirmed**.
- **Deterministic Trust Gate** — Verifies every candidate span verbatim against `masked_text` (`masked_text[start:end] == text`) and enforces modality/negation/vague-term caps before anything reaches the UI.
- **Hidden-scope detection (`Needs confirmation`)** — Surfaces implied work (e.g., payments, shipping, SEO, analytics, responsive design) strictly as confirmation questions, never as client-requested requirements.
- **Ranked client questions** — Prioritizes unanswered items as `Blocking`, `Important`, or `Nice to have` (capped at `MAX_QUESTIONS = 7` per pass for concise client communication).

### Guided User Experience & Final Export

- **Landing Page (`/`) → Dashboard (`/dashboard.html`)** — Dedicated landing page explaining capabilities and privacy posture with **Get Started →** and **Try with a sample**.
- **Guided Clarification Form (one question at a time)** — Walks through all **Hidden scope** prompts and unanswered **Questions** with a progress bar, priority/scope badge, clickable quick-option pills, free-text input, **Previous**, **Skip**, **Next →**, and **Review Checklist ✓**.
- **Multi-select with conflict prevention** — Multi-value decisions (`web.features`, `payments`, `shipping`, `core.definition_of_done`, `core.scope_boundary`, `web.design_style`, `web.responsive`, `web.seo`, `web.analytics`, `web.tech_stack`) support toggling multiple pills at once. Exclusive options (`"Not sure yet"`, `"Not defined yet"`, `"Nothing excluded"`, `"No preference"`, `"Not needed"`, `"None needed"`) automatically clear other selections, and mutually exclusive tiers (e.g., `web.responsive`, `web.seo`) auto-deselect conflicting choices.
- **Editable Final Review Checklist** — Groups items into **Confirmed**, **Needs confirmation / Unclear**, and **Missing** with summary count pills. Each row displays the **exact quoted phrase**, **modality**, **negation tag**, **source provenance**, and **vague/note explanation**, plus an inline **Edit** button (value + status dropdown).
- **Copy for Freelancer** — One-click structured plain-text summary ready to paste into WhatsApp, Email, or Slack.
- **Zero-dependency Draft Scope Summary PDF (`POST /api/export`)** — Generates a real multi-page PDF 1.4 **Project Brief & Scope Summary** (draft disclaimer, grouped scope tables, confirmed checklist, scope boundaries, and confirmation/sign-off boxes) in pure Python with no external PDF library or LaTeX required.
- **Client Reply Merge API (`POST /api/merge`)** — Merges free-text answers into the existing analysis while preserving hedges and provenance.
- **Optional Fail-Open AI Layer (`backend/app/ai/`)** — OpenAI-compatible / NVIDIA NIM client with strict timeouts, JSON parsing, Trust Gate re-verification, and a circuit breaker that opens after 3 failures and falls back cleanly to rules-only.
- **Browser Persistence & Privacy** — Analysis state persists locally in browser `IndexedDB`; **Clear my data** wipes local state. Raw request text is never written to server disk or logs.
- **Accessibility & Responsive Design** — Light earth-tone design tokens (`frontend/css/tokens.css`), `textContent`-only rendering in the guided form/checklist, keyboard focus outlines (`:focus-visible`), `40px` minimum tap targets, uniform card widths, mobile (360–480px) polish, and 29/29 passing WCAG AA contrast checks (`frontend/tools/check_contrast.py`).

### Documentation & Quality Evidence Added in Round 2

- **`docs/QA_REPORT.md`** — 10-prompt QA and evaluation report (including Hinglish, vague/hedged, and negated cases).
- **`docs/ACCESSIBILITY.md`** — WCAG contrast audit (29/29 PASS) and HTML/CSS accessibility review of `index.html` and `dashboard.html`.
- **`PRIVACY_AUDIT.md`** — Updated data-flow audit covering current API routes, redaction placeholders, session-isolated caching, and fail-open AI circuit breaker.
- **`CONTRIBUTION.md`** — Team role allocation and Round 2 contribution record for all 6 members.
- **`docs/DEMO.md`** & **`README.md`** — Updated Round 2 demo script, architecture diagram, and live HTTPS demo link.

---

## 3. Technology Stack & Implementation Details

### Architecture Overview

```text
Browser (index.html / dashboard.html + ES Modules + IndexedDB)
        │
        ▼ HTTPS (Tailscale Funnel → Nginx reverse proxy on :20847)
FastAPI Application Server (uvicorn --workers 1 on 127.0.0.1:8000)
        ├── Rate Limiter (per-IP, 30 req / 60s)
        ├── PII Masker (regex-based, post-redaction offsets)
        ├── In-Memory TTL Cache (15 min, LRU max 200, session-isolated key)
        ├── Pure Python Engine (ZERO network imports — AST-enforced)
        │     ├── Domain scorer & KB loader (20 decisions, 14 hidden triggers, 25 vague terms)
        │     ├── Typed extractors (duration, count, budget, payment, shipping)
        │     ├── Negation & modality analyzer (sentence-clamped)
        │     ├── Silence detector & Trust Gate (verbatim span verification)
        │     ├── Hidden-scope detector & ranked question builder (MAX_QUESTIONS=7)
        │     └── Reply merge engine (provenance & hedge preservation)
        ├── Zero-Dependency PDF 1.4 Generator (backend/app/pdf_generator.py)
        └── Optional AI Provider (OpenAI-compatible / NVIDIA NIM + circuit breaker)
```

### Stack Breakdown

| Layer               | Technology                                                   | Notes                                                                                                                             |
| ------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **Backend API**     | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `python-dotenv` | Stateless REST API; serves static frontend files directly from `frontend/`                                                        |
| **Core Engine**     | Pure Python (standard library + `regex`)                     | Zero HTTP/network imports — enforced by `backend/tests/test_ast_no_network.py`                                                    |
| **Knowledge Base**  | Git-versioned JSON (`backend/app/kb/`)                       | Universal: 7 decisions / 6 hidden; Web: 9 decisions / 4 hidden; E-commerce: 4 decisions / 4 hidden; Vague/hedge terms: 25 entries |
| **Privacy & Cache** | Custom regex masker + in-memory `RLock` TTL/LRU cache        | Cache key: `{session_id}:{sha256(masked_text)[:32]}:{ai_flag}`                                                                    |
| **PDF Export**      | Custom pure-Python PDF 1.4 writer                            | Standard Type1 fonts (`Helvetica`), automatic word-wrapping & page breaks, zero native dependencies                               |
| **Optional AI**     | `httpx` async client (OpenAI-compatible / NVIDIA NIM)        | Configured via `.env` (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_SECONDS`); off by default                             |
| **Frontend**        | Plain HTML5, CSS3, Vanilla JS (ES modules)                   | Zero bundler / build step; browser `IndexedDB` persistence                                                                        |
| **Testing & QA**    | `pytest`, `pytest-asyncio`, `Hypothesis`, `ruff`             | **116 passing tests, 0 failures, 0 warnings** (`~5s`)                                                                             |
| **Deployment**      | Ubuntu VPS (systemd + Nginx) + Tailscale Funnel              | Public HTTPS at `https://briefready.chameleon-likert.ts.net/` with no port number and no visitor login required                   |

### API Endpoints

| Method | Endpoint          | Purpose                                                                                           |
| ------ | ----------------- | ------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/health`     | Service health check (`{"status": "ok", "service": "briefready"}`)                                |
| `POST` | `/api/analyse`    | Mask PII, run rules engine (and optional AI), return evidence, hidden scope, questions, and brief |
| `POST` | `/api/merge`      | Merge clarification form answers or client reply into existing analysis                           |
| `POST` | `/api/export`     | Return base64-encoded real PDF 1.4 draft scope summary (`application/pdf`)                        |
| `POST` | `/api/ai-preview` | Preview masked payload that would be sent to an external AI provider                              |

---

## 4. What Changed From Our Original Round 1 Proposal — and Why

| Round 1 Plan                                                                                                               | Round 2 Build Change                                                                                                          | Why We Changed It                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Single-page app with 4 tabs** (`Points`, `Needs confirmation`, `Questions`, `Brief`) + always-visible `Client reply` box | Replaced with **Landing Page (`/`) → Guided Clarification Form (1 question at a time) → Editable Final Review Checklist**     | User/demo testing showed tabs + a duplicate `Client reply` box overwhelmed first-time users. Walking through one question at a time (with multi-select conflict checks) is faster and clearer while keeping exact-span quotes visible on the checklist.                              |
| **Markdown / plain-text export only**                                                                                      | Added **zero-dependency pure-Python PDF 1.4 export** (with scope tables and sign-off lines) alongside **Copy for Freelancer** | Judges and freelancers expect a clean, shareable document they can send right away. Writing a pure-Python PDF generator avoided heavy native dependencies (WeasyPrint/LaTeX) on a 1 GB RAM VPS.                                                                                      |
| **Header AI toggle & preview modal**                                                                                       | Hid the AI toggle on `dashboard.html` and kept rules-only as the default path (with `/api/ai-preview` retained on backend)    | Keeps the UI clean and unambiguous for users who don't configure an API key, while guaranteeing zero accidental outbound calls.                                                                                                                                                      |
| **PaaS deployment / standard port 80 HTTPS**                                                                               | Hosted on **AIC Cloud NAT VPS** with **systemd + Nginx + Tailscale Funnel** (userspace networking)                            | AIC Cloud reserves external port `80` and runs without `/dev/net/tun`. Tailscale Funnel in userspace networking provided a free, permanent, browser-trusted HTTPS URL (`https://briefready.chameleon-likert.ts.net/`) with no port number and no Tailscale account needed by judges. |
| **Expanded domain packs (`design`, `writing`) & contradiction detector**                                                   | Focused Round 2 strictly on **Universal + Web + E-commerce** and core engine correctness                                      | Followed our Round 1 cut order to ship a rock-solid, tested core pipeline first (fixing budget truncation, sentence-boundary clamping, and negation detection) before expanding domains.                                                                                             |
| **Session-level version history & diff UI**                                                                                | Kept out of `main` for Round 2 (browser `IndexedDB` persistence active instead)                                               | Prioritized stability and zero-warning test health on `main` for the Round 2 build window; scheduled full version history/diff for Round 3.                                                                                                                                          |

---

## 5. What Does Not Work Yet (Known Limitations)

1. **Live external AI (NVIDIA NIM) not active on the public demo UI** — The AI provider (`backend/app/ai/provider.py`) and `/api/ai-preview` endpoint are implemented, **but** the public VPS runs in rules-only mode by default (no live `AI_API_KEY` exposed to the UI toggle yet).
2. **In-UI Version History, Diff & Share Links** — Server-side version saving, side-by-side diffing, and shareable `/share/{id}` links are not merged onto `main` yet; users currently persist only the latest analysis in browser `IndexedDB`.
3. **No cross-device accounts or collaboration** — By design (zero login / zero server persistence), briefs stay in the browser where they were created.
4. **Language & script coverage** — Supports English and common Romanized Hinglish terms (`25` entries in `vague_terms.json`). Devanagari and Bengali scripts are not yet supported.
5. **No Design / Writing domain packs or contradiction detector** — Only Universal, Web, and E-commerce packs are active; conflicting requirements like `"one-page site"` vs. `"50-product store"` are not automatically flagged yet.
6. **Legacy/unused files still in the repo** — `backend/app/engine/_dev_kb.py`, `backend/app/engine/stub.py`, `backend/tests/loader_test.py`, `get-pip.py`, and older unreferenced KB JSONs remain in the repository and can be pruned during Round 3 cleanup.
7. **Formal held-out precision audit pending** — We have a 10-prompt QA report (`docs/QA_REPORT.md`), but the full two-reviewer independent precision audit targeting `≥95%` Confirmed-item precision is planned for Round 3.
8. **Some legacy `innerHTML` calls remain in hidden UI helpers** — The new Guided Clarification Form and Final Review Checklist use `textContent` exclusively, but legacy rendering paths inside `frontend/js/main.js` should be audited/converted in Round 3.

---

## 6. Three Major Improvements for Round 3 — and What Each Changes for the User

### Improvement 1: **Transparent Opt-In AI Enhancement + Live Payload Preview & Vague-Term Resolver**

- **What we will build:** Re-enable a clean, optional **AI assist** flow backed by a verified **NVIDIA NIM** endpoint (with explicit masked-payload preview modal before the first call, strict Trust Gate re-verification, and instant fail-open to rules-only) plus AI-assisted plain-language rewording for ambiguous terms (e.g., suggesting concrete options for _"modern"_, _"fast"_, or _"scalable"_).
- **What it changes for the user:** Instead of only seeing static rule prompts, freelancers get sharper, context-aware follow-up questions tailored to unusual requests — **without** risking private contact details leaking or AI silently inventing requirements as Confirmed.

### Improvement 2: **Persistent Version History, Visual Diff & Read-Only Client Share Links**

- **What we will build:** Restore and harden version snapshots (`POST/GET/DELETE /api/versions`), a side-by-side **Diff View** comparing any two versions (added, removed, changed fields & statuses), and expiring read-only **Share Links** (`/share/{id}`) with full HTML escaping so clients can review the brief directly in a browser.
- **What it changes for the user:** Freelancers and clients get a **clear audit trail** from first message to final sign-off — they can see exactly what changed after each reply, roll back mistakes, and send one clean link instead of passing multiple files back and forth.

### Improvement 3: **Expanded Domain Packs (Design & Writing), Contradiction Detection & Two-Reviewer Precision Audit**

- **What we will build:** Add `design` and `writing` JSON domain packs, expand the Hinglish lexicon, implement rule-based **contradiction detection** (e.g., _"single landing page"_ paired with _"multi-vendor marketplace"_), and run the **Round 3 frozen held-out precision audit** (two independent non-engine reviewers checking Confirmed items against a `≥95%` target) plus full `textContent`-only cleanup across `main.js`.
- **What it changes for the user:** BriefReady becomes useful for **designers and writers** (not just web/e-commerce devs), catches impossible/conflicting scope promises **before** a quote is sent, and gives users measured evidence of how reliably **Confirmed** items match what the client actually said.

---

## 7. Team Contributions (Team Cyber Squad — NIT Durgapur)

| #   | Member               | Role                                       | Core Area                                                                                                                    |
| --- | -------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Srijita Pal**      | QA and Evaluation Lead                     | 10-prompt QA & evaluation report (`docs/QA_REPORT.md`), edge-case & Hinglish validation                                      |
| 2   | **Anjali Das**       | Documentation, Accessibility & Demo Lead   | WCAG contrast audit (`docs/ACCESSIBILITY.md` — 29/29 PASS), docs & demo walkthrough                                          |
| 3   | **Aniket Pal**       | Team Lead / Frontend Developer             | Landing page, dashboard, Guided Clarification Form, Final Review Checklist, mobile (360–480px) polish                        |
| 4   | **Aveek Mukherjee**  | Backend Developer + Features Testing       | FastAPI server, PII masker, session-isolated cache, rate limiter, AI circuit breaker, `PRIVACY_AUDIT.md`, VPS deployment     |
| 5   | **Arkajit Kundu**    | Backend Developer + Features Testing       | Pure Python engine, typed extractors, sentence-clamped negation/modality, Trust Gate, reply merge, pytest & Hypothesis tests |
| 6   | **Tapabrata Barick** | AI Feature Implementation + Knowledge Base | AI prompts/JSON parser, partitioned KB JSON packs (core, web, e-commerce, vague terms, Hinglish, hidden scope)               |

---

## 8. Libraries, APIs & Disclosure Summary

- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `python-dotenv`, `regex`, `httpx` (AI provider layer only).
- **Frontend:** Vanilla HTML5, CSS3, ES Modules (zero bundler, zero external CDN dependencies).
- **PDF Generation:** Custom pure-Python PDF 1.4 writer (`backend/app/pdf_generator.py`).
- **Testing & QA:** `pytest`, `pytest-asyncio`, `Hypothesis`, `ruff`, custom AST no-network test, WCAG contrast checker.
- **Hosting:** Ubuntu VPS (systemd + Nginx) exposed via Tailscale Funnel over HTTPS.
- **AI Assistance Disclosure:** Significant AI coding/documentation assistance is disclosed in `docs/AI_USAGE.md` per event submission integrity rules.
