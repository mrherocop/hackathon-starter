from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

Status = Literal["Confirmed", "Unclear", "Missing", "Needs confirmation"]
Modality = Literal["required", "optional", "hypothetical", "ambiguous", "none"]
Source = Literal["original_request", "rules", "ai", "client_response", "user_edit"]
Priority = Literal["Blocking", "Important", "Nice to have"]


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
    decision_id: str
    exact_text_span: Optional[Span] = None
    extracted_value: Optional[str] = None
    negation_status: bool = False
    modality: Modality = "none"
    verification_status: Status
    confidence: float = 1.0
    source: Source = "rules"
    timestamp: str
    previous_values: list[PreviousValue] = []
    note: Optional[str] = None


class Decision(BaseModel):
    id: str
    label: str
    tier: Literal["universal", "domain"]
    domain: Optional[str] = None
    keywords: list[str]
    question: str
    priority: Priority
    weight: int = Field(ge=1, le=10)
    activates_on: list[str] = []
    options: list[str] = []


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
    reason: str
    options: list[str] = []


class BriefField(BaseModel):
    decision_id: str
    label: str
    value: str = "To be confirmed"
    status: Status = "Missing"


class Brief(BaseModel):
    fields: list[BriefField]
    checklist: list[str]


class Redaction(BaseModel):
    kind: str
    placeholder: str
    start: int
    end: int


class Meta(BaseModel):
    engine: Literal["rules", "rules+ai"] = "rules"
    warnings: list[str] = []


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
    session_id: str
    masked_text: str
    reply_text: str = Field(max_length=5000)
    points: list[EvidenceItem]
    ai_opt_in: bool = False


class MergeResponse(BaseModel):
    points: list[EvidenceItem]
    change_log: list[ChangeLogEntry]
    questions: list[Question]
    brief: Brief
    meta: Meta