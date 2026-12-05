"""Fixtures communes : chaque test part d'une base neuve construite depuis schema.sql."""
from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Config, _origines_autorisees
from app.core.database import Database
from app.main import create_app

ORIGINE_APP = "http://127.0.0.1:8000"


@pytest.fixture
def config(tmp_path: Path) -> Config:
    return Config(data_dir=tmp_path / "data", port=8000, origines_autorisees=_origines_autorisees(8000, dev=True))


@pytest.fixture
def db(tmp_path: Path) -> Iterator[Database]:
    base = Database(tmp_path / "test.db")
    base.initialiser()
    yield base
    base.fermer()


@pytest.fixture
def app(config: Config) -> FastAPI:
    return create_app(config)


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, base_url=ORIGINE_APP, raise_server_exceptions=False) as c:
        yield c
