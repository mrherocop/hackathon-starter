#!/usr/bin/env python3
"""
WCAG Contrast Checker for BriefReady design tokens.
Stdlib only - no external dependencies.
"""

from pathlib import Path
import re


def hex_to_rgb(hex_color):
    """Convert hex color to RGB tuple (0-255)."""
    hex_color = hex_color.lstrip('#')
    if len(hex_color) == 3:
        hex_color = ''.join([c * 2 for c in hex_color])
    return tuple(int(hex_color[i:i + 2], 16) for i in (0, 2, 4))


def relative_luminance(rgb):
    """Calculate relative luminance per WCAG 2.1."""
    def channel(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = map(channel, rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(fg, bg):
    """Calculate contrast ratio between foreground and background."""
    l1 = relative_luminance(fg)
    l2 = relative_luminance(bg)
    lighter = max(l1, l2)
    darker = min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


def check_pair(name, fg_hex, bg_hex, min_ratio=4.5):
    """Check a color pair and print PASS/FAIL."""
    fg = hex_to_rgb(fg_hex)
    bg = hex_to_rgb(bg_hex)
    ratio = contrast_ratio(fg, bg)
    status = "PASS" if ratio >= min_ratio else "FAIL"
    print(f"  {status} {name}: {ratio:.2f}:1 (required {min_ratio}:1)")
    return ratio >= min_ratio


def load_tokens_css():
    """Parse hex custom properties from frontend/css/tokens.css."""
    tokens_path = Path(__file__).resolve().parent.parent / "css" / "tokens.css"
    css_text = tokens_path.read_text(encoding="utf-8")
    tokens = {}
    for match in re.finditer(r"(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;", css_text):
        tokens[match.group(1)] = match.group(2).lower()
    return tokens


tokens = load_tokens_css()

# Brand palette
tea_green = tokens["--tea-green"]
beige = tokens["--beige"]
cornsilk = tokens["--cornsilk"]
papaya_whip = tokens["--papaya-whip"]
light_bronze = tokens["--light-bronze"]

# Derived neutrals
ink = tokens["--ink"]
ink_muted = tokens["--ink-muted"]
line_strong = tokens["--line-strong"]
bronze_dark = tokens["--bronze-dark"]

# Status colours
confirmed_bg = tokens["--status-confirmed-bg"]
confirmed_text = tokens["--status-confirmed-text"]
confirmed_border = tokens["--status-confirmed-border"]

unclear_bg = tokens["--status-unclear-bg"]
unclear_text = tokens["--status-unclear-text"]
unclear_border = tokens["--status-unclear-border"]

missing_bg = tokens["--status-missing-bg"]
missing_text = tokens["--status-missing-text"]
missing_border = tokens["--status-missing-border"]

needs_confirmation_bg = tokens["--status-needs-confirmation-bg"]
needs_confirmation_text = tokens["--status-needs-confirmation-text"]
needs_confirmation_border = tokens["--status-needs-confirmation-border"]

ai_bg = tokens["--status-ai-bg"]
ai_text = tokens["--status-ai-text"]
ai_border = tokens["--status-ai-border"]

# Highlight: rgba(212,163,115,.45) blended over cornsilk
lb_rgb = hex_to_rgb(light_bronze)
cs_rgb = hex_to_rgb(cornsilk)
highlight_r = int(lb_rgb[0] * 0.45 + cs_rgb[0] * 0.55)
highlight_g = int(lb_rgb[1] * 0.45 + cs_rgb[1] * 0.55)
highlight_b = int(lb_rgb[2] * 0.45 + cs_rgb[2] * 0.55)
highlight_blended = f"#{highlight_r:02x}{highlight_g:02x}{highlight_b:02x}"

print("=" * 60)
print("WCAG Contrast Check - BriefReady Design Tokens")
print("=" * 60)

all_pass = True

print("\n--- Text on backgrounds (4.5:1 required) ---")
all_pass &= check_pair("ink on cornsilk", ink, cornsilk)
all_pass &= check_pair("ink on beige", ink, beige)
all_pass &= check_pair("ink on tea-green", ink, tea_green)
all_pass &= check_pair("ink on papaya-whip", ink, papaya_whip)
all_pass &= check_pair("ink on light-bronze", ink, light_bronze)
all_pass &= check_pair("ink on bronze-dark (.btn-primary:hover)", ink, bronze_dark)
all_pass &= check_pair("ink-muted on cornsilk", ink_muted, cornsilk)
all_pass &= check_pair("ink-muted on beige", ink_muted, beige)
all_pass &= check_pair("ink-muted on papaya-whip", ink_muted, papaya_whip)

print("\n--- Interactive & component text pairs (4.5:1 required) ---")
all_pass &= check_pair(".filter-btn.active (ink on light-bronze)", ink, light_bronze)
all_pass &= check_pair(".filter-btn.active:hover (ink on bronze-dark)", ink, bronze_dark)
all_pass &= check_pair(".vague-explainer (ink on papaya-whip)", ink, papaya_whip)
all_pass &= check_pair(".vague-mark (status-unclear-text on status-unclear-bg)", unclear_text, unclear_bg)
all_pass &= check_pair(".offline-banner (status-unclear-text on status-unclear-bg)", unclear_text, unclear_bg)

print("\n--- Status pill text on own background (4.5:1 required) ---")
all_pass &= check_pair("Confirmed text on bg", confirmed_text, confirmed_bg)
all_pass &= check_pair("Unclear text on bg", unclear_text, unclear_bg)
all_pass &= check_pair("Missing text on bg", missing_text, missing_bg)
all_pass &= check_pair("Needs confirmation text on bg", needs_confirmation_text, needs_confirmation_bg)
all_pass &= check_pair("AI-suggested text on bg", ai_text, ai_bg)

print("\n--- Ink on highlight mark over cornsilk (4.5:1 required) ---")
all_pass &= check_pair("ink on highlight (blended)", ink, highlight_blended)

print("\n--- Control & badge borders on cornsilk (3:1 required) ---")
all_pass &= check_pair("line-strong on cornsilk", line_strong, cornsilk, min_ratio=3.0)
all_pass &= check_pair("status-confirmed-border on cornsilk", confirmed_border, cornsilk, min_ratio=3.0)
all_pass &= check_pair("status-unclear-border on cornsilk", unclear_border, cornsilk, min_ratio=3.0)
all_pass &= check_pair("status-missing-border on cornsilk", missing_border, cornsilk, min_ratio=3.0)
all_pass &= check_pair("status-needs-confirmation-border on cornsilk", needs_confirmation_border, cornsilk, min_ratio=3.0)
all_pass &= check_pair("status-ai-border on cornsilk", ai_border, cornsilk, min_ratio=3.0)

print("\n--- Borders on papaya-whip (3:1 required) ---")
all_pass &= check_pair("line-strong on papaya-whip", line_strong, papaya_whip, min_ratio=3.0)
all_pass &= check_pair("status-unclear-border on papaya-whip", unclear_border, papaya_whip, min_ratio=3.0)
all_pass &= check_pair("status-missing-border on papaya-whip", missing_border, papaya_whip, min_ratio=3.0)

print("\n" + "=" * 60)
if all_pass:
    print("ALL CHECKS PASSED")
else:
    print("SOME CHECKS FAILED")
print("=" * 60)

exit(0 if all_pass else 1)
