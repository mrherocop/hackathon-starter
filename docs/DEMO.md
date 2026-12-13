# BriefReady Demo Guide

## Quick Start

```bash
# Terminal 1: Backend
cd backend && uvicorn app.main:app --reload --app-dir backend

# Terminal 2: Frontend
cd frontend && python -m http.server 3000

# Terminal 3: Run demo script
./scripts/demo.sh
```

## Demo Flow (3 minutes)

### 1. Web Project (30s)

- Open http://localhost:3000
- Paste: "Build a modern SaaS dashboard with user auth, subscription billing, and admin panel. Need it in 3 months, budget around $25k."
- Click Analyse
- Show: Confirmed/Unclear/Missing badges, questions, brief

### 2. Client Reply Merge (30s)

- Click Client Reply section
- Paste: "Actually timeline is 4 months, budget is $30k fixed. We need Stripe for payments and want React + Node.js stack."
- Click Merge Reply
- Show: Brief updates, answered count, "user edit" badge

### 3. Ecommerce Domain (30s)

- New analysis
- Paste: "Build an online fashion store with product variants, size charts, wishlist, and COD payment. 2 months, ~$15k."
- Select ecommerce domain
- Show: Domain-specific decisions (product_catalog, shipping, etc.)

### 4. Hinglish Support (30s)

- New analysis
- Paste: "Mujhe ek website chahiye jisme payment gateway ho, thoda budget kam rakhna hai, jaldi deliver karo"
- Show: Vague term warnings, hidden triggers fire

### 5. AI Enhancement (30s)

- Enable AI Preview toggle
- Paste: "Need a marketplace app with chat, reviews, and escrow payments. 6 months."
- Click Analyse with AI
- Show: engine: "rules+ai", latency, additional insights

### 6. Brief Actions (30s)

- Toggle Tone: Professional → Friendly → Direct
- Click Copy → paste in notepad
- Click Download → get .md file
- Click edit icon on brief field → type → see ✏️ badge

## Key Talking Points

| Feature | What to Highlight |
|---------|-------------------|
| Rules-first | Works offline, no API key needed |
| No hallucination | Every claim has exact span from text |
| Assumptions ≠ Facts | Vague terms → "Unclear", not "Confirmed" |
| Hidden scope | "Needs confirmation" - never auto-added |
| Client merge | Free-text reply → structured update |
| Privacy | PII masked before any processing |
| Hinglish | Hindi-English mixed input supported |
| Domains | Web + Ecommerce decision packs |

## Hackathon Judging Criteria Mapping

| Criterion | BriefReady |
|-----------|------------|
| Technical Complexity | Pure Python engine, trust gate, span verification, multi-domain KB, AI with circuit breaker |
| Innovation | "Assumptions never presented as facts" - novel approach to LLM reliability |
| Usability | Vanilla JS, no build step, offline-first, copy/download/edit brief |
| Completeness | Full flow: analyse → preview → merge → final brief |
| Presentation | Clean UI, tone selector, status badges, real-time feedback |