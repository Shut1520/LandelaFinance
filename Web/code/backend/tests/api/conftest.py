"""Fixture partagée des tests d'API : un client déjà connecté."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def connecte(client: TestClient) -> TestClient:
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": "emma", "mot_de_passe": "motdepasse-solide"})
    assert r.status_code == 201
    return client
