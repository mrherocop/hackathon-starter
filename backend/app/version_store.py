"""
Persistent Version & Share Store for BriefReady.

Stores PII-masked analysis snapshots only (never raw client requests).
Serializes with Pydantic model_dump() / model_validate() for clean JSON persistence.
"""

from __future__ import annotations

import html as html_lib
import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from backend.app.contracts import (
    DiffRequest,
    DiffResponse,
    FieldDiff,
    ShareRequest,
    ShareResponse,
    Version,
    VersionListResponse,
    VersionMeta,
)

# In-memory stores
_version_store: dict[str, dict[str, Version]] = {}
_share_store: dict[str, dict] = {}

STORE_PATH = Path(__file__).parent.parent.parent / "data" / "versions.json"
SHARE_PATH = Path(__file__).parent.parent.parent / "data" / "shares.json"
STORE_PATH.parent.mkdir(parents=True, exist_ok=True)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _generate_version_id() -> str:
    return f"v_{uuid.uuid4().hex[:12]}"


def _generate_share_id() -> str:
    return f"s_{uuid.uuid4().hex[:10]}"


def _load_store() -> None:
    """Load versions and shares from disk, reconstructing Version models safely."""
    global _version_store, _share_store
    if STORE_PATH.exists():
        try:
            data = json.loads(STORE_PATH.read_text(encoding="utf-8"))
            loaded: dict[str, dict[str, Version]] = {}
            if isinstance(data, dict):
                for sid, versions in data.items():
                    if not isinstance(versions, dict):
                        continue
                    loaded[sid] = {}
                    for vid, vdata in versions.items():
                        if isinstance(vdata, dict):
                            loaded[sid][vid] = Version.model_validate(vdata)
            _version_store = loaded
        except Exception:
            _version_store = {}
    if SHARE_PATH.exists():
        try:
            data = json.loads(SHARE_PATH.read_text(encoding="utf-8"))
            _share_store = data if isinstance(data, dict) else {}
        except Exception:
            _share_store = {}


def _save_store() -> None:
    """Persist versions as valid JSON dicts."""
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    serializable = {
        sid: {
            vid: (v.model_dump() if isinstance(v, Version) else v)
            for vid, v in versions.items()
        }
        for sid, versions in _version_store.items()
    }
    STORE_PATH.write_text(json.dumps(serializable, indent=2), encoding="utf-8")


def _save_shares() -> None:
    """Persist share links as valid JSON."""
    SHARE_PATH.parent.mkdir(parents=True, exist_ok=True)
    SHARE_PATH.write_text(json.dumps(_share_store, indent=2), encoding="utf-8")


_load_store()


def save_version(
    session_id: str,
    version: Version,
    label: Optional[str] = None,
    source: Literal["manual", "auto_merge", "ai_enhanced"] = "manual",
) -> Version:
    if session_id not in _version_store:
        _version_store[session_id] = {}

    version_id = _generate_version_id()
    version.version_id = version_id
    version.session_id = session_id

    confirmed_count = sum(1 for f in (version.brief.fields or []) if f.status == "Confirmed")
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
    return _version_store.get(session_id, {}).get(version_id)


def list_versions(session_id: str) -> VersionListResponse:
    versions = list(_version_store.get(session_id, {}).values())
    versions.sort(
        key=lambda v: v.version_meta.created_at if v.version_meta else "",
        reverse=True,
    )
    current_version_id = versions[0].version_id if versions else None
    return VersionListResponse(
        session_id=session_id,
        versions=versions,
        current_version_id=current_version_id,
    )


def delete_version(session_id: str, version_id: str) -> bool:
    session_versions = _version_store.get(session_id)
    if session_versions and version_id in session_versions:
        del session_versions[version_id]
        _save_store()
        return True
    return False


def compute_diff(req: DiffRequest) -> DiffResponse:
    from_v = get_version(req.session_id, req.from_version_id)
    to_v = get_version(req.session_id, req.to_version_id)
    if not from_v or not to_v:
        raise ValueError("One or both versions not found")

    from_fields = {f.decision_id: f for f in (from_v.brief.fields or [])}
    to_fields = {f.decision_id: f for f in (to_v.brief.fields or [])}
    all_ids = sorted(set(from_fields.keys()) | set(to_fields.keys()))

    field_diffs: list[FieldDiff] = []
    for did in all_ids:
        old_f = from_fields.get(did)
        new_f = to_fields.get(did)
        if old_f is None and new_f is not None:
            field_diffs.append(FieldDiff(
                decision_id=did,
                label=new_f.label,
                new_value=new_f.value,
                new_status=new_f.status,
                change_type="added",
            ))
        elif new_f is None and old_f is not None:
            field_diffs.append(FieldDiff(
                decision_id=did,
                label=old_f.label,
                old_value=old_f.value,
                old_status=old_f.status,
                change_type="removed",
            ))
        elif old_f is not None and new_f is not None:
            changed = (old_f.value != new_f.value) or (old_f.status != new_f.status)
            field_diffs.append(FieldDiff(
                decision_id=did,
                label=new_f.label,
                old_value=old_f.value,
                new_value=new_f.value,
                old_status=old_f.status,
                new_status=new_f.status,
                change_type="modified" if changed else "unchanged",
            ))

    from_q = {q.decision_id: q for q in from_v.questions}
    to_q = {q.decision_id: q for q in to_v.questions}
    added_q = [to_q[qid] for qid in to_q if qid not in from_q]
    removed_q = [from_q[qid] for qid in from_q if qid not in to_q]

    from_p = {p.decision_id: p for p in from_v.points}
    to_p = {p.decision_id: p for p in to_v.points}
    added_p = [to_p[pid] for pid in to_p if pid not in from_p]
    removed_p = [from_p[pid] for pid in from_p if pid not in to_p]

    parts = []
    mod_count = sum(1 for d in field_diffs if d.change_type == "modified")
    add_count = sum(1 for d in field_diffs if d.change_type == "added")
    rem_count = sum(1 for d in field_diffs if d.change_type == "removed")
    if mod_count:
        parts.append(f"{mod_count} field(s) modified")
    if add_count:
        parts.append(f"{add_count} field(s) added")
    if rem_count:
        parts.append(f"{rem_count} field(s) removed")
    if added_q:
        parts.append(f"{len(added_q)} question(s) added")
    if removed_q:
        parts.append(f"{len(removed_q)} question(s) resolved")

    return DiffResponse(
        from_version_id=req.from_version_id,
        to_version_id=req.to_version_id,
        field_diffs=field_diffs,
        added_questions=added_q,
        removed_questions=removed_q,
        added_points=added_p,
        removed_points=removed_p,
        summary="; ".join(parts) if parts else "No changes between selected versions",
    )


def create_share_link(req: ShareRequest) -> ShareResponse:
    share_id = _generate_share_id()
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=req.expires_in_days)
    ).isoformat().replace("+00:00", "Z")

    _share_store[share_id] = {
        "version_id": req.version.version_id or "draft",
        "session_id": req.version.session_id,
        "expires_at": expires_at,
        "allow_comments": req.allow_comments,
        "snapshot": req.version.model_dump(),
    }
    _save_shares()

    return ShareResponse(
        share_id=share_id,
        url=f"/share/{share_id}",
        expires_at=expires_at,
    )


def get_shared_version(share_id: str) -> Optional[Version]:
    entry = _share_store.get(share_id)
    if not entry:
        return None
    expires_at = entry.get("expires_at")
    if expires_at:
        try:
            exp = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
            if datetime.now(timezone.utc) > exp:
                return None
        except ValueError:
            pass
    snapshot = entry.get("snapshot")
    if isinstance(snapshot, dict):
        return Version.model_validate(snapshot)
    sid = entry.get("session_id")
    vid = entry.get("version_id")
    if sid and vid:
        return get_version(sid, vid)
    return None


def render_shared_html(version: Version) -> str:
    """Render an HTML-escaped, read-only project brief page for clients."""
    brief = version.brief
    created_date = html_lib.escape(
        version.version_meta.created_at[:10]
        if version.version_meta and version.version_meta.created_at
        else _now_iso()[:10]
    )
    label = html_lib.escape(
        (version.version_meta.label if version.version_meta else None) or "Draft Project Brief"
    )
    version_id = html_lib.escape(version.version_id or "draft")
    domains = html_lib.escape(", ".join(version.detected_domains) if version.detected_domains else "General")

    rows_html = []
    for f in brief.fields or []:
        st_slug = html_lib.escape(f.status.lower().replace(" ", "-"))
        rows_html.append(
            f"<tr>"
            f"<td><strong>{html_lib.escape(f.label)}</strong></td>"
            f"<td>{html_lib.escape(f.value)}</td>"
            f"<td><span class='pill pill-{st_slug}'>{html_lib.escape(f.status)}</span></td>"
            f"</tr>"
        )

    checklist_html = ""
    if brief.checklist:
        items = "\n".join(f"<li>&#10003; {html_lib.escape(item)}</li>" for item in brief.checklist)
        checklist_html = f"<h2>Confirmed Checklist</h2><ul class='checklist'>{items}</ul>"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{label} — BriefReady</title>
    <style>
        body {{ font-family: system-ui, -apple-system, sans-serif; background: #e9edc9; color: #2b3320; margin: 0; padding: 2rem 1rem; line-height: 1.5; }}
        .card {{ max-width: 860px; margin: 0 auto; background: #fefae0; border: 1px solid #ccd5ae; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 16px rgba(43,51,32,0.08); }}
        h1 {{ margin: 0 0 0.5rem; font-size: 1.6rem; }}
        .meta {{ color: #5b6648; font-size: 0.9rem; margin-bottom: 1.25rem; display: flex; flex-wrap: wrap; gap: 1rem; }}
        .note {{ background: #faedcd; border: 1px solid #ccd5ae; border-radius: 8px; padding: 0.75rem 1rem; font-size: 0.875rem; color: #5b6648; margin-bottom: 1.5rem; }}
        table {{ width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; }}
        th, td {{ padding: 0.65rem 0.75rem; border: 1px solid #ccd5ae; text-align: left; vertical-align: top; }}
        th {{ background: #faedcd; font-size: 0.85rem; }}
        .pill {{ display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; }}
        .pill-confirmed {{ background: #ccd5ae; color: #1f3a12; }}
        .pill-unclear, .pill-needs-confirmation {{ background: #faedcd; color: #6b4413; }}
        .pill-missing {{ background: #f2d3c4; color: #7a2a14; }}
        .checklist {{ list-style: none; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }}
        .footer {{ margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #ccd5ae; font-size: 0.82rem; color: #5b6648; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; }}
        a {{ color: #2b3320; font-weight: 600; }}
    </style>
</head>
<body>
    <main class="card">
        <h1>{label}</h1>
        <div class="meta">
            <span>Date: {created_date}</span>
            <span>Ref: {version_id}</span>
            <span>Type: {domains}</span>
            <span>Read-only shared brief</span>
        </div>
        <div class="note">Draft scope summary for clarification only — not a legal contract. Items marked <strong>Missing</strong> or <strong>Needs confirmation</strong> are excluded until agreed.</div>
        <table>
            <thead><tr><th>Item</th><th>Value</th><th>Status</th></tr></thead>
            <tbody>{"".join(rows_html)}</tbody>
        </table>
        {checklist_html}
        <div class="footer">
            <span>Generated by BriefReady</span>
            <a href="/dashboard.html">Open BriefReady</a>
        </div>
    </main>
</body>
</html>"""
