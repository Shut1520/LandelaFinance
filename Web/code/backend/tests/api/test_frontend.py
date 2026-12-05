from __future__ import annotations

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import ORIGINE_APP


@pytest.fixture
def client_avec_frontend(config, tmp_path: Path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html>FinTrack</html>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.info(1)", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("ne pas servir", encoding="utf-8")
    with TestClient(create_app(replace(config, frontend_dir=dist)), base_url=ORIGINE_APP, raise_server_exceptions=False) as c:
        yield c


def test_sert_index_et_fichiers(client_avec_frontend: TestClient) -> None:
    assert "FinTrack" in client_avec_frontend.get("/").text
    assert client_avec_frontend.get("/assets/app.js").text == "console.info(1)"


def test_routage_client_renvoie_index(client_avec_frontend: TestClient) -> None:
    assert "FinTrack" in client_avec_frontend.get("/comptes").text


def test_l_api_n_est_pas_masquee(client_avec_frontend: TestClient) -> None:
    r = client_avec_frontend.get("/api/v1/inexistant")
    assert r.status_code == 404 and r.json()["code"] == "NON_TROUVE"


@pytest.mark.parametrize("chemin", ["/..%2Fsecret.txt", "/..%5Csecret.txt", "/assets/..%2F..%2Fsecret.txt"])
def test_pas_de_sortie_du_dossier(client_avec_frontend: TestClient, chemin: str) -> None:
    r = client_avec_frontend.get(chemin)
    assert "ne pas servir" not in r.text
    assert r.status_code in (200, 404)


def test_fichier_absent_renvoie_404(client_avec_frontend: TestClient) -> None:
    r = client_avec_frontend.get("/assets/absent.js")
    assert r.status_code == 404 and r.json()["code"] == "NON_TROUVE"


def test_octet_nul_sans_erreur_interne(client_avec_frontend: TestClient) -> None:
    assert client_avec_frontend.get("/a%00b").status_code in (200, 404)


def test_head_sur_index(client_avec_frontend: TestClient) -> None:
    assert client_avec_frontend.head("/").status_code == 200


def test_en_tetes_de_securite(client_avec_frontend: TestClient) -> None:
    r = client_avec_frontend.get("/")
    assert "default-src 'self'" in r.headers["content-security-policy"]
    assert r.headers["x-content-type-options"] == "nosniff"


def test_sans_frontend_construit_rien_n_est_servi(client: TestClient) -> None:
    assert client.get("/").status_code == 404
