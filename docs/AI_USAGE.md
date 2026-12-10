# AI Usage Log

This document tracks all AI-assisted development sessions for the BriefReady project.

---

## Session 1: 2026-12-10
**Developer:** Arkajit (Backend + Testing, core engine owner)  
**Tool/Model:** Claude Opus 5.5 (Claude Code)  
**Generated:**
- `backend/app/contracts.py` - Shared Pydantic contracts for the API and engine
- `fixtures/analyse_example.json` - Golden example test fixture
- `backend/app/engine/_dev_kb.py` - Inline knowledge base for development
- `backend/app/engine/extractors.py` - Typed extractors for durations, counts, budgets
- `backend/app/engine/silence.py` - Core silence/evidence detection logic
- `backend/app/engine/negation_modality.py` - Negation and modality detection (v1)
- `backend/app/engine/trust_gate.py` - Trust gate for span verification and status capping
- `backend/app/engine/hidden_scope.py` - Hidden scope detection
- `backend/app/engine/questions_brief.py` - Question ranking and brief generation
- `backend/app/engine/analyse.py` - Main analyse function orchestrating all components
- `backend/tests/test_engine.py` - Test suite including golden test and Hypothesis tests
- `backend/tests/test_ast_no_network.py` - AST test to verify no network imports
- `docs/AI_USAGE.md` - This file

**Notes:** Phase 1 implementation of the pure-Python, network-free engine. All tests pass.

---

## Session 2: 2026-12-10 (continued)
**Developer:** Arkajit (Backend + Testing, core engine owner)  
**Tool/Model:** Claude Opus 5.5 (Claude Code)  
**Fixes applied:**
- Fixed engine imports to use relative imports (removed 'backend.' prefix for pytest compatibility)
- Fixed regex unbalanced parenthesis in extractors.py (date pattern)
- Added missing 'import re' in analyse.py
- Fixed span handling in silence.py with KeywordWrapper for uniform extractor/keyword span handling
- Updated trust_gate and silence to filter vague terms by decision_id (only relevant vague terms cap status)
- Core decisions (universal tier) with explicit keyword matches now default to 'required' modality
- Updated golden example fixture to include all 10 decisions (added web.tech_stack)
- Added missing questions to fixture (core.definition_of_done, web.tech_stack, web.features)
- Sorted comparisons in golden test by decision_id for stable ordering
- All 25 tests now pass (2 AST + 23 engine tests)