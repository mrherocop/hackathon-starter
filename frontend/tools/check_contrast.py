#!/usr/bin/env python3
"""
WCAG Contrast Checker for BriefReady design tokens.
Stdlib only - no external dependencies.
"""

def hex_to_rgb(hex_color):
    """Convert hex color to RGB tuple (0-255)."""
    hex_color = hex_color.lstrip('#')
    if len(hex_color) == 3:
        hex_color = ''.join([c*2 for c in hex_color])
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))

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

# Brand palette
tea_green = "#ccd5ae"
beige = "#e9edc9"
cornsilk = "#fefae0"
papaya_whip = "#faedcd"
light_bronze = "#d4a373"

# Derived neutrals
ink = "#2b3320"
ink_muted = "#5b6648"
line = "#ccd5ae"
line_strong = "#7d8a5a"
bronze_dark = "#b9854f"

# Status colours
confirmed_bg = "#ccd5ae"
confirmed_text = "#1f3a12"
confirmed_border = "#7d8a5a"

unclear_bg = "#faedcd"
unclear_text = "#6b4413"
unclear_border = "#d4a373"

missing_bg = "#f2d3c4"
missing_text = "#7a2a14"
missing_border = "#c98a73"

needs_confirmation_bg = "#d9e0e6"
needs_confirmation_text = "#2c4256"
needs_confirmation_border = "#8ea1b3"

ai_bg = "#e6dcec"
ai_text = "#4a2f5c"
ai_border = "#a68db5"

# Highlight
highlight_bg = "rgba(212,163,115,.45)"  # We'll check with solid approx
# For RGBA with 0.45 opacity on cornsilk, compute blended color
# cornsilk = #fefae0 (254, 250, 224)
# bronze = #d4a373 (212, 163, 115)
# blended = bronze * 0.45 + cornsilk * 0.55
highlight_r = int(212 * 0.45 + 254 * 0.55)
highlight_g = int(163 * 0.45 + 250 * 0.55)
highlight_b = int(115 * 0.45 + 224 * 0.55)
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
all_pass &= check_pair("ink-muted on cornsilk", ink_muted, cornsilk)
all_pass &= check_pair("ink-muted on beige", ink_muted, beige)
all_pass &= check_pair("ink-muted on papaya-whip", ink_muted, papaya_whip)

print("\n--- Status pill text on own background (4.5:1 required) ---")
all_pass &= check_pair("Confirmed text on bg", confirmed_text, confirmed_bg)
all_pass &= check_pair("Unclear text on bg", unclear_text, unclear_bg)
all_pass &= check_pair("Missing text on bg", missing_text, missing_bg)
all_pass &= check_pair("Needs confirmation text on bg", needs_confirmation_text, needs_confirmation_bg)
all_pass &= check_pair("AI-suggested text on bg", ai_text, ai_bg)

print("\n--- Ink on highlight mark over cornsilk (4.5:1 required) ---")
all_pass &= check_pair("ink on highlight (blended)", ink, highlight_blended)

print("\n--- Border contrast on inputs/buttons (3:1 required) ---")
all_pass &= check_pair("line-strong on cornsilk", line_strong, cornsilk, min_ratio=3.0)

print("\n" + "=" * 60)
if all_pass:
    print("ALL CHECKS PASSED")
else:
    print("SOME CHECKS FAILED")
print("=" * 60)

exit(0 if all_pass else 1)