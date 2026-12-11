# BriefReady: shared rules for every agent session

## Project
Intake and clarification engine for freelance project requests. A freelancer pastes a vague client request;
the app returns points labelled Confirmed / Unclear / Missing / Needs confirmation, each tied to an exact text span,
plus ranked client questions, hidden-scope prompts and a cautious brief.
Stack: Python 3.11+, FastAPI, Pydantic v2, pytest + Hypothesis, plain HTML/CSS/vanilla JS (ES modules, no bundler).

## Team and file ownership (edit ONLY your own area)
- Aniket: frontend/
- Aveek: backend/app/privacy/, backend/app/main.py, backend/app/api.py, CI config, backend/app/ai/provider.py
- Arkajit: backend/app/engine/, engine tests
- Tapabrata: backend/app/kb/, fixtures/dev_requests.json, backend/app/ai/prompts.py, backend/app/ai/parse.py
If you need a change in someone else's area, do NOT make it. Tell the user what you need and why.

## Shared files (never edit alone)
backend/app/contracts.py, fixtures/analyse_example.json, requirements.txt, this CLAUDE.md.
Changing one needs the whole team's agreement and a single small commit. Exactly one contracts.py may exist.
docs/AI_USAGE.md: append only your own new row; never rewrite other rows.

## Non-negotiable rules
1. Confirmed only if: exact span exists verbatim in masked_text, no negation, modality "required", no unresolved
   vague/hedge term. Hedges ("maybe", "around", "shayad") cap at Unclear.
2. Hidden scope is never a requirement: status "Needs confirmation" plus a question that asks, never assumes.
3. AI is OFF by default. The rules-only path must always work with zero network calls.
4. backend/app/engine/ must not import httpx, requests, aiohttp, urllib.request or socket.
5. Never store request text on disk or in logs. Never commit API keys; use .env (gitignored) and .env.example.
6. Frontend: insert user or AI text with textContent only, never innerHTML.
7. Do not add features outside the agreed scope. If unsure, ask before coding.
8. Spans are {text, start, end} offsets into the masked text; end exclusive; masked_text[start:end] == text.

## How to work
- Work only on your own branch (name/area), never directly on main. Pull origin/main into your branch regularly.
- Small commits, clear messages. Open a pull request; a different team member reviews it. Never force-push.
- Run the tests (python -m pytest -q from the repo root) before saying anything is done, and report the real pass count.
- Never change a test or the golden fixture just to make a failing test pass. Fix the code, or tell the user the spec looks wrong.
- Do not resolve merge conflicts blindly: show what each side changed and ask first.
- At the end of every session, append one row to docs/AI_USAGE.md (date, person, tool/model, what was generated).
- Keep answers short. Do not over-think simple transcription tasks.
- Do not touch files outside the owner's area, even if it looks helpful.