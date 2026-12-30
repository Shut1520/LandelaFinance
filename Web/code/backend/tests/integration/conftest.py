"""Chaque test PostgreSQL utilise son propre schéma, créé vide puis supprimé."""
from __future__ import annotations

import os
from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, make_url

from app.core.config import _url_postgres


@pytest.fixture
def url_postgres_isolee() -> Iterator[str]:
    url = _url_postgres(os.environ.get("FINTRACK_TEST_DATABASE_URL"))
    if url is None:
        pytest.skip("FINTRACK_TEST_DATABASE_URL absent")

    admin = create_engine(url, hide_parameters=True)
    schema = "test_fintrack_" + uuid4().hex
    with admin.begin() as conn:
        conn.exec_driver_sql(f"CREATE SCHEMA {schema}")
    try:
        cible = make_url(url).update_query_dict({"options": f"-csearch_path={schema}"})
        yield cible.render_as_string(hide_password=False)
    finally:
        with admin.begin() as conn:
            conn.exec_driver_sql(f"DROP SCHEMA {schema} CASCADE")
        admin.dispose()
