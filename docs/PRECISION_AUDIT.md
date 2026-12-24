# Confirmed-Item Precision Audit — BriefReady (Round 3 Prep)

> **Purpose:** Structured audit template and baseline engine run for the Round 3 **two-reviewer independent precision check** (Target: `≥ 95%` precision on `Confirmed` items; labelled indicative when sample size is small).

**Reviewers (non-engine authors):**
- Reviewer 1: **Srijita Pal** (QA & Evaluation Lead) — *Status: Pending sign-off*
- Reviewer 2: **Anjali Das** (Documentation, Accessibility & Demo Lead) — *Status: Pending sign-off*

---

## Domain Pack Coverage (Active KB)

| Domain Pack | Decisions File | Decisions | Hidden-Scope File | Hidden Triggers |
| --- | --- | --- | --- | --- |
| Universal Core | `backend/app/kb/universal_decisions.json` | 7 | `universal_hidden.json` | 6 |
| Web | `backend/app/kb/web_decisions.json` | 9 | `web_hidden.json` | 4 |
| E-commerce | `backend/app/kb/ecommerce_decisions.json` | 4 | `ecommerce_hidden.json` | 4 |
| **Design** *(new)* | `backend/app/kb/design_decisions.json` | 4 | `design_hidden.json` | 2 |
| **Writing** *(new)* | `backend/app/kb/writing_decisions.json` | 4 | `writing_hidden.json` | 2 |
| **Total** | | **28** | | **18** |

---

## Contradiction Detection Verification (Pure Python, Zero Network)

Implemented in `backend/app/engine/contradictions.py` and executed inside `analyse()`.

| # | Test Prompt | Expected Warning | Result |
| --- | --- | --- | --- |
| 1 | *"Build a single landing page with a multi-vendor marketplace."* | Single page vs. large marketplace scope | **PASS** |
| 2 | *"Need a static website with user login and admin dashboard."* | Static/no-backend vs. dynamic auth/admin | **PASS** |
| 3 | *"Build an e-commerce store tomorrow."* | 1-day deadline vs. large e-commerce scope | **PASS** |
| 4 | *"Need a mobile app marketplace for \$100."* | Very low budget vs. complex app scope | **PASS** |
| 5 | *"Build a clean 5-page portfolio site in 3 weeks."* | *(none)* | **PASS** |

---

## Automated Verification Summary

- **`venv/bin/pytest -q`:** **`116 passed in 5.23s`** (0 failures, 0 warnings, incl. AST no-network check on `backend/app/engine/`).
- **New `design` & `writing` KB packs:** Validated by `load_kb("design")` and `load_kb("writing")`.
- **Contradiction detector:** `5/5` test cases passed, and `analyse()` surfaced `2` contradiction warnings on a multi-conflict prompt.

---

## Two-Reviewer Sign-Off Table (Frozen Held-Out Set)

| Sample # | Domain | Client Request | Confirmed Items | Reviewer 1 (Srijita) | Reviewer 2 (Anjali) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Web | *"Build a modern website quickly."* | `core.deliverable` | [ ] Agree | [ ] Agree | |
| 2 | Web (negated) | *"Build a website. No login needed."* | `core.deliverable` (`login` not Confirmed) | [ ] Agree | [ ] Agree | |
| 3 | Web (hedged) | *"Budget around \$2000, maybe 2 weeks."* | *(none — all Unclear)* | [ ] Agree | [ ] Agree | |
| 4 | E-commerce | *"Online store with Stripe and BlueDart."* | `core.deliverable`, `payments`, `shipping` | [ ] Agree | [ ] Agree | |
| 5 | Design | *"Design a logo and print flyer in A4."* | `core.deliverable`, `design.format`, `design.medium` | [ ] Agree | [ ] Agree | |
| 6 | Writing | *"Write a 1,000-word formal blog post."* | `core.deliverable`, `writing.word_count`, `writing.tone` | [ ] Agree | [ ] Agree | |
| 7 | Hinglish | *"Ek simple website chahiye jaldi, shayad \$500."* | *(vague/hedged capped at Unclear)* | [ ] Agree | [ ] Agree | |
| 8 | Contradiction | *"Static site with user login tomorrow."* | `[Contradiction]` warnings emitted | [ ] Agree | [ ] Agree | |

**Measured Precision:** *To be completed after Reviewer 1 & Reviewer 2 independently grade each Confirmed item (Confirmed Correct ÷ Total Confirmed).*
