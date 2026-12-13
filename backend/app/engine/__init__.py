"""
BriefReady Engine Package.
Pure Python, network-free analysis engine.
"""

from .analyse import analyse, analyse_full

# Backward compatibility: load all decisions from KB
def _load_all_decisions():
    from ..kb import load_decisions
    return load_decisions(None)

ALL_DECISIONS = _load_all_decisions()

__all__ = ["analyse", "analyse_full", "ALL_DECISIONS"]
