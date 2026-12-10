"""
AST test: verify no module under engine/ imports network libraries.
Forbidden imports: httpx, requests, aiohttp, urllib.request, socket
"""
from __future__ import annotations
import ast
import os
from pathlib import Path


FORBIDDEN_IMPORTS = {
    "httpx",
    "requests",
    "aiohttp",
    "urllib.request",
    "urllib",
    "socket",
}


def get_python_files(engine_dir: Path) -> list[Path]:
    """Get all Python files in engine directory."""
    return list(engine_dir.rglob("*.py"))


def check_file_for_forbidden_imports(file_path: Path) -> list[str]:
    """Check a Python file for forbidden imports. Returns list of violations."""
    violations = []

    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()

    try:
        tree = ast.parse(content, filename=str(file_path))
    except SyntaxError as e:
        violations.append(f"Syntax error in {file_path}: {e}")
        return violations

    for node in ast.walk(tree):
        # Check import statements: import x, import x.y
        if isinstance(node, ast.Import):
            for alias in node.names:
                module_name = alias.name.split(".")[0]
                if module_name in FORBIDDEN_IMPORTS:
                    violations.append(
                        f"{file_path}:{node.lineno}: Forbidden import '{alias.name}'"
                    )

        # Check from imports: from x import y, from x.y import z
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                module_name = node.module.split(".")[0]
                if module_name in FORBIDDEN_IMPORTS:
                    # Check if it's specifically urllib.request
                    if node.module == "urllib.request" or module_name == "urllib":
                        violations.append(
                            f"{file_path}:{node.lineno}: Forbidden import 'from {node.module} import ...'"
                        )
                    elif module_name in FORBIDDEN_IMPORTS:
                        violations.append(
                            f"{file_path}:{node.lineno}: Forbidden import 'from {node.module} import ...'"
                        )

    return violations


def test_no_network_imports_in_engine():
    """Test that no engine module imports network libraries."""
    engine_dir = Path(__file__).parent.parent / "app" / "engine"
    python_files = get_python_files(engine_dir)

    all_violations = []
    for py_file in python_files:
        violations = check_file_for_forbidden_imports(py_file)
        all_violations.extend(violations)

    if all_violations:
        violation_msg = "\n".join(all_violations)
        pytest.fail(f"Forbidden network imports found in engine:\n{violation_msg}")


def test_no_network_imports_in_privacy():
    """Test that privacy modules also don't import network libraries."""
    privacy_dir = Path(__file__).parent.parent / "app" / "privacy"
    if privacy_dir.exists():
        python_files = list(privacy_dir.rglob("*.py"))
        all_violations = []
        for py_file in python_files:
            violations = check_file_for_forbidden_imports(py_file)
            all_violations.extend(violations)

        if all_violations:
            violation_msg = "\n".join(all_violations)
            pytest.fail(f"Forbidden network imports found in privacy:\n{violation_msg}")


if __name__ == "__main__":
    # Allow running directly
    test_no_network_imports_in_engine()
    test_no_network_imports_in_privacy()
    print("All AST checks passed - no forbidden network imports found.")