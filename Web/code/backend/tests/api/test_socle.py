from __future__ import annotations

import pytest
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
    with TestClient(app, base_url=ORIGINE_APP, raise_server_exceptions=False) as c:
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
        assert "default-src 'self'" in p.headers["content-security-policy"]  # même sur une erreur 500


def test_journal_sans_valeurs_ni_message_d_erreur(app: FastAPI, config) -> None:
    @app.get("/test/sql")
    def _sql(nom: str) -> dict:
        from sqlalchemy import text
        with app.state.db.ecriture() as s:
            s.execute(text("INSERT INTO compte (nom, type_compte) VALUES (:n, 'INCONNU')"), {"n": nom})
        return {}
    with TestClient(app, base_url=ORIGINE_APP, raise_server_exceptions=False) as c:
        assert c.get("/test/sql", params={"nom": "COMPTE-SECRET-42"}).status_code == 500
    contenu = (config.logs_dir / "fintrack.log").read_text(encoding="utf-8")
    assert "IntegrityError" in contenu
    assert "COMPTE-SECRET-42" not in contenu
    assert "GET /test/sql 500" in contenu


def test_hote_etranger_refuse_meme_en_lecture(app: FastAPI) -> None:
    with TestClient(app, base_url="http://evil.example:8000") as c:
        r = c.get("/api/v1/auth/session")
    assert r.status_code == 403 and r.json()["code"] == "REQUETE_REFUSEE"


def test_hote_localhost_accepte(app: FastAPI) -> None:
    with TestClient(app, base_url="http://localhost:8000") as c:
        assert c.get("/api/v1/auth/session").status_code == 200


def test_requete_sans_origine_acceptee(client: TestClient) -> None:
    assert client.post("/api/v1/auth/acces", json={"nom_utilisateur": "e", "mot_de_passe": "motdepasse-solide"}).status_code == 201


@pytest.mark.parametrize("methode", ["put", "patch", "delete"])
@pytest.mark.parametrize("origine", ["http://malveillant.example", "null"])
def test_origine_refusee_pour_toute_ecriture(client: TestClient, methode: str, origine: str) -> None:
    r = client.request(methode.upper(), "/api/v1/parametres/devise_reference", headers={"Origin": origine})
    assert r.status_code == 403 and r.json()["code"] == "REQUETE_REFUSEE"


def test_reponses_api_jamais_en_cache(client: TestClient) -> None:
    assert client.get("/api/v1/auth/session").headers["cache-control"] == "no-store"


def test_methode_non_permise(client: TestClient) -> None:
    r = client.delete("/api/v1/auth/session")
    assert r.status_code == 405 and r.json()["code"] == "NON_TROUVE" and "allow" in r.headers


def test_base_creee_au_demarrage(client: TestClient, config) -> None:
    assert config.db_path.exists()
    assert (config.logs_dir / "fintrack.log").exists()
