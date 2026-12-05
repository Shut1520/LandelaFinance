"""Le schéma du backend est celui de la documentation, et ses 22 tests passent."""
from __future__ import annotations

import subprocess
import sys

from app.core.config import BACKEND_DIR, SCHEMA_PATH

DOC_MLD = BACKEND_DIR.parents[1] / "Documentations" / "03_Conception" / "2_MLD"


def test_schema_identique_a_la_documentation() -> None:
    assert SCHEMA_PATH.read_bytes() == (DOC_MLD / "schema.sql").read_bytes(), (
        "database/schema.sql diverge de la documentation : recopier la version du MLD."
    )


def test_tests_du_schema_passent() -> None:
    resultat = subprocess.run(
        [sys.executable, "-X", "utf8", str(DOC_MLD / "tests_schema.py"), str(SCHEMA_PATH)],
        capture_output=True, text=True, encoding="utf-8", cwd=DOC_MLD, check=False,
    )
    assert resultat.returncode == 0, resultat.stdout + resultat.stderr
    assert "22/22 tests réussis" in resultat.stdout
