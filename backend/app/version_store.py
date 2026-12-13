"""
Version Store for BriefReady Round 2.

In-memory version storage with optional file persistence.
In production, this would use a database.
"""

import base64
import json
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

from backend.app.contracts import (
    Version,
    VersionMeta,
    VersionListResponse,
    DiffRequest,
    DiffResponse,
    FieldDiff,
    ExportRequest,
    ExportResponse,
    ShareRequest,
    ShareResponse,
    EvidenceItem,
    Question,
    Status,
    Redaction,
)


# In-memory store: session_id -> {version_id: Version}
_version_store: dict[str, dict[str, Version]] = {}

# Share store: share_id -> {version_id, session_id, expires_at, allow_comments}
_share_store: dict[str, dict] = {}

# Persistence files
STORE_PATH = Path(__file__).parent.parent.parent / "data" / "versions.json"
SHARE_PATH = Path(__file__).parent.parent.parent / "data" / "shares.json"
STORE_PATH.parent.mkdir(parents=True, exist_ok=True)


def _load_store() -> None:
    """Load versions and shares from disk."""
    global _version_store, _share_store
    if STORE_PATH.exists():
        try:
            with open(STORE_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                _version_store = data
        except Exception:
            _version_store = {}
    if SHARE_PATH.exists():
        try:
            with open(SHARE_PATH, "r", encoding="utf-8") as f:
                _share_store = json.load(f)
        except Exception:
            _share_store = {}


def _save_store() -> None:
    """Save versions to disk."""
    try:
        with open(STORE_PATH, "w", encoding="utf-8") as f:
            json.dump(_version_store, f, default=str, indent=2)
    except Exception:
        pass  # Silently fail in production


def _save_shares() -> None:
    """Save shares to disk."""
    try:
        with open(SHARE_PATH, "w", encoding="utf-8") as f:
            json.dump(_share_store, f, default=str, indent=2)
    except Exception:
        pass


# Load on import
_load_store()


def _generate_version_id() -> str:
    """Generate a unique version ID."""
    return f"v_{uuid.uuid4().hex[:12]}"


def _generate_share_id() -> str:
    """Generate a unique share ID."""
    return f"s_{uuid.uuid4().hex[:10]}"


def _now_iso() -> str:
    """Current timestamp in ISO format."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def save_version(
    session_id: str,
    version: Version,
    label: Optional[str] = None,
    source: Literal["manual", "auto_merge", "ai_enhanced"] = "manual",
) -> Version:
    """Save a version for a session."""
    if session_id not in _version_store:
        _version_store[session_id] = {}

    version_id = _generate_version_id()
    version.version_id = version_id
    version.session_id = session_id

    # Count stats
    confirmed_count = sum(1 for p in version.points if p.verification_status == "Confirmed")

    version.version_meta = VersionMeta(
        created_at=_now_iso(),
        label=label,
        source=source,
        points_count=len(version.points),
        confirmed_count=confirmed_count,
        questions_count=len(version.questions),
    )

    _version_store[session_id][version_id] = version
    _save_store()
    return version


def get_version(session_id: str, version_id: str) -> Optional[Version]:
    """Get a specific version."""
    return _version_store.get(session_id, {}).get(version_id)


def list_versions(session_id: str) -> VersionListResponse:
    """List all versions for a session."""
    versions = list(_version_store.get(session_id, {}).values())
    # Sort by created_at descending
    versions.sort(key=lambda v: v.version_meta.created_at, reverse=True)

    # Determine current version (latest)
    current_version_id = versions[0].version_id if versions else None

    return VersionListResponse(
        session_id=session_id,
        versions=versions,
        current_version_id=current_version_id,
    )


def compute_diff(req: DiffRequest) -> DiffResponse:
    """Compute diff between two versions."""
    from_version = get_version(req.session_id, req.from_version_id)
    to_version = get_version(req.session_id, req.to_version_id)

    if not from_version or not to_version:
        raise ValueError("One or both versions not found")

    # Diff brief fields
    from_fields = {f.decision_id: f for f in from_version.brief.fields}
    to_fields = {f.decision_id: f for f in to_version.brief.fields}
    all_decision_ids = set(from_fields.keys()) | set(to_fields.keys())

    field_diffs = []
    for decision_id in sorted(all_decision_ids):
        from_field = from_fields.get(decision_id)
        to_field = to_fields.get(decision_id)

        if from_field and to_field:
            old_value = from_field.value
            new_value = to_field.value
            old_status = from_field.status
            new_status = to_field.status

            if old_value != new_value or old_status != new_status:
                change_type = "modified"
            else:
                change_type = "unchanged"
        elif to_field and not from_field:
            old_value = None
            new_value = to_field.value
            old_status = None
            new_status = to_field.status
            change_type = "added"
        else:
            old_value = from_field.value if from_field else None
            new_value = None
            old_status = from_field.status if from_field else None
            new_status = None
            change_type = "removed"

        label = to_field.label if to_field else (from_field.label if from_field else decision_id)
        field_diffs.append(FieldDiff(
            decision_id=decision_id,
            label=label,
            old_value=old_value,
            new_value=new_value,
            old_status=old_status,
            new_status=new_status,
            change_type=change_type,
        ))

    # Diff questions
    from_q_map = {q.decision_id: q for q in from_version.questions}
    to_q_map = {q.decision_id: q for q in to_version.questions}
    all_q_ids = set(from_q_map.keys()) | set(to_q_map.keys())

    added_questions = [to_q_map[qid] for qid in all_q_ids if qid in to_q_map and qid not in from_q_map]
    removed_questions = [from_q_map[qid] for qid in all_q_ids if qid in from_q_map and qid not in to_q_map]

    # Diff points
    from_p_map = {p.decision_id: p for p in from_version.points}
    to_p_map = {p.decision_id: p for p in to_version.points}
    all_p_ids = set(from_p_map.keys()) | set(to_p_map.keys())

    added_points = [to_p_map[pid] for pid in all_p_ids if pid in to_p_map and pid not in from_p_map]
    removed_points = [from_p_map[pid] for pid in all_p_ids if pid in from_p_map and pid not in to_p_map]

    # Build summary
    changes = []
    if added_questions:
        changes.append(f"{len(added_questions)} question(s) added")
    if removed_questions:
        changes.append(f"{len(removed_questions)} question(s) removed")
    if added_points:
        changes.append(f"{len(added_points)} point(s) added")
    if removed_points:
        changes.append(f"{len(removed_points)} point(s) removed")

    modified_fields = sum(1 for d in field_diffs if d.change_type == "modified")
    if modified_fields:
        changes.append(f"{modified_fields} field(s) modified")

    summary = "; ".join(changes) if changes else "No changes"

    return DiffResponse(
        from_version_id=req.from_version_id,
        to_version_id=req.to_version_id,
        field_diffs=field_diffs,
        added_questions=added_questions,
        removed_questions=removed_questions,
        added_points=added_points,
        removed_points=removed_points,
        summary=summary,
    )


def export_brief(req: ExportRequest) -> ExportResponse:
    """Export brief in specified format."""
    version = req.version
    brief = version.brief

    if req.format == "markdown":
        content = _export_markdown(version, req.include_checklist, req.include_changelog)
        content_type = "text/markdown"
        filename = f"brief-{version.version_id}.md"
    elif req.format == "html":
        content = _export_html(version, req.include_checklist)
        content_type = "text/html"
        filename = f"brief-{version.version_id}.html"
    elif req.format == "pdf":
        # Generate PDF using markdown content with simple HTML-to-PDF approach
        # In production, use a proper PDF library like weasyprint or reportlab
        html_content = _export_html(version, req.include_checklist)
        # Return base64-encoded HTML that frontend can print to PDF
        content = base64.b64encode(html_content.encode("utf-8")).decode("ascii")
        content_type = "application/pdf"
        filename = f"brief-{version.version_id}.pdf"
    else:
        content = _export_markdown(version, req.include_checklist, req.include_changelog)
        content_type = "text/markdown"
        filename = f"brief-{version.version_id}.md"

    return ExportResponse(
        content=content,
        filename=filename,
        content_type=content_type,
    )


def _export_markdown(version: Version, include_checklist: bool, include_changelog: bool) -> str:
    """Export brief as Markdown."""
    brief = version.brief

    lines = [
        "# Project Brief",
        "",
        "> Draft. Items marked To be confirmed were not stated by the client.",
        f"*Generated: {version.version_meta.created_at[:10]}*",
        f"*Version: {version.version_id}*",
        f"*Label: {version.version_meta.label or 'Untitled'}*",
        "",
    ]

    for field in brief.fields:
        lines.append(f"- **{field.label}:** {field.value} ({field.status})")

    if include_checklist:
        lines.append("")
        lines.append("## Confirmed Checklist")
        if brief.checklist:
            for item in brief.checklist:
                lines.append(f"- [x] {item}")
        else:
            lines.append("- No confirmed items yet")

    if include_changelog and version.meta.warnings:
        lines.append("")
        lines.append("## Warnings")
        for warning in version.meta.warnings:
            lines.append(f"- {warning}")

    lines.append("")
    lines.append("---")
    lines.append("*Generated by BriefReady*")

    return "\n".join(lines)


def _export_html(version: Version, include_checklist: bool) -> str:
    """Export brief as HTML."""
    brief = version.brief

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Project Brief - {version.version_id}</title>
    <style>
        body {{ font-family: system-ui, sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; }}
        h1 {{ color: #2b3320; border-bottom: 2px solid #ccd5ae; padding-bottom: 0.5rem; }}
        h2 {{ color: #5b6648; margin-top: 2rem; }}
        .meta {{ color: #5b6648; font-size: 0.9rem; margin-bottom: 1.5rem; }}
        .meta span {{ margin-right: 1rem; }}
        ul {{ padding-left: 1.5rem; }}
        li {{ margin: 0.5rem 0; }}
        .status-confirmed {{ color: #1f3a12; }}
        .status-unclear {{ color: #6b4413; }}
        .status-missing {{ color: #7a2a14; }}
        .status-needs-confirmation {{ color: #2c4256; }}
        table {{ width: 100%; border-collapse: collapse; margin: 1rem 0; }}
        th, td {{ padding: 0.5rem; border: 1px solid #ccd5ae; text-align: left; }}
        th {{ background: #fefae0; }}
        .checklist {{ list-style: none; padding: 0; }}
        .checklist li::before {{ content: "✓ "; color: #1f3a12; }}
    </style>
</head>
<body>
    <h1>Project Brief</h1>
    <div class="meta">
        <span>Generated: {version.version_meta.created_at[:10]}</span>
        <span>Version: {version.version_id}</span>
        <span>Label: {version.version_meta.label or 'Untitled'}</span>
    </div>
    <p><em>Draft. Items marked To be confirmed were not stated by the client.</em></p>

    <table>
        <thead>
            <tr><th>Field</th><th>Value</th><th>Status</th></tr>
        </thead>
        <tbody>
"""

    for field in brief.fields:
        status_class = f"status-{field.status.lower().replace(' ', '-')}"
        html += f"""            <tr>
                <td><strong>{field.label}</strong></td>
                <td>{field.value}</td>
                <td class="{status_class}">{field.status}</td>
            </tr>
"""

    html += """        </tbody>
    </table>
"""

    if include_checklist:
        html += """    <h2>Confirmed Checklist</h2>
    <ul class="checklist">
"""
        if brief.checklist:
            for item in brief.checklist:
                html += f"        <li>{item}</li>\n"
        else:
            html += "        <li>No confirmed items yet</li>\n"

        html += """    </ul>
"""

    html += """    <hr>
    <p><em>Generated by BriefReady</em></p>
</body>
</html>"""

    return html


def create_share_link(req: ShareRequest) -> ShareResponse:
    """Create a shareable link for a version."""
    share_id = _generate_share_id()
    expires_at = (datetime.now(timezone.utc) + timedelta(days=req.expires_in_days)).isoformat().replace("+00:00", "Z")

    # Store share mapping with expiry
    _share_store[share_id] = {
        "version_id": req.version.version_id,
        "session_id": req.version.session_id,
        "expires_at": expires_at,
        "allow_comments": req.allow_comments,
    }
    _save_shares()

    # Use relative URL - frontend will resolve to current origin
    url = f"/share/{share_id}"

    return ShareResponse(
        share_id=share_id,
        url=url,
        expires_at=expires_at,
    )