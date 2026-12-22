# BriefReady — Accessibility Audit & Contrast Check

**Date:** 2026-12-23  
**Branch / Commit baseline:** `main` (`acb8f80`)  
**Files inspected:**
- [frontend/index.html](../frontend/index.html)
- [frontend/dashboard.html](../frontend/dashboard.html)
- [frontend/css/tokens.css](../frontend/css/tokens.css)
- [frontend/css/styles.css](../frontend/css/styles.css)
- [frontend/tools/check_contrast.py](../frontend/tools/check_contrast.py)
- Supporting keyboard/ARIA wiring in `frontend/js/` (`main.js`, `brief-actions.js`)

> **Scope note:** Documentation-only audit. No HTML, CSS, or JS files were modified.

---

## 1. Automated WCAG Contrast Check

### Command & Environment
- Requested command: `venv/bin/python frontend/tools/check_contrast.py`
- Actual command run: `python frontend/tools/check_contrast.py` (Windows environment; no local `venv/` directory is present in the repository; ran with Python 3.14.6, stdlib only).
- **Result:** **29 / 29 checks passed (0 failures, exit code `0`).**

### Raw Script Output (Verbatim)

```text
============================================================
WCAG Contrast Check - BriefReady Design Tokens
============================================================

--- Text on backgrounds (4.5:1 required) ---
  PASS ink on cornsilk: 12.50:1 (required 4.5:1)
  PASS ink on beige: 10.91:1 (required 4.5:1)
  PASS ink on tea-green: 8.58:1 (required 4.5:1)
  PASS ink on papaya-whip: 11.31:1 (required 4.5:1)
  PASS ink on light-bronze: 5.81:1 (required 4.5:1)
  PASS ink on bronze-dark (.btn-primary:hover): 4.69:1 (required 4.5:1)
  PASS ink-muted on cornsilk: 5.81:1 (required 4.5:1)
  PASS ink-muted on beige: 5.07:1 (required 4.5:1)
  PASS ink-muted on papaya-whip: 5.25:1 (required 4.5:1)

--- Interactive & component text pairs (4.5:1 required) ---
  PASS .filter-btn.active (ink on light-bronze): 5.81:1 (required 4.5:1)
  PASS .filter-btn.active:hover (ink on bronze-dark): 4.69:1 (required 4.5:1)
  PASS .vague-explainer (ink on papaya-whip): 11.31:1 (required 4.5:1)
  PASS .vague-mark (status-unclear-text on status-unclear-bg): 7.34:1 (required 4.5:1)
  PASS .offline-banner (status-unclear-text on status-unclear-bg): 7.34:1 (required 4.5:1)

--- Status pill text on own background (4.5:1 required) ---
  PASS Confirmed text on bg: 8.19:1 (required 4.5:1)
  PASS Unclear text on bg: 7.34:1 (required 4.5:1)
  PASS Missing text on bg: 6.87:1 (required 4.5:1)
  PASS Needs confirmation text on bg: 7.80:1 (required 4.5:1)
  PASS AI-suggested text on bg: 8.54:1 (required 4.5:1)

--- Ink on highlight mark over cornsilk (4.5:1 required) ---
  PASS ink on highlight (blended): 8.99:1 (required 4.5:1)

--- Control & badge borders on cornsilk (3:1 required) ---
  PASS line-strong on cornsilk: 3.53:1 (required 3.0:1)
  PASS status-confirmed-border on cornsilk: 3.53:1 (required 3.0:1)
  PASS status-unclear-border on cornsilk: 3.74:1 (required 3.0:1)
  PASS status-missing-border on cornsilk: 3.90:1 (required 3.0:1)
  PASS status-needs-confirmation-border on cornsilk: 3.62:1 (required 3.0:1)
  PASS status-ai-border on cornsilk: 4.15:1 (required 3.0:1)

--- Borders on papaya-whip (3:1 required) ---
  PASS line-strong on papaya-whip: 3.19:1 (required 3.0:1)
  PASS status-unclear-border on papaya-whip: 3.38:1 (required 3.0:1)
  PASS status-missing-border on papaya-whip: 3.53:1 (required 3.0:1)

============================================================
ALL CHECKS PASSED
============================================================
```

### Summary of Contrast Margins
- **Strongest text contrast:** `ink` (`#2b3320`) on `cornsilk` (`#fefae0`) at **12.50:1**.
- **Tightest text contrast (still passing AA):** `ink` on `bronze-dark` (`#c4905c`, used for `.btn-primary:hover` and `.filter-btn.active:hover`) at **4.69:1** (vs. 4.5:1 required).
- **All 5 status pills** exceed 6.8:1 (`6.87:1`–`8.54:1`) and are paired with text labels and icons/symbols rather than colour alone.
- **Tightest border contrast (still passing 3.0:1 non-text UI):** `line-strong` (`#7d8a5a`) on `papaya-whip` (`#faedcd`) at **3.19:1**.
- Note: `.btn:disabled` applies `opacity: 0.55` (`styles.css:65`), which lowers visual contrast on inactive buttons; disabled controls are exempt from WCAG 1.4.3 contrast minimums.

---

## 2. Manual HTML & CSS Accessibility Inspection

### What Passed

| Check | `frontend/index.html` | `frontend/dashboard.html` |
| --- | --- | --- |
| Document metadata | `lang="en"`, responsive viewport, descriptive `<title>`, `color-scheme: light` | `lang="en"`, responsive viewport, descriptive `<title>`, `color-scheme: light` |
| Skip link | Line 14: `<a href="#main-content" class="skip-link">` targeting `<main id="main-content" tabindex="-1">` | Line 14: `<a href="#main-content" class="skip-link">` targeting `<main id="main-content" tabindex="-1">` |
| Landmarks | `header[role="banner"]`, `main[role="main"]`, `footer[role="contentinfo"]`, labelled `<section>` regions | `header[role="banner"]`, `main[role="main"]`, `footer[role="contentinfo"]`, `aside`, `nav`, labelled `<section>` regions |
| Heading order | Strictly sequential `h1 → h2 → h3` (1 `h1`, 3 `h2`, 9 `h3`, zero skipped levels) | Strictly sequential `h1 → h2 → h3 → h4 → h5` (1 `h1`, 2 `h2` incl. dialog, 8 `h3`, 3 `h4`, 1 `h5`, zero skipped levels) |
| Keyboard focus & motion | `.skip-link:focus` brings link on-screen (`styles.css:30`); `3px solid` `:focus-visible` outline with `2px` offset (`styles.css:21-22`); `prefers-reduced-motion: reduce` disables transitions (`styles.css:17-19`) | Same global `:focus-visible`, `.skip-link`, and reduced-motion rules; roving `tabindex` (`0`/`-1`) and `role="tablist"`/`tab`/`tabpanel` wiring on results tabs (`dashboard.html:193-209`, `main.js:1742-1755`); keyboard handlers on rows, marks, and dialogs |
| Icon-only buttons & SVGs | No icon-only buttons; all 6 decorative feature SVGs are wrapped in `aria-hidden="true"` (`index.html:47-112`); brand badge `BR` is `aria-hidden="true"` (`index.html:19`) | Icon-only delete button `#clear-data-btn` has `aria-label="Clear my data"`, `title="Clear my data"`, and `aria-hidden="true"` on the SVG (`dashboard.html:29-34`) |
| Form labels & descriptions | No form inputs | `#request-input` has `<label for="request-input">`, `aria-describedby="char-count input-error"`, and `required` (`dashboard.html:80-89`); status/error live regions use `role="status"` / `role="alert"` and `aria-live="polite"` |
| Table semantics | N/A | `#points-table` uses proper `<thead>`, `<tbody>`, and `<th scope="col">` headers (`dashboard.html:224-232`) |

### Small Issues Noticed (Non-blocking Follow-ups)

1. **WCAG 2.5.3 (Label in Name) mismatches on action buttons**
   - `frontend/dashboard.html:267` (`#copy-questions-btn`): visible text is `"Copy questions"`, but `aria-label="Copy visible questions to clipboard"` interrupts the phrase, so voice-control users saying *"Click Copy questions"* may fail to match it.
   - `frontend/dashboard.html:296` (`#save-version-btn`): visible text is `"Save version"`, while `aria-label="Save current brief as version"` splits the phrase similarly.
   - `frontend/dashboard.html:295` (`#share-brief-btn`): visible text is `"Share"`, while `aria-label="Create shareable link"` only contains `"share"` as part of `"shareable"`.
   - *Fix idea:* Either drop the extra `aria-label` when visible text is clear, or lead with the exact visible phrase (e.g. `aria-label="Copy questions (visible) to clipboard"`).

2. **Redundant `aria-label` overriding `<label for="...">` on form controls**
   - `frontend/dashboard.html:53` (`#domain-select`): `<label>` says `"Project type"`, overridden by `aria-label="Change project type"`.
   - `frontend/dashboard.html:260` (`#question-tone-select`): `<label>` says `"Format"`, overridden by `aria-label="Question copy format"`.
   - `frontend/dashboard.html:286` (`#tone-selector`): `<label>` says `"Tone"`, overridden by `aria-label="Brief tone"`.
   - `frontend/dashboard.html:338` (`#client-reply`): `<label>` and `aria-label` duplicate `"Paste the client's reply"`.
   - *Fix idea:* Remove the redundant `aria-label` attributes so the associated `<label>` is the single source of truth (or use a clearer visible `<label>`).

3. **Inputs with `aria-label` only (no `<label>` element)**
   - `frontend/dashboard.html:158` (`#clarify-answer-input`) and `frontend/dashboard.html:366` (`#command-palette-input`) rely on `placeholder` + `aria-label` without an explicit `<label for="...">`.
   - *Fix idea:* Add a visible or `.visually-hidden` `<label for="...">` for both inputs.

4. **Invalid ARIA attribute on masked-text region**
   - `frontend/dashboard.html:132`: `<pre id="masked-text" ... role="region" aria-readonly="true" ...>`. `aria-readonly` is intended for interactive widget roles (e.g. `textbox`, `grid`), not landmark `role="region"`.
   - *Fix idea:* Remove `aria-readonly="true"` from the `<pre>` region.

5. **Hidden `<h1>` when request bar collapses**
   - `frontend/css/styles.css:130-131`: `.input-section.compact .card-header { ... display: none; }` hides the dashboard's only `<h1>` (`#input-heading`) after submitting a request, leaving `<h2>Analysis results</h2>` as the top visible heading.
   - *Fix idea:* Keep `#input-heading` visually accessible or promote the active results title semantics appropriately.

6. **`autofocus` on initial dashboard load**
   - `frontend/dashboard.html:88`: `#request-input` sets `autofocus`, which moves initial keyboard/screen-reader focus directly to the textarea and skips the `.skip-link` and header controls on page load.
   - *Fix idea:* Consider removing `autofocus` so keyboard users start at the skip link.

7. **Redundant `<nav>` and `role="tablist"` labels**
   - `frontend/dashboard.html:192-193`: both `<nav id="tab-nav">` and `<div role="tablist">` carry `aria-label="Results tabs"`, which can cause duplicate announcements in some screen readers.

8. **Command palette dialog polish**
   - `frontend/dashboard.html:356-383`: `<dialog id="command-palette">` has no visible close button (only `<kbd>⌘K</kbd>`, which is macOS-specific rather than cross-platform `Ctrl+K` / `⌘K`), redundant `aria-modal="true"`, and is not currently wired to a trigger in `frontend/js/`.

9. **Minor markup & tap-target polish**
   - `frontend/dashboard.html:209`: `#tab-points` initially has both `class="tab-panel active card hidden"` and the `hidden` attribute (reconciled by JS once results render).
   - `frontend/css/styles.css:378`: `.clarify-option-btn` uses `min-height: 36px` rather than the `--tap-target` token (`40px`), though it remains above the WCAG 2.2 AA `24×24px` target-size minimum.

---

## 3. Overall Assessment

- **Contrast:** Fully passing — **29 / 29** WCAG 2.1 AA design-token checks pass (`check_contrast.py` exit `0`).
- **Core Accessibility:** Solid baseline across both pages — skip links, landmarks, sequential headings, strong `:focus-visible` outlines, reduced-motion support, labelled controls, `aria-live` updates, and roving-tabindex tabs are all in place.
- **Recommended next pass:** Address the three WCAG 2.5.3 Label-in-Name button tweaks (`#copy-questions-btn`, `#save-version-btn`, `#share-brief-btn`), remove `aria-readonly` from `#masked-text`, clean up redundant `aria-label` overrides on labelled selects, and decide whether to wire up or remove `#command-palette`.
