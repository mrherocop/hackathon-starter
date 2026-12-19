"""
Zero-dependency pure-Python PDF 1.4 generator for BriefReady contract briefs.

Generates clean, multi-page, print-ready Statement of Work / Project Brief PDFs
using standard PDF Type1 fonts (Helvetica, Helvetica-Bold, Helvetica-Oblique).
"""

from __future__ import annotations

import textwrap
from datetime import datetime, timezone
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from backend.app.contracts import Version


# US Letter dimensions in points (72 pt = 1 inch)
PAGE_WIDTH = 612
PAGE_HEIGHT = 792
MARGIN_LEFT = 48
MARGIN_RIGHT = 48
MARGIN_TOP = 54
MARGIN_BOTTOM = 54
CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT


def _pdf_escape(text: str) -> str:
    """Escape text for a PDF literal string in WinAnsi/Latin-1 range."""
    # Replace common Unicode punctuation with clean ASCII equivalents
    replacements = {
        "\u2014": "--",   # em dash
        "\u2013": "-",    # en dash
        "\u2018": "'",    # left single quote
        "\u2019": "'",    # right single quote
        "\u201c": '"',    # left double quote
        "\u201d": '"',    # right double quote
        "\u2026": "...",  # ellipsis
        "\u20b9": "INR ", # rupee sign
        "\u20ac": "EUR ", # euro sign
        "\u00a3": "GBP ", # pound sign
        "\u2713": "[x]",  # checkmark
        "\u2192": "->",   # right arrow
        "\u00b7": "-",    # middle dot
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    # Keep safe ASCII printable chars
    cleaned = "".join(ch if 32 <= ord(ch) <= 126 else " " for ch in text)
    return cleaned.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _wrap(text: str, width_chars: int) -> list[str]:
    if not text:
        return [""]
    lines: list[str] = []
    for para in text.splitlines() or [""]:
        wrapped = textwrap.wrap(para, width=width_chars, break_long_words=True, break_on_hyphens=True)
        lines.extend(wrapped if wrapped else [""])
    return lines


class _PDFBuilder:
    """Minimal multi-page PDF writer with drawing primitives."""

    def __init__(self) -> None:
        self.pages: list[list[str]] = []
        self._start_page()
        self.y = PAGE_HEIGHT - MARGIN_TOP

    def _start_page(self) -> None:
        self.pages.append([])
        self.y = PAGE_HEIGHT - MARGIN_TOP

    @property
    def cur(self) -> list[str]:
        return self.pages[-1]

    def ensure_space(self, needed: float) -> None:
        if self.y - needed < MARGIN_BOTTOM:
            self._start_page()

    def rect(self, x: float, y: float, w: float, h: float, fill: tuple[float, float, float] | None = None, stroke: tuple[float, float, float] | None = None, line_width: float = 0.75) -> None:
        cmds = ["q"]
        if fill:
            cmds.append(f"{fill[0]:.3f} {fill[1]:.3f} {fill[2]:.3f} rg")
        if stroke:
            cmds.append(f"{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG {line_width:.2f} w")
        cmds.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re")
        if fill and stroke:
            cmds.append("B")
        elif fill:
            cmds.append("f")
        elif stroke:
            cmds.append("S")
        cmds.append("Q")
        self.cur.append(" ".join(cmds))

    def line(self, x1: float, y1: float, x2: float, y2: float, color: tuple[float, float, float] = (0.49, 0.54, 0.35), width: float = 0.75) -> None:
        self.cur.append(f"q {color[0]:.3f} {color[1]:.3f} {color[2]:.3f} RG {width:.2f} w {x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S Q")

    def text(self, x: float, y: float, value: str, font: str = "F1", size: float = 10, color: tuple[float, float, float] = (0.17, 0.20, 0.13)) -> None:
        esc = _pdf_escape(value)
        self.cur.append(
            f"BT {color[0]:.3f} {color[1]:.3f} {color[2]:.3f} rg /{font} {size:.1f} Tf "
            f"1 0 0 1 {x:.2f} {y:.2f} Tm ({esc}) Tj ET"
        )

    def build_bytes(self) -> bytes:
        objects: list[bytes] = []

        def add_obj(body: str | bytes) -> int:
            raw = body.encode("latin-1") if isinstance(body, str) else body
            objects.append(raw)
            return len(objects)

        # Font objects
        f1 = add_obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        f2 = add_obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
        f3 = add_obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>")

        pages_id_placeholder = add_obj("")  # replaced below
        page_ids: list[int] = []

        total_pages = len(self.pages)
        for idx, cmds in enumerate(self.pages, start=1):
            # Footer page number
            footer_cmds = list(cmds)
            footer_y = 28
            footer_cmds.append(
                f"q 0.80 0.84 0.68 RG 0.5 w {MARGIN_LEFT:.2f} {footer_y + 12:.2f} m "
                f"{PAGE_WIDTH - MARGIN_RIGHT:.2f} {footer_y + 12:.2f} l S Q"
            )
            footer_cmds.append(
                f"BT 0.36 0.40 0.28 rg /F1 8 Tf 1 0 0 1 {MARGIN_LEFT:.2f} {footer_y:.2f} Tm "
                f"(Generated by BriefReady - Statement of Work / Project Brief Draft) Tj ET"
            )
            footer_cmds.append(
                f"BT 0.36 0.40 0.28 rg /F1 8 Tf 1 0 0 1 {PAGE_WIDTH - MARGIN_RIGHT - 56:.2f} {footer_y:.2f} Tm "
                f"(Page {idx} of {total_pages}) Tj ET"
            )

            stream_data = "\n".join(footer_cmds).encode("latin-1")
            content_id = add_obj(
                f"<< /Length {len(stream_data)} >>\nstream\n".encode("latin-1")
                + stream_data
                + b"\nendstream"
            )
            page_id = add_obj(
                f"<< /Type /Page /Parent {pages_id_placeholder} 0 R "
                f"/MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
                f"/Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R /F3 {f3} 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            )
            page_ids.append(page_id)

        kids = " ".join(f"{pid} 0 R" for pid in page_ids)
        objects[pages_id_placeholder - 1] = (
            f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>"
        ).encode("latin-1")

        catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_id_placeholder} 0 R >>")

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: list[int] = [0]
        for i, obj in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f"{i} 0 obj\n".encode("latin-1"))
            out.extend(obj)
            out.extend(b"\nendobj\n")

        xref_offset = len(out)
        out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

        out.extend(
            (
                f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\n"
                f"startxref\n{xref_offset}\n%%EOF\n"
            ).encode("latin-1")
        )
        return bytes(out)


# Palette (matches BriefReady earth-tone theme)
INK = (0.17, 0.20, 0.13)
MUTED = (0.36, 0.40, 0.28)
TEA_GREEN = (0.80, 0.84, 0.68)
BEIGE = (0.91, 0.93, 0.79)
PAPAYA = (0.98, 0.93, 0.80)
BRONZE = (0.83, 0.64, 0.45)
BORDER = (0.72, 0.76, 0.59)
CONFIRMED_BG = (0.86, 0.90, 0.76)
UNCLEAR_BG = (0.98, 0.93, 0.80)
MISSING_BG = (0.95, 0.83, 0.77)


def generate_contract_pdf(version: "Version", include_checklist: bool = True) -> bytes:
    """Generate a real contract-ready PDF brief from a Version object."""
    pdf = _PDFBuilder()

    created_date = (
        version.version_meta.created_at[:10]
        if version.version_meta and version.version_meta.created_at
        else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    )
    label = (version.version_meta.label if version.version_meta else None) or "Final Project Brief"
    version_id = version.version_id or "draft"
    domains = ", ".join(version.detected_domains) if version.detected_domains else "General"

    # --- Header Banner ---
    banner_h = 68
    pdf.rect(MARGIN_LEFT, pdf.y - banner_h, CONTENT_WIDTH, banner_h, fill=INK)
    pdf.text(MARGIN_LEFT + 18, pdf.y - 28, "PROJECT BRIEF & SCOPE SUMMARY", font="F2", size=16, color=(0.996, 0.98, 0.88))
    pdf.text(MARGIN_LEFT + 18, pdf.y - 47, f"BriefReady  |  {label}  |  Date: {created_date}  |  Ref: {version_id}", font="F1", size=9, color=TEA_GREEN)
    pdf.y -= banner_h + 18

    # Intro bar
    pdf.rect(MARGIN_LEFT, pdf.y - 34, CONTENT_WIDTH, 34, fill=PAPAYA, stroke=BORDER, line_width=0.6)
    pdf.text(MARGIN_LEFT + 12, pdf.y - 14, f"Detected Project Type: {domains}", font="F2", size=9, color=INK)
    pdf.text(MARGIN_LEFT + 12, pdf.y - 26, "Draft scope summary for clarification only (not a legal contract). Unconfirmed items are excluded until agreed.", font="F3", size=8.3, color=MUTED)
    pdf.y -= 50

    # Group brief fields by status
    fields = version.brief.fields or []
    confirmed = [f for f in fields if f.status == "Confirmed"]
    unclear = [f for f in fields if f.status == "Unclear"]
    needs_conf = [f for f in fields if f.status == "Needs confirmation"]
    missing = [f for f in fields if f.status == "Missing"]

    # Summary strip
    strip_h = 26
    pdf.rect(MARGIN_LEFT, pdf.y - strip_h, CONTENT_WIDTH, strip_h, fill=BEIGE, stroke=BORDER, line_width=0.6)
    summary_text = (
        f"Confirmed: {len(confirmed)}    |    Needs confirmation: {len(needs_conf) + len(version.hidden_scope)}    |    "
        f"Unclear: {len(unclear)}    |    Missing: {len(missing)}"
    )
    pdf.text(MARGIN_LEFT + 12, pdf.y - 17, summary_text, font="F2", size=9.5, color=INK)
    pdf.y -= strip_h + 18

    def draw_section_table(title: str, rows: list[tuple[str, str, str]], header_fill: tuple[float, float, float]) -> None:
        if not rows:
            return
        pdf.ensure_space(46)
        pdf.text(MARGIN_LEFT, pdf.y - 11, title.upper(), font="F2", size=10.5, color=INK)
        pdf.y -= 18

        col_label = 140
        col_status = 104
        col_value = CONTENT_WIDTH - col_label - col_status

        # Table header
        th_h = 20
        pdf.rect(MARGIN_LEFT, pdf.y - th_h, CONTENT_WIDTH, th_h, fill=header_fill, stroke=BORDER, line_width=0.6)
        pdf.text(MARGIN_LEFT + 8, pdf.y - 13, "Item", font="F2", size=8.5, color=INK)
        pdf.text(MARGIN_LEFT + col_label + 8, pdf.y - 13, "Agreed / Current Value", font="F2", size=8.5, color=INK)
        pdf.text(MARGIN_LEFT + col_label + col_value + 8, pdf.y - 13, "Status", font="F2", size=8.5, color=INK)
        pdf.y -= th_h

        for idx, (lbl, val, status_txt) in enumerate(rows):
            wrapped_val = _wrap(val or "To be confirmed", 46)
            wrapped_lbl = _wrap(lbl, 24)
            n_lines = max(len(wrapped_val), len(wrapped_lbl), 1)
            row_h = max(20, 9 + n_lines * 12)
            pdf.ensure_space(row_h + 4)

            row_fill = (1.0, 1.0, 1.0) if idx % 2 == 0 else (0.97, 0.96, 0.91)
            pdf.rect(MARGIN_LEFT, pdf.y - row_h, CONTENT_WIDTH, row_h, fill=row_fill, stroke=BORDER, line_width=0.4)

            for i, ln in enumerate(wrapped_lbl):
                pdf.text(MARGIN_LEFT + 8, pdf.y - 13 - i * 12, ln, font="F2", size=8.5, color=INK)
            for i, ln in enumerate(wrapped_val):
                pdf.text(MARGIN_LEFT + col_label + 8, pdf.y - 13 - i * 12, ln, font="F1", size=8.5, color=INK)
            pdf.text(MARGIN_LEFT + col_label + col_value + 8, pdf.y - 13, status_txt, font="F2", size=8, color=MUTED)
            pdf.y -= row_h

        pdf.y -= 14

    draw_section_table(
        "1. Confirmed Scope",
        [(f.label, f.value, f.status) for f in confirmed],
        CONFIRMED_BG,
    )
    draw_section_table(
        "2. Needs Confirmation & Implied Scope",
        [(f.label, f.value, f.status) for f in (needs_conf + unclear)]
        + [
            (
                hs.trigger_span.text if getattr(hs, "trigger_span", None) else "Hidden scope",
                ", ".join(hs.implications) if hs.implications else hs.question,
                "Needs confirmation",
            )
            for hs in (version.hidden_scope or [])
        ],
        UNCLEAR_BG,
    )
    draw_section_table(
        "3. Missing / To Be Confirmed",
        [(f.label, f.value, f.status) for f in missing],
        MISSING_BG,
    )

    # Checklist
    if include_checklist and version.brief.checklist:
        pdf.ensure_space(40)
        pdf.text(MARGIN_LEFT, pdf.y - 11, "4. CONFIRMED CHECKLIST", font="F2", size=10.5, color=INK)
        pdf.y -= 20
        for item in version.brief.checklist:
            for ln in _wrap(f"[x]  {item}", 86):
                pdf.ensure_space(15)
                pdf.text(MARGIN_LEFT + 10, pdf.y - 10, ln, font="F1", size=9, color=INK)
                pdf.y -= 13
        pdf.y -= 10

    # Terms & Assumptions
    pdf.ensure_space(80)
    pdf.text(MARGIN_LEFT, pdf.y - 11, "5. TERMS & SCOPE BOUNDARIES", font="F2", size=10.5, color=INK)
    pdf.y -= 20
    terms = [
        "1. Only items listed under Confirmed Scope are included in the agreed quote and timeline.",
        "2. Any item marked Unclear, Missing, or Needs confirmation requires written approval before work begins.",
        "3. Additional features or revision rounds beyond the agreed scope will be quoted separately.",
    ]
    for t in terms:
        for ln in _wrap(t, 88):
            pdf.ensure_space(14)
            pdf.text(MARGIN_LEFT + 8, pdf.y - 10, ln, font="F1", size=8.8, color=MUTED)
            pdf.y -= 13
    pdf.y -= 18

    # Signature Block
    pdf.ensure_space(110)
    pdf.text(MARGIN_LEFT, pdf.y - 11, "6. SCOPE CONFIRMATION & SIGN-OFF", font="F2", size=10.5, color=INK)
    pdf.y -= 26

    box_w = (CONTENT_WIDTH - 24) / 2
    box_h = 74
    for i, party in enumerate(("CLIENT", "FREELANCER / AGENCY")):
        bx = MARGIN_LEFT + i * (box_w + 24)
        pdf.rect(bx, pdf.y - box_h, box_w, box_h, fill=PAPAYA, stroke=BORDER, line_width=0.6)
        pdf.text(bx + 12, pdf.y - 16, party, font="F2", size=9, color=INK)
        pdf.line(bx + 12, pdf.y - 44, bx + box_w - 12, pdf.y - 44, color=MUTED, width=0.6)
        pdf.text(bx + 12, pdf.y - 54, "Signature & Name", font="F1", size=7.5, color=MUTED)
        pdf.line(bx + 12, pdf.y - 66, bx + 110, pdf.y - 66, color=MUTED, width=0.5)
        pdf.text(bx + 118, pdf.y - 66, "Date", font="F1", size=7.5, color=MUTED)

    return pdf.build_bytes()
