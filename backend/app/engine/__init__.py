"""
BriefReady Engine Package - Pure Python, network-free analysis engine.
"""
from backend.app.engine.analyse import analyse, analyse_full
from backend.app.engine.silence import run_silence_analysis, detect_domains, get_active_decisions
from backend.app.engine.extractors import extract_all, extract_durations, extract_counts, extract_budgets
from backend.app.engine.negation_modality import analyze_negation_modality
from backend.app.engine.trust_gate import apply_trust_gate
from backend.app.engine.hidden_scope import find_hidden_scope
from backend.app.engine.questions_brief import build_questions, build_brief
from backend.app.engine._dev_kb import (
    UNIVERSAL_DECISIONS,
    WEB_DECISIONS,
    ALL_DECISIONS,
    DOMAIN_PACKS,
    VAGUE_TERMS,
    HIDDEN_TRIGGERS,
)

__all__ = [
    "analyse",
    "analyse_full",
    "run_silence_analysis",
    "detect_domains",
    "get_active_decisions",
    "extract_all",
    "extract_durations",
    "extract_counts",
    "extract_budgets",
    "analyze_negation_modality",
    "apply_trust_gate",
    "find_hidden_scope",
    "build_questions",
    "build_brief",
    "UNIVERSAL_DECISIONS",
    "WEB_DECISIONS",
    "ALL_DECISIONS",
    "DOMAIN_PACKS",
    "VAGUE_TERMS",
    "HIDDEN_TRIGGERS",
]