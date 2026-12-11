# Privacy Audit Template

## Overview
This document records the privacy posture of the BriefReady backend. It must be updated whenever privacy-relevant code changes.

**Last Updated:** 2026-12-11  
**Auditor:** Aveek Mukherjee

---

## Data Flows

### 1. Request Ingestion (`POST /api/analyse`)
- **Input:** Raw client request text (up to 5000 chars)
- **Processing:**
  1. PII masking via `backend/app/privacy/masker.py`
  2. Analysis via engine (rules-only or rules+AI)
  3. Response cached in memory (TTL 15min, max 200 entries)
- **Output:** Masked text, decisions, questions, brief
- **Storage:** None on disk. In-memory only.

### 2. AI Preview (`POST /api/ai-preview`)
- **Input:** Raw client request text
- **Processing:** Same masking + engine as analyse, but returns `AIEnhanceRequest` (no network call)
- **Output:** Structured request that *would* be sent to AI
- **Storage:** None

### 3. AI Enhancement (internal, triggered by `ai_opt_in=true`)
- **Trigger:** Only when `ai_opt_in=true` AND `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` are set
- **Data sent to AI provider:** `AIEnhanceRequest` containing:
  - `masked_text` (already PII-masked)
  - `questions` (decision_id, text, priority, source)
  - `missing_decision_ids` (list of decision IDs)
  - `tone` (fixed: "neutral")
- **Network call:** Single POST to `AI_BASE_URL/chat/completions` with 15s timeout, one retry
- **Circuit breaker:** Opens after 3 failures, resets after 60s
- **Fallback:** On any failure, returns rules-only response with warning "AI unavailable: rules only"

---

## PII Masking (`backend/app/privacy/masker.py`)

### Patterns Masked (in order):
1. **UPI IDs** - `username@bank` (e.g., `john@okhdfcbank`)
2. **Email addresses** - `user@domain.tld`
3. **Indian phone numbers** - 10 digits starting with 6-9, optionally prefixed with `+91`/`91`
4. **International phones** - `+CC` followed by formatted number (spaces/dashes/parens)
5. **URLs** - `http(s)://...` and `www....`
6. **@handles** - `@username` (alphanumeric + underscore)
7. **Long numeric IDs** - 16+ digit sequences

### Replacement Format:
- `[UPI_ID]`, `[EMAIL]`, `[PHONE]`, `[URL]`, `[HANDLE]`, `[ID]`

### Span Convention:
- Offsets refer to **masked_text** (post-redaction)
- `masked_text[start:end] == text` for each span
- End is exclusive

### Verification:
- All patterns tested in `backend/tests/test_masker.py` (18 tests)
- Offset correctness verified: every redaction's span matches its replacement in masked_text

---

## Caching (`backend/app/privacy/cache.py`)

### Key Structure:
```
{session_id}:{sha256(masked_text)[:32]}:{ai_flag}
```
- `ai_flag` = `"ai"` if `ai_opt_in=true`, else `"rules"`
- Separate cache entries for AI vs rules responses

### Limits:
- TTL: 15 minutes (900 seconds)
- Max entries: 200 (LRU eviction)
- Thread-safe with `RLock`

### Data Stored:
- Full `AnalyseResponse` object (includes masked_text, points, questions, brief, meta)
- **Never stores raw request text**

### Verification:
- Tests in `backend/tests/test_cache.py` (10 tests)
- TTL expiry, LRU eviction, session isolation, size limits all verified

---

## Logging

### Configured in `backend/app/api.py`:
- `logging.basicConfig` with format: `timestamp - name - level - message`
- **Custom `NoBodyFilter`** strips any `body` attribute from log records
- Logs: session_id, text lengths, timing, cache hits, AI opt-in status
- **Never logs:** raw request text, masked text, API keys, response content

---

## Rate Limiting (`backend/app/rate_limiter.py`)

### Algorithm:
- Sliding window, per-IP
- 30 requests/minute
- Headers returned: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

### Data Stored:
- IP address + timestamps (in memory)
- **Never stored to disk**

---

## AI Provider (`backend/app/ai/provider.py`)

### Configuration (environment variables):
| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `AI_BASE_URL` | Yes* | - | OpenAI-compatible endpoint |
| `AI_API_KEY` | Yes* | - | Bearer token |
| `AI_MODEL` | Yes* | - | Model name |
| `AI_TIMEOUT_SECONDS` | No | 15 | Request timeout |

*All three required for AI to be "configured"

### Circuit Breaker:
- State: Closed (normal) → Open (3 failures) → Half-open (after 60s) → Closed (success)
- Tracked in memory only (`_circuit_breaker` dataclass)
- **Never persisted**

### Data Sent to Provider:
- Only `AIEnhanceRequest` (masked text + questions + missing IDs)
- **No raw request text, no PII, no session IDs**

### Fallback Behavior:
- If not configured: runs rules-only silently
- If configured but fails (timeout, HTTP error, malformed JSON, circuit open): runs rules-only + adds warning
- **No retry storms** - circuit breaker prevents cascade

---

## Frontend (`frontend/`)

### Data Handling:
- User input sent via `fetch` to `/api/analyse`
- Response rendered with `textContent` only (never `innerHTML`)
- No localStorage, no cookies, no tracking
- Session ID generated client-side (UUID v4), sent with each request

---

## Compliance Checklist

- [x] **No raw request text on disk** - Verified: masker, cache, logs, AI provider all operate on masked text only
- [x] **No request text in logs** - Verified: NoBodyFilter + no logging of text fields
- [x] **PII masked before any processing** - Verified: mask() called first in analyse endpoint
- [x] **AI opt-in required** - Verified: `ai_opt_in` defaults to false, AI only called when true AND configured
- [x] **AI data minimised** - Verified: only masked_text + decision IDs + questions sent
- [x] **Circuit breaker prevents abuse** - Verified: 3 failures → 60s open
- [x] **Cache keyed by masked hash + ai_opt_in** - Verified: separate entries for rules vs AI
- [x] **Rate limiting per-IP** - Verified: 30 req/min sliding window
- [x] **No secrets in code** - Verified: API keys from env only, `.env` gitignored
- [x] **Frontend uses textContent** - Verified: `frontend/js/main.js` uses `textContent` everywhere

---

## Incident Response

If privacy breach suspected:
1. Check logs for any accidental text leakage (search for "text" or "body" in log output)
2. Verify cache contents: `cache._cache` keys should only contain masked hashes
3. Verify AI provider calls: check circuit breaker status via `get_circuit_breaker_status()`
4. Rotate `AI_API_KEY` if AI provider may have received unexpected data
5. Document findings and update this audit

---

## Change Log

| Date | Change | Auditor |
|------|--------|---------|
| 2026-12-11 | Initial audit for Phase 2 (AI integration) | Aveek Mukherjee |