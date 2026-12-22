# Team Contributions — BriefReady (Team Cyber Squad, NIT Durgapur)

> **Note:** Role responsibilities below are aligned with our **Round 1 Submission (The Plan)**. Each team member should review and add links to their specific commits, pull requests, and testing notes before final submission.

---

| # | Name | Role | Area / Planned Responsibilities | Round 2 Notes (fill in exact PRs / evidence) |
| --- | --- | --- | --- | --- |
| 1 | **Srijita Pal** | QA and Evaluation Lead | Held-out evaluation set curation & annotation; Confirmed-item precision audit; test-case design, regression QA & edge-case validation (incl. Hinglish). | *Add specific test cases, dev/held-out prompts, and QA findings.* |
| 2 | **Anjali Das** | Documentation, Accessibility & Demo Lead | Project documentation (`README.md`, user guide); accessibility audit (keyboard nav, contrast, ARIA labels); demo script (`docs/DEMO.md`), walkthrough & backup recording. | Completed WCAG contrast check (`frontend/tools/check_contrast.py` — 29/29 PASS) & HTML/CSS a11y audit of `index.html` and `dashboard.html`; see [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md). |
| 3 | **Aniket Pal** | Team Lead / Frontend Developer | HTML/CSS/JS UI (`frontend/`); landing page & dashboard workflow; side-by-side span highlighting & checklist UI; guided clarification form; responsive QA & demo. | Round 2 frontend: Landing (`/`) → Dashboard (`/dashboard.html`) flow, single-question Guided Clarification Form (multi-select + conflict prevention), Final Review Checklist with exact-span metadata & inline edit, uniform card widths, mobile (360–480px) tap-target & action-bar polish (`styles.css?v=12`). |
| 4 | **Aveek Mukherjee** | Backend Developer + Features Testing | FastAPI server (`backend/app/main.py`, `api.py`), PII masker, session-isolated cache, rate limiting, AI provider chain & circuit breaker, `PRIVACY_AUDIT.md`, deployment & CI. | *Add specific backend/privacy/CI commits and deployment link.* |
| 5 | **Arkajit Kundu** | Backend Developer + Features Testing | Pure Python engine (`backend/app/engine/`): `EvidenceItem` models, typed extractors, modality/negation parser, scoped silence engine, Trust Gate, brief builder, reply merge, pytest & Hypothesis tests. | *Add specific engine commits/PRs and test benchmarks.* |
| 6 | **Tapabrata Barick** | AI Feature Implementation + Knowledge Base | AI prompts & JSON schema (`backend/app/ai/`); partitioned knowledge base (`backend/app/kb/`: core, web, e-commerce, vague/hedge terms, Hinglish, hidden-scope triggers); Vague-Term Resolver & debugging. | *Add specific KB/AI commits and prompt evaluation notes.* |

---

## Libraries, APIs, Models & External Services

- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, `python-dotenv`, `httpx` (used only in optional AI provider layer, never in `backend/app/engine/`).
- **Frontend:** Plain HTML5, CSS3 (design tokens, WCAG AA contrast), Vanilla JS (ES modules, zero bundler).
- **PDF Generation:** Custom zero-dependency pure-Python PDF 1.4 generator (`backend/app/pdf_generator.py`).
- **Testing & Quality:** `pytest`, `pytest-asyncio`, `Hypothesis`, `ruff`, custom AST no-network test (`backend/tests/test_ast_no_network.py`), WCAG contrast checker (`frontend/tools/check_contrast.py`).
- **Optional External AI:** OpenAI-compatible endpoint (e.g., NVIDIA NIM) — **off by default**; rules-only mode requires zero API keys or network calls.
- **Knowledge Base / Data:** Team-authored, git-versioned JSON packs under `backend/app/kb/` and synthetic test fixtures under `fixtures/`. No third-party user datasets.
