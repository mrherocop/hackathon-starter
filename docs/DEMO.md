# BriefReady — Round 2 Demo Guide

## Quick Start

```bash
# Start server (local only)
venv/bin/uvicorn backend.app.main:app --reload --port 8000

# Or accessible on the same Wi-Fi / LAN
venv/bin/uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

Open **http://localhost:8000** (or `http://<YOUR_LAN_IP>:8000`).

---

## Live Demo Flow (~3 minutes)

### 1. Landing Page → Dashboard (20s)
- Open `http://localhost:8000`
- Highlight the privacy-first, offline-by-default promise and core principles.
- Click **Get Started →** (or **Try with a sample** to auto-load a request).

### 2. Core Analysis & PII Masking (40s)
- Paste:
  `Build a modern website quickly. Budget around $2000. No login needed. Email me at client@example.com or 9876543210.`
- Click **Analyse request**.
- Point out:
  - Email and phone are masked as `[EMAIL_1]` / `[PHONE_1]` in the **Masked request** panel.
  - Budget extracts cleanly as `2000` (not truncated) and stays **Unclear** due to `"around"`.
  - `"modern"` and `"quickly"` are flagged **Unclear** (same-sentence proximity check).
  - `"No login needed"` is flagged as negated (never promoted to **Confirmed**).

### 3. Guided Clarification Form (50s)
- Walk through one question at a time:
  - Hidden-scope prompt (**Needs confirmation**) first — never assumed as fact.
  - Single-choice questions (e.g., deadline, budget, revision limit).
  - Multi-select questions (e.g., features, SEO, responsive breakpoints) — demonstrate how exclusive options like `"Not sure yet"` or conflicting tiers automatically deselect incompatible picks.
- Click **Review Checklist ✓** on the last step.

### 4. Final Review Checklist & Exact-Span Evidence (40s)
- Show items grouped into **Confirmed**, **Needs confirmation / Unclear**, and **Missing**.
- Highlight the subtle metadata line under each row showing the **exact quoted phrase**, **modality**, **negation status**, and **source provenance**.
- Click **Edit** on a Missing/Unclear item, enter a concrete value, set status to **Confirmed**, and click **Save**.

### 5. Export Brief (30s)
- Click **Copy for Freelancer** and paste into a text editor to show the clean summary ready for WhatsApp/Email.
- Click **Download Contract PDF** to download a real, zero-dependency PDF 1.4 **Project Brief & Scope Summary** (draft scope tables + checklist + scope boundaries + sign-off section).

### 6. Automated Verification (20s)
```bash
venv/bin/pytest -q
venv/bin/python frontend/tools/check_contrast.py
```

---

## Round 2 Judging Talking Points

| Criterion (Points) | What to Emphasize |
| --- | --- |
| Core workflow end-to-end (30) | Landing → Paste → PII Mask → Guided Form → Editable Checklist → Copy / PDF |
| Technical depth & reliability (25) | Pure network-free engine (AST tested), Trust Gate, Pydantic v2, 116 passing tests (0 warnings), zero-dependency PDF 1.4 generator |
| Progress against plan (20) | Universal + Web + E-commerce KB packs, Hinglish terms, Hidden Scope, `/api/merge`, `/api/ai-preview`, `PRIVACY_AUDIT.md`, `AI_USAGE.md` |
| Three named improvements (15) | (1) Structured Evidence & Trust Gate, (2) Vague-Term Resolver, (3) Provenance Reply Merge |
| Usability so far (10) | Single-question form, multi-select conflict checks, WCAG AA contrast, zero-build frontend |
