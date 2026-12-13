from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

Status = Literal["Confirmed", "Unclear", "Missing", "Needs confirmation"]
Modality = Literal["required", "optional", "hypothetical", "ambiguous", "none"]
Source = Literal["original_request", "rules", "ai", "client_response", "user_edit", "reply"]
Priority = Literal["Blocking", "Important", "Nice to have"]


# --- Round 2: Versioning & Export Models ---

class VersionMeta(BaseModel):
    """Metadata for a saved version."""
    created_at: str
    label: Optional[str] = None          # e.g. "After client reply #2"
    source: Literal["manual", "auto_merge", "ai_enhanced"] = "manual"
    points_count: int
    confirmed_count: int
    questions_count: int


class Version(BaseModel):
    """A saved snapshot of an analysis."""
    version_id: str
    session_id: str
    masked_text: str
    redactions: list[Redaction]
    detected_domains: list[str]
    points: list[EvidenceItem]
    hidden_scope: list[HiddenScopeItem]
    questions: list[Question]
    brief: Brief
    meta: Meta
    version_meta: Optional[VersionMeta] = None


class VersionListResponse(BaseModel):
    """Response for listing versions."""
    session_id: str
    versions: list[Version]
    current_version_id: Optional[str] = None


class DiffRequest(BaseModel):
    """Request to diff two versions."""
    session_id: str
    from_version_id: str
    to_version_id: str


class FieldDiff(BaseModel):
    """Diff for a single brief field."""
    decision_id: str
    label: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    old_status: Optional[Status] = None
    new_status: Optional[Status] = None
    change_type: Literal["added", "removed", "modified", "unchanged"] = "unchanged"


class DiffResponse(BaseModel):
    """Response with diff between two versions."""
    from_version_id: str
    to_version_id: str
    field_diffs: list[FieldDiff]
    added_questions: list[Question]
    removed_questions: list[Question]
    added_points: list[EvidenceItem]
    removed_points: list[EvidenceItem]
    summary: str  # human-readable summary


class ExportRequest(BaseModel):
    """Request to export brief."""
    version: Version
    format: Literal["markdown", "pdf", "html"] = "markdown"
    include_checklist: bool = True
    include_changelog: bool = False


class ExportResponse(BaseModel):
    """Response with exported content."""
    content: str           # markdown/html content or base64 for PDF
    filename: str
    content_type: str


class ShareRequest(BaseModel):
    """Request to create a shareable link."""
    version: Version
    expires_in_days: int = 7
    allow_comments: bool = False


class ShareResponse(BaseModel):
    """Response with share link."""
    share_id: str
    url: str
    expires_at: str


class Span(BaseModel):
    text: str
    start: int
    end: int
    origin: Literal["request", "reply"] = "request"


class PreviousValue(BaseModel):
    value: Optional[str] = None
    status: Status
    source: Source
    modality: Modality = "none"
    timestamp: str


class EvidenceItem(BaseModel):
    decision_id: str                      # e.g. "core.deliverable", "web.page_count"
    exact_text_span: Optional[Span] = None  # None only when status == "Missing"
    extracted_value: Optional[str] = None
    negation_status: bool = False
    modality: Modality = "none"
    verification_status: Status
    confidence: float = 1.0
    source: Source = "rules"
    timestamp: str
    previous_values: list[PreviousValue] = []
    note: Optional[str] = None            # short reason shown in the UI


class Decision(BaseModel):                # one entry in the knowledge base
    id: str
    label: str
    tier: Literal["universal", "domain"]
    domain: Optional[str] = None          # "web", "ecommerce", "design", "writing"
    keywords: list[str]                   # words meaning "the request mentions this"
    question: str
    priority: Priority
    weight: int = Field(ge=1, le=10)
    activates_on: list[str] = []          # domain trigger words
    options: list[str] = []               # quick concrete answers for the UI


class VagueTerm(BaseModel):
    term: str
    kind: Literal["vague", "hedge"]
    decision_id: Optional[str] = None
    explanation: str
    options: list[str] = []


class HiddenTrigger(BaseModel):
    trigger: str
    implications: list[str]
    question: str
    domain: Optional[str] = None


class HiddenScopeItem(BaseModel):
    trigger_span: Span
    implications: list[str]
    status: Literal["Needs confirmation"] = "Needs confirmation"
    question: str


class Question(BaseModel):
    decision_id: str
    text: str
    priority: Priority
    reason: str                           # "Asked because ..." shown in the UI
    options: list[str] = []
    source: Literal["rules", "ai"] = "rules"


class AIEnhanceRequest(BaseModel):
    masked_text: str
    questions: list[Question]
    missing_decision_ids: list[str]
    tone: Literal["neutral", "friendly", "formal"] = "neutral"
    domain: Optional[str] = None


class AIEnhanceResponse(BaseModel):
    suggestions: list[EvidenceItem]
    model: str
    latency_ms: int
    truncated: bool = False


class BriefField(BaseModel):
    decision_id: str
    label: str
    value: str = "To be confirmed"
    status: Status = "Missing"


class Brief(BaseModel):
    fields: list[BriefField]
    checklist: list[str]                  # built from Confirmed items only


class Redaction(BaseModel):
    kind: str                             # email, phone, url, upi, handle, number
    placeholder: str                      # e.g. "[EMAIL_1]"
    start: int
    end: int                              # offsets in masked_text


class Meta(BaseModel):
    engine: Literal["rules", "rules+ai"] = "rules"
    warnings: list[str] = []
    ai_latency_ms: Optional[int] = None
    ai_model: Optional[str] = None


class AnalyseRequest(BaseModel):
    text: str = Field(max_length=5000)
    session_id: str
    domain: Optional[str] = None
    ai_opt_in: bool = False


class AnalyseResponse(BaseModel):
    masked_text: str
    redactions: list[Redaction]
    detected_domains: list[str]
    points: list[EvidenceItem]
    hidden_scope: list[HiddenScopeItem]
    questions: list[Question]
    brief: Brief
    meta: Meta


class ChangeLogEntry(BaseModel):
    decision_id: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    old_status: Status
    new_status: Status
    source: Source
    timestamp: str


class MergeRequest(BaseModel):
    """Request to merge a client reply."""
    reply_text: str = Field(..., min_length=1, max_length=10000)
    domain: Optional[str] = None
    previous_points: list[EvidenceItem] = Field(default_factory=list)
    questions: list[Question] = Field(default_factory=list)


class MergeResponse(BaseModel):
    """Response after merging client reply."""
    merged_points: list[EvidenceItem]
    updated_questions: list[Question]
    brief: Brief
    answered_count: int
    total_questions: int