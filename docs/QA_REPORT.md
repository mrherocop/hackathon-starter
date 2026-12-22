# BriefReady — Evaluation & QA Report

**Date:** 2026-12-22  
**Branch / Commit baseline:** `main` (pulled latest prior to testing)  
**Endpoint tested:** `POST /api/analyse` (`ai_opt_in: false`, `domain: null` auto-detect) via FastAPI `TestClient`, cross-checked against `backend.app.engine.analyse.analyse_full`  
**Automated test suite:** `116 passed in 4.78s` (`pytest -q`, 0 failures)

> **Scope note:** No application code was modified. All outputs below were captured verbatim from the local rules engine (`engine: "rules"`).

---

## 1. Executive Summary

Across **10 realistic freelance client prompts** (3 Hinglish, 2 vague/hedged, 2 negated, and 3 concrete/mixed/edge-case prompts):

- **All 10 requests returned `HTTP 200 OK`** in `2–9 ms` per request.
- **Span integrity: 0 errors** — every non-missing `exact_text_span` and every PII `redaction` offset returned by `/api/analyse` matched `masked_text[start:end]` exactly.
- **Strengths verified:**
  - `backend.app.privacy.mask` accurately redacted UPI IDs, emails, Indian/international phone numbers, URLs, and 12-digit order IDs on `/api/analyse`.
  - English hedges (`maybe`, `might`, `could`, `perhaps`, `would be nice`, `around`) and select Hinglish hedges (`shayad`, `chahiye`, `thoda`, `kam`) reliably capped nearby claims at `Unclear`.
  - English negation (`no login`, `no payment`) set `negation_status: true` and prevented promotion to `Confirmed`.
- **Key gaps & bugs uncovered (detailed in Section 4):**
  1. **Critical — Masker divergence / offset corruption in `analyse_full()`** (`engine/analyse.py:mask_text` vs `privacy/masker.py:mask`) on P2, P8, and P10.
  2. **High — Hinglish negation (`nahi chahiye`, `bhi nahi`) is not detected** (P3).
  3. **High — Negated features still trigger `Hidden Scope` (`Needs confirmation`) and domain bleed** (P3, P6, P7).
  4. **High — `"store"` keyword shadows actual `returns`, `product_count`, `payments`, and `shipping` evidence** in e-commerce prompts (P2, P8).
  5. **High — False-positive `Confirmed` checklist items from generic keywords** (`"Delivery"`, `"Create"`, `"without"`, `"Exclude"`, `"only"`), while `"no revisions"` (plural) is missed (P2, P6, P7, P10).
  6. **Medium — Runtime `_dev_kb.py` drifts from `backend/app/kb/*.json`** (duplicate `"maybe"` warning; missing `"jaldi"`, `"urgent"`, `"simple"`, `"clean"`, `"reasonable"`, `"affordable"`, `"roughly"`).
  7. **Medium — Single-span truncation, `"about"` false-positive vague hit, and domain auto-detection bleed** (P1, P3, P4, P6, P8, P9, P10).
  8. **Low — Domain-tier extractor matches stay `Unclear` with `modality: "none"`** (P8), and `URL_PATTERN` swallows a trailing sentence period (P8).

---

## 2. Test Suite Overview

| ID | Category | Detected Domains | Redactions (`/api/analyse`) | Confirmed | Unclear | Missing | Hidden Scope | Questions |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| **P1** | Hinglish + Vague/Hedged | `web` | 0 | 0 | 4 | 7 | 2 | 7 |
| **P2** | Hinglish + E-commerce + PII | `ecommerce`, `web` | 2 (`UPI`, `PHONE`) | 2 | 5 | 8 | 1 | 5 |
| **P3** | Hinglish + Negated | `ecommerce`, `web` | 0 | 2 | 5 | 8 | 2 | 5 |
| **P4** | Vague/Hedged (Web) | `web` | 0 | 1 | 5 | 5 | 3 | 6 |
| **P5** | Vague/Hedged (Platform) | `web` | 0 | 0 | 4 | 7 | 1 | 7 |
| **P6** | Negated (Web exclusions) | `ecommerce`, `web` | 0 | 5 | 3 | 7 | 4 | 2 |
| **P7** | Negated (Compound exclusions) | `web` | 0 | 5 | 2 | 4 | 4 | 2 |
| **P8** | Concrete (E-commerce + PII) | `ecommerce`, `web` | 2 (`EMAIL`, `URL`) | 4 | 6 | 5 | 0 | 3 |
| **P9** | Mixed (Multi-sentence + Modality) | `ecommerce`, `web` | 0 | 6 | 1 | 8 | 2 | 3 |
| **P10** | Edge Case (API + PII + Negation) | `web` | 2 (`PHONE`, `NUMBER`) | 5 | 1 | 5 | 0 | 2 |

> Note: `points` never contain status `"Needs confirmation"`; that status is used exclusively on `hidden_scope` entries.

---

## 3. Prompt-by-Prompt Observed Outputs

### P1 — Hinglish + Vague/Hedged
- **Prompt:** `Mujhe ek simple aur modern website chahiye jaldi. Shayad blog aur contact form bhi ho. Budget thoda kam hai, around Rs 25,000.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["web"]`
- **Confirmed (0):** *(none)*
- **Unclear (4):**
  - `core.deliverable`: `"website"` (`span: "website"` `[27:34]`, `modality: ambiguous`, note: `'chahiye' (hedge)`)
  - `core.budget`: `"25,000"` (`span: "Rs 25,000"` `[116:125]`, `modality: ambiguous`, note: `'around' (vague), 'thoda' (vague), 'kam' (vague)`)
  - `web.features`: `"blog"` (`span: "blog"` `[57:61]`, `modality: ambiguous`, note: `'shayad' (hedge)`)
  - `web.design_style`: `"simple"` (`span: "simple"` `[9:15]`, `modality: ambiguous`, note: `'modern' (vague), 'chahiye' (hedge)`)
- **Missing (7):** `core.deadline`, `core.content_owner`, `core.revisions`, `core.definition_of_done`, `core.scope_boundary`, `web.page_count`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 2):**
  - `"website"` `[27:34]` → Responsive design, Cross-browser testing, Basic SEO setup, Analytics setup
  - `"blog"` `[57:61]` → CMS/Editor, Categories/Tags, SEO fields, RSS feed, Comments, Author profiles
- **Observations:** Good capping on all 4 detected items, leaving `checklist: []`. However, `"jaldi"` is completely missed (`core.deadline` is `Missing`), `"simple"` isn't in `_dev_kb.py`'s `VAGUE_TERMS`, and `"contact form"` is dropped because only the leftmost `web.features` span (`"blog"`) is kept.

---

### P2 — Hinglish + E-commerce + PII
- **Prompt:** `Online store banana hai kapdo ke liye, lagbhag 50 products honge. Payment Razorpay ya PhonePe se chahiye, UPI ID clientname@okaxis aur phone 9876543210. Delivery BlueDart se aur return policy 14 din ki.`
- **Masked text:** `Online store banana hai kapdo ke liye, lagbhag 50 products honge. Payment Razorpay ya PhonePe se chahiye, UPI ID [UPI_1] aur phone [PHONE_1]. Delivery BlueDart se aur return policy 14 din ki.`
- **Redactions:** `upi` → `[UPI_1]` `[113:120]`, `phone` → `[PHONE_1]` `[131:140]`
- **Detected domains:** `["ecommerce", "web"]`
- **Confirmed (2):**
  - `core.deliverable`: `"store"` (`[7:12]`, `modality: required`)
  - `core.deadline`: `"Delivery"` (`[142:150]`, `modality: required`) — **false positive**
- **Unclear (5):**
  - `payments`: `"store"` (`[7:12]`, `modality: none`) — shadowed `"Razorpay"` / `"PhonePe"`
  - `shipping`: `"store"` (`[7:12]`, `modality: none`) — shadowed `"BlueDart"`
  - `returns`: `"store"` (`[7:12]`, `modality: none`) — shadowed `"return policy 14 din ki"`
  - `product_count`: `"store"` (`[7:12]`, `modality: none`) — shadowed `"50 products"`
  - `web.features`: `"Payment"` (`[66:73]`, `modality: ambiguous`, note: `'chahiye' (hedge)`)
- **Missing (8):** `core.budget`, `core.content_owner`, `core.revisions`, `core.definition_of_done`, `core.scope_boundary`, `web.page_count`, `web.design_style`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 1):**
  - `"Payment"` `[66:73]` → Payment gateway integration, PCI compliance, Refund handling, Invoice generation, Webhooks
- **Observations:** `/api/analyse` masked both UPI and phone cleanly (unlike `analyse_full()` — see Bug #1). However, `"Delivery BlueDart se"` falsely produced **`Deadline: Delivery`** in the Confirmed checklist, `"store"` shadowed all four e-commerce values, and `"lagbhag"` (Hindi for "approximately") is not recognized.

---

### P3 — Hinglish + Negated
- **Prompt:** `Ek 5 pages ki landing page site banani hai, login nahi chahiye aur payment bhi nahi. Delivery in 2 weeks urgent hai, content hum provide karenge.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["ecommerce", "web"]`
- **Confirmed (2):**
  - `core.deadline`: `"2 weeks"` (`span: "in 2 weeks"` `[94:104]`, `modality: required`)
  - `core.content_owner`: `"content"` (`[117:124]`, `modality: required`)
- **Unclear (5):**
  - `core.deliverable`: `"landing page"` (`[14:26]`, `modality: ambiguous`, note: `'chahiye' (hedge)`)
  - `payments`: `"payment"` (`[67:74]`, `negation_status: false`, `modality: ambiguous`, note: `'chahiye' (hedge)`)
  - `shipping`: `"Delivery"` (`[85:93]`, `modality: none`)
  - `web.page_count`: `"5"` (`span: "5 pages"` `[3:10]`, `modality: none`)
  - `web.features`: `"login"` (`[44:49]`, `negation_status: false`, `modality: ambiguous`, note: `'chahiye' (hedge)`)
- **Missing (8):** `core.budget`, `core.revisions`, `core.definition_of_done`, `core.scope_boundary`, `returns`, `product_count`, `web.design_style`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 2):**
  - `"login"` `[44:49]` → User registration, Password reset, Email verification, Session management, Auth UI
  - `"payment"` `[67:74]` → Payment gateway integration, PCI compliance, Refund handling, Invoice generation, Webhooks
- **Observations:** Hinglish negation (`nahi chahiye`, `bhi nahi`) was **not detected** (`negation_status: false` on both `login` and `payment`). Both only landed in `Unclear` because of nearby `'chahiye'`. `"Delivery in 2 weeks"` also falsely activated `shipping`, and `"urgent"` was not flagged as vague.

---

### P4 — Vague/Hedged (Web)
- **Prompt:** `Looking to build a clean, modern website soon. Maybe add a dashboard and search if budget allows, ideally around $3,000. Would be nice to launch quickly.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["web"]`
- **Confirmed (1):**
  - `core.deliverable`: `"website"` (`[33:40]`, `modality: required`)
- **Unclear (5):**
  - `core.deadline`: `"soon"` (`[41:45]`, `modality: ambiguous`, note: `'soon' (vague)`)
  - `core.budget`: `"3,000"` (`span: "$3,000"` `[113:119]`, `modality: ambiguous`, note: `'around' (vague)`)
  - `core.definition_of_done`: `"launch"` (`[138:144]`, `modality: optional`, note: `'would be nice' (hedge)`)
  - `web.features`: `"dashboard"` (`[59:68]`, `modality: hypothetical`, note: `'around' (vague), 'maybe' (hedge), 'maybe' (hedge)`)
  - `web.design_style`: `"clean"` (`[19:24]`, `modality: ambiguous`, note: `'modern' (vague)`)
- **Missing (5):** `core.content_owner`, `core.revisions`, `core.scope_boundary`, `web.page_count`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 3):**
  - `"website"` `[33:40]` → Responsive design, Cross-browser testing, Basic SEO setup, Analytics setup
  - `"dashboard"` `[59:68]` → Data visualization, Charts/Graphs, Real-time updates, Export functionality, Filters
  - `"search"` `[73:79]` → Search indexing, Filters/Facets, Autocomplete, Relevance tuning, Analytics
- **Observations:** Very strong overall handling of hedges and vague terms. Minor bugs: duplicate `'maybe' (hedge), 'maybe' (hedge)` warning (duplicate entry in `_dev_kb.py`), `"clean"` only flagged via nearby `"modern"`, and `"search"` truncated behind `"dashboard"` in `web.features`.

---

### P5 — Vague/Hedged (Platform)
- **Prompt:** `We might need a platform with chat and notifications. Budget should be reasonable and affordable, perhaps roughly 10000 USD. Could be launched in 6 weeks.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["web"]`
- **Confirmed (0):** *(none)*
- **Unclear (4):**
  - `core.deliverable`: `"platform"` (`[16:24]`, `modality: ambiguous`, note: `'might' (hedge)`)
  - `core.deadline`: `"6 weeks"` (`span: "in 6 weeks"` `[143:153]`, `modality: optional`, note: `'could' (hedge)`)
  - `core.budget`: `"10000"` (`span: "10000 USD"` `[114:123]`, `modality: hypothetical`, note: `'perhaps' (hedge)`)
  - `web.features`: `"chat"` (`[30:34]`, `modality: ambiguous`, note: `'might' (hedge)`)
- **Missing (7):** `core.content_owner`, `core.revisions`, `core.definition_of_done`, `core.scope_boundary`, `web.page_count`, `web.design_style`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 1):**
  - `"chat"` `[30:34]` → Real-time messaging, Message history, Notifications, File sharing, Moderation tools
- **Observations:** Correctly kept `Confirmed` empty (`checklist: []`). However, `"notifications"` (plural) didn't trigger the `"notification"` hidden-scope rule (exact word boundary `\bnotification\b`), and `"reasonable"`, `"affordable"`, `"roughly"` are absent from `_dev_kb.py`.

---

### P6 — Negated (Web exclusions)
- **Prompt:** `Build a 4 page portfolio website in 3 weeks for $1,500. No login, no payment, without blog, and don't need analytics. Client will provide all text and logo.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["ecommerce", "web"]`
- **Confirmed (5):**
  - `core.deliverable`: `"website"` (`[25:32]`, `modality: required`)
  - `core.deadline`: `"3 weeks"` (`span: "in 3 weeks"` `[33:43]`, `modality: required`)
  - `core.budget`: `"1,500"` (`span: "$1,500"` `[48:54]`, `modality: required`)
  - `core.content_owner`: `"provide"` (`[130:137]`, `modality: required`)
  - `core.scope_boundary`: `"without"` (`[78:85]`, `modality: required`) — **low-value span**
- **Unclear (3):**
  - `payments`: `"payment"` (`[69:76]`, `negation_status: true`, note: `Negated by 'no payment' (no_noun)`)
  - `web.page_count`: `"4"` (`span: "4 page"` `[8:14]`, `modality: none`)
  - `web.features`: `"login"` (`[59:64]`, `negation_status: true`, note: `Negated by 'No login' (no_noun)`)
- **Missing (7):** `core.revisions`, `core.definition_of_done`, `shipping`, `returns`, `product_count`, `web.design_style`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 4):**
  - `"website"` `[25:32]` → Responsive design, Cross-browser testing, Basic SEO setup, Analytics setup
  - `"login"` `[59:64]` → User registration, Password reset, Email verification, Session management, Auth UI
  - `"payment"` `[69:76]` → Payment gateway integration, PCI compliance, Refund handling, Invoice generation, Webhooks
  - `"blog"` `[86:90]` → CMS/Editor, Categories/Tags, SEO fields, RSS feed, Comments, Author profiles
- **Observations:** English negation worked accurately for `No login` and `no payment`. However: (a) `hidden_scope` still fired for all 3 negated triggers (`login`, `payment`, `blog`); (b) negated `"payment"` still activated the `ecommerce` domain; (c) `core.scope_boundary` extracted only `"without"` in the Confirmed checklist (`"Scope Boundary: without"`).

---

### P7 — Negated (Compound exclusions)
- **Prompt:** `Create a simple web app dashboard. Exclude admin panel and skip chat. There is no need for signup or email notifications. Budget is $4000, deadline March 15.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["web"]`
- **Confirmed (5):**
  - `core.deliverable`: `"web app"` (`[16:23]`, `modality: required`)
  - `core.deadline`: `"March 15"` (`span: "deadline March 15"` `[139:156]`, `modality: required`)
  - `core.budget`: `"4000"` (`span: "Budget is $4000"` `[122:137]`, `modality: required`)
  - `core.content_owner`: `"Create"` (`[0:6]`, `modality: required`) — **false positive**
  - `core.scope_boundary`: `"Exclude"` (`[35:42]`, `modality: required`) — **low-value span**
- **Unclear (2):**
  - `web.features`: `"dashboard"` (`[24:33]`, `modality: none`)
  - `web.design_style`: `"simple"` (`[9:15]`, `modality: none`)
- **Missing (4):** `core.revisions`, `core.definition_of_done`, `web.page_count`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 4):**
  - `"dashboard"` `[24:33]` → Data visualization, Charts/Graphs, Real-time updates, Export functionality, Filters
  - `"admin"` `[43:48]` → Admin dashboard, Role-based access, CRUD operations, Audit logs, User management
  - `"chat"` `[64:68]` → Real-time messaging, Message history, Notifications, File sharing, Moderation tools
  - `"signup"` `[91:97]` → User registration, Email verification, Welcome flow, Onboarding
- **Observations:** `Exclude admin`, `skip chat`, and `no need for signup` were all still emitted as `hidden_scope` prompts. `"Create"` (the opening verb) falsely confirmed `core.content_owner` (`"Content Owner: Create"`). `"simple"` wasn't flagged as vague.

---

### P8 — Concrete (E-commerce + PII)
- **Prompt:** `We need an online store for 30 products using Shopify. Payments via Stripe, shipping via FedEx, 30-day return policy. Budget is $5,000, deadline is 2 months, 2 revision rounds included. Contact me at buyer@acme.io or https://acme.io/ref.`
- **Masked text:** `We need an online store for 30 products using Shopify. Payments via Stripe, shipping via FedEx, 30-day return policy. Budget is $5,000, deadline is 2 months, 2 revision rounds included. Contact me at [EMAIL_1] or [URL_1]`
- **Redactions:** `email` → `[EMAIL_1]` `[200:209]`, `url` → `[URL_1]` `[213:220]`
- **Detected domains:** `["ecommerce", "web"]`
- **Confirmed (4):**
  - `core.deliverable`: `"store"` (`[18:23]`, `modality: required`)
  - `core.deadline`: `"2 months"` (`span: "deadline is 2 months"` `[136:156]`, `modality: required`)
  - `core.budget`: `"5,000"` (`span: "Budget is $5,000"` `[118:134]`, `modality: required`)
  - `core.revisions`: `"revision"` (`[160:168]`, `modality: required`) — missed count `"2"`
- **Unclear (6):**
  - `payments`: `"Stripe"` (`span: "Payments via Stripe"` `[55:74]`, `modality: none`)
  - `shipping`: `"FedEx"` (`span: "shipping via FedEx"` `[76:94]`, `modality: none`)
  - `returns`: `"store"` (`[18:23]`, `modality: none`) — shadowed `"30-day return policy"`
  - `product_count`: `"store"` (`[18:23]`, `modality: none`) — shadowed `"30 products"`
  - `web.features`: `"Contact"` (`[186:193]`, `modality: none`) — **false positive** from `"Contact me at"`
  - `web.tech_stack`: `"Shopify"` (`[46:53]`, `modality: none`)
- **Missing (5):** `core.content_owner`, `core.definition_of_done`, `core.scope_boundary`, `web.page_count`, `web.design_style`
- **Hidden Scope (`Needs confirmation`, 0):** *(none)*
- **Observations:** Even on a very concrete brief, all domain-tier decisions (`payments`, `shipping`, `web.tech_stack`) remained `Unclear` because `silence.py` only auto-assigns `modality: "required"` to universal-tier decisions. `"Contact me at"` falsely triggered `web.features`. Also, `URL_PATTERN` consumed the trailing sentence period `.` in `[URL_1]`.

---

### P9 — Mixed (Multi-sentence + Modality)
- **Prompt:** `Build a website in 1 month. I will provide all photos and copy, and code must be deployed to production. Payment gateway is required for checkout. Maybe add dark mode later, not sure about SEO.`
- **Masked text:** unchanged (no PII)
- **Detected domains:** `["ecommerce", "web"]`
- **Confirmed (6):**
  - `core.deliverable`: `"website"` (`[8:15]`, `modality: required`)
  - `core.deadline`: `"1 month"` (`span: "in 1 month"` `[16:26]`, `modality: required`)
  - `core.content_owner`: `"provide"` (`[35:42]`, `modality: required`)
  - `core.definition_of_done`: `"production"` (`[93:103]`, `modality: required`)
  - `payments`: `"Payment"` (`[105:112]`, `modality: required`, note: `\brequired\b`)
  - `web.features`: `"Payment"` (`[105:112]`, `modality: required`, note: `\brequired\b`)
- **Unclear (1):**
  - `web.design_style`: `"dark"` (`[157:161]`, `modality: hypothetical`, note: `'about' (vague), 'maybe' (hedge), 'maybe' (hedge)`)
- **Missing (8):** `core.budget`, `core.revisions`, `core.scope_boundary`, `shipping`, `returns`, `product_count`, `web.page_count`, `web.tech_stack`
- **Hidden Scope (`Needs confirmation`, 2):**
  - `"website"` `[8:15]` → Responsive design, Cross-browser testing, Basic SEO setup, Analytics setup
  - `"Payment"` `[105:112]` → Payment gateway integration, PCI compliance, Refund handling, Invoice generation, Webhooks
- **Observations:** Sentence-boundary clamping worked cleanly — `"Maybe"` in sentence 4 did NOT leak into `"Payment"` in sentence 3! Minor issues: `"about"` in `"not sure about SEO"` fired as a vague modifier on `"dark"`, and `"maybe"` appeared twice in the warning.

---

### P10 — Edge Case (API + PII + Negation)
- **Prompt:** `Need a Python API deployed in 10 days for Rs. 45,000. Call +91 91234-56789 or order ref 123456789012. Must include 3 endpoints and no revisions after sign off. We only need backend work.`
- **Masked text:** `Need a Python API deployed in 10 days for Rs. 45,000. Call [PHONE_1] or order ref [NUMBER_1]. Must include 3 endpoints and no revisions after sign off. We only need backend work.`
- **Redactions:** `phone` → `[PHONE_1]` `[59:68]`, `number` → `[NUMBER_1]` `[82:92]`
- **Detected domains:** `["web"]`
- **Confirmed (5):**
  - `core.deliverable`: `"API"` (`[14:17]`, `modality: required`)
  - `core.deadline`: `"10 days"` (`span: "in 10 days"` `[27:37]`, `modality: required`)
  - `core.budget`: `"45,000"` (`span: "Rs. 45,000"` `[42:52]`, `modality: required`)
  - `core.definition_of_done`: `"sign off"` (`[142:150]`, `modality: required`, note: `must_have`)
  - `core.scope_boundary`: `"only"` (`[155:159]`, `modality: required`) — **low-value span**
- **Unclear (1):**
  - `web.tech_stack`: `"Python"` (`[7:13]`, `modality: none`)
- **Missing (5):** `core.content_owner`, `core.revisions`, `web.page_count`, `web.features`, `web.design_style`
- **Hidden Scope (`Needs confirmation`, 0):** *(none)*
- **Observations:** `/api/analyse` masked both `+91 91234-56789` and `123456789012` accurately. However, **`no revisions` was missed completely** (`core.revisions` is `Missing` because only singular `"revision"` is in keywords). Also, `Python` activated the `web` domain for a backend API prompt, adding irrelevant `web.page_count` and `web.design_style` questions. `"3 endpoints"` was not extracted.

---

## 4. Bugs & Edge Cases Found

| # | Severity | Area | Finding & Evidence |
| --- | --- | --- | --- |
| 1 | **Critical** | `engine/analyse.py` (`analyse_full` / `mask_text`) | Diverges from `privacy/masker.py:mask` used by `/api/analyse` and corrupts masked text/offsets: **P2** `clientname@okaxis` → `clientnam[HANDLE_1]s`; **P8** `[EMAIL_1] or [URL_1]` → `[EMAIL_1][URL_1]ref.` (corrupts `" or "` and leaks `"ref."`); **P10** `+91 91234-56789` left **unmasked** and `123456789012` mislabeled as `[PHONE_1]`. |
| 2 | **High** | `engine/negation_modality.py` | Hinglish negation (`nahi chahiye`, `bhi nahi`) is not recognized (**P3**: `login` and `payment` have `negation_status: false`). |
| 3 | **High** | `engine/hidden_scope.py` | Hidden-scope triggers fire even when negated/excluded in the same sentence (**P3**: `login`, `payment`; **P6**: `login`, `payment`, `blog`; **P7**: `admin`, `chat`, `signup`). |
| 4 | **High** | `engine/_dev_kb.py` + `engine/silence.py` | `"store"` appears in `keywords` for `payments`, `shipping`, `returns`, and `product_count`, causing leftmost keyword `"store"` to shadow real values (**P2**: shadowed Razorpay/PhonePe, BlueDart, 14 din, 50 products; **P8**: shadowed 30-day return policy, 30 products). |
| 5 | **High** | `engine/silence.py` + `_dev_kb.py` | Generic keywords in universal-tier decisions auto-promote to `Confirmed` (**P2**: `"Deadline: Delivery"`; **P7**: `"Content Owner: Create"`; **P6/P7/P10**: `"Scope Boundary: without / Exclude / only"`). Singular `"revision"` misses plural `"no revisions"` (**P10**). |
| 6 | **Medium** | `engine/_dev_kb.py` vs `kb/*.json` | Engine reads inline `_dev_kb.py` instead of `kb/loader.py`. Counts differ: `kb_decisions_web=16` vs `_dev_kb=15`; `kb_vague_terms=25` vs `_dev_kb=21` (20 unique — `"maybe"` is duplicated, producing duplicate warnings in **P4** & **P9**); `kb_hidden_triggers=10` vs `_dev_kb=13`. Missing terms include `"jaldi"`, `"urgent"`, `"simple"`, `"clean"`, `"reasonable"`, `"affordable"`, `"roughly"`, `"lagbhag"`. |
| 7 | **Medium** | `engine/silence.py` | Only the first/leftmost span per `decision_id` is retained (**P1** drops `"contact form"`; **P4** drops `"search"`). Also `"Contact me at"` falsely matches `web.features` (**P8**), and `"about"` in `"not sure about SEO"` falsely marks `web.design_style` vague (**P9**). |
| 8 | **Medium** | `engine/silence.py` (`detect_domains`) | Domain bleed: negated `"payment"` triggers `ecommerce` (**P3**, **P6**); `"online store"` pulls in `web` (**P8**); `"Python"` pulls in `web` for a backend API (**P10**). |
| 9 | **Low** | `engine/silence.py` + `engine/extractors.py` | Domain-tier decisions with high-precision extractors (`Payments via Stripe`, `shipping via FedEx`, `Shopify`) remain `Unclear` (`modality: "none"`) in **P8**. `extractors.py` doesn't capture Hinglish patterns (`"Razorpay ya PhonePe"`, `"Delivery BlueDart se"`) or `"3 endpoints"`. |
| 10 | **Low** | `privacy/masker.py` + `hidden_scope.py` | `URL_PATTERN` swallows trailing sentence punctuation `.` in **P8**. Word-boundary trigger `"notification"` misses plural `"notifications"` in **P5**. |

---

## 5. Verification

Ran the full test suite (`venv/Scripts/pytest.exe -q` on Windows; equivalent to `venv/bin/pytest -q`):

```text
........................................................................ [ 62%]
............................................                             [100%]
116 passed in 4.78s
```

*(Note: 1 `StarletteDeprecationWarning` was emitted during `TestClient` import regarding `httpx` vs `httpx2`.)*
