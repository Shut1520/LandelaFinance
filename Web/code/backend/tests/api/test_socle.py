from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.errors import ErreurMetier
from tests.conftest import ORIGINE_APP


class Corps(BaseModel):
    montant: str


def _ajouter_routes_de_test(app: FastAPI) -> None:
    @app.post("/test/validation")
    def _v(corps: Corps) -> dict:
        return {"ok": True}

    @app.post("/test/metier")
    def _m() -> dict:
        raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants.", {"manque": "10.00"})

    @app.get("/test/panne")
    def _p() -> dict:
        raise RuntimeError("secret interne")


def test_route_inconnue_renvoie_non_trouve(client: TestClient) -> None:
    r = client.get("/api/v1/nexiste-pas")
    assert r.status_code == 404
    assert r.json() == {"code": "NON_TROUVE", "message": "La ressource demandée n'existe pas.", "details": {}}


def test_origine_etrangere_refusee(client: TestClient) -> None:
    r = client.post("/api/v1/comptes", json={}, headers={"Origin": "http://malveillant.example"})
    assert r.status_code == 403
    assert r.json()["code"] == "REQUETE_REFUSEE"


def test_origine_de_l_application_acceptee(client: TestClient) -> None:
    for origine in (ORIGINE_APP, "http://localhost:5173"):
        r = client.post("/api/v1/nexiste-pas", headers={"Origin": origine})
        assert r.status_code == 404


def test_lecture_jamais_refusee_pour_l_origine(client: TestClient) -> None:
    r = client.get("/api/v1/nexiste-pas", headers={"Origin": "http://malveillant.example"})
    assert r.status_code == 404


def test_formats_d_erreur(app: FastAPI) -> None:
    _ajouter_routes_de_test(app)
    with TestClient(app, raise_server_exceptions=False) as c:
        v = c.post("/test/validation", json={"montant": 12})
        assert v.status_code == 422
        assert v.json()["code"] == "VALIDATION"
        assert v.json()["details"]["champs"][0]["champ"] == "montant"

        m = c.post("/test/metier")
        assert m.status_code == 422
        assert m.json() == {"code": "FONDS_INSUFFISANTS", "message": "Fonds insuffisants.", "details": {"manque": "10.00"}}

        p = c.get("/test/panne")
        assert p.status_code == 500
        assert p.json()["code"] == "INTERNE"
        assert "secret" not in p.text


def test_base_creee_au_demarrage(client: TestClient, config) -> None:
    assert config.db_path.exists()
    assert (config.logs_dir / "fintrack.log").exists()
