"""Configuration de la version web : PostgreSQL uniquement (M0)."""
from __future__ import annotations

import pytest
from sqlalchemy import create_engine

from app.core.config import charger_config

VARIABLES = (
    "FINTRACK_DATA_DIR",
    "FINTRACK_PORT",
    "FINTRACK_DEV",
    "FINTRACK_FRONTEND_DIR",
    "FINTRACK_DATABASE_URL",
    "FINTRACK_BETA_ID",
    "FINTRACK_BETA_ORIGIN",
)


@pytest.fixture(autouse=True)
def _environnement_propre(monkeypatch: pytest.MonkeyPatch) -> None:
    for nom in VARIABLES:
        monkeypatch.delenv(nom, raising=False)


def test_database_url_absente_par_defaut() -> None:
    assert charger_config().database_url is None


def test_database_url_postgresql_normalisee(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_DATABASE_URL", "postgresql://u:p@localhost:5432/fintrack")
    assert charger_config().database_url == "postgresql+psycopg://u:p@localhost:5432/fintrack"


def test_database_url_postgres_normalisee(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_DATABASE_URL", "postgres://u:p@localhost:5432/fintrack")
    assert charger_config().database_url == "postgresql+psycopg://u:p@localhost:5432/fintrack"


def test_database_url_psycopg_conservee(monkeypatch: pytest.MonkeyPatch) -> None:
    url = "postgresql+psycopg://u:p@localhost:5432/fintrack"
    monkeypatch.setenv("FINTRACK_DATABASE_URL", url)
    assert charger_config().database_url == url


def test_database_url_non_postgresql_refusee(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_DATABASE_URL", "mysql://u:p@localhost/fintrack")
    with pytest.raises(ValueError, match="PostgreSQL"):
        charger_config()


def test_database_url_vide_ignoree(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_DATABASE_URL", "   ")
    assert charger_config().database_url is None


def test_url_postgresql_charge_le_dialecte_psycopg(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_DATABASE_URL", "postgresql://u:p@localhost:5432/fintrack")
    moteur = create_engine(charger_config().database_url)
    try:
        assert moteur.dialect.name == "postgresql"
        assert moteur.dialect.driver == "psycopg"
    finally:
        moteur.dispose()



@pytest.fixture
def environnement_beta(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINTRACK_BETA_ID", "alice")
    monkeypatch.setenv("FINTRACK_BETA_ORIGIN", "https://alice.beta.example")
    monkeypatch.setenv(
        "FINTRACK_DATABASE_URL", "postgresql://fintrack_beta_alice:p@localhost/fintrack_beta_alice"
    )


def test_profil_beta_charge_une_origine_et_un_cookie_dedies(environnement_beta: None) -> None:
    config = charger_config()
    assert config.origines_autorisees == ("https://alice.beta.example",)
    assert config.cookie_secure
    assert config.nom_cookie == "__Host-fintrack_session"


@pytest.mark.parametrize(("nom", "valeur"), [
    ("FINTRACK_BETA_ORIGIN", "http://alice.beta.example"),
    ("FINTRACK_BETA_ORIGIN", "https://alice.beta.example/"),
    ("FINTRACK_BETA_ORIGIN", "https://alice.beta.example.attacker@alice.beta.example"),
    ("FINTRACK_BETA_ORIGIN", "https://127.0.0.1"),
    ("FINTRACK_BETA_ID", "bob"),
    ("FINTRACK_DATABASE_URL", ""),
    ("FINTRACK_DATABASE_URL", "postgresql://admin:p@localhost/fintrack_beta_alice"),
    ("FINTRACK_DEV", "1"),
])
def test_profil_beta_refuse_les_configurations_ambigues(
    environnement_beta: None, monkeypatch: pytest.MonkeyPatch, nom: str, valeur: str,
) -> None:
    monkeypatch.setenv(nom, valeur)
    with pytest.raises(ValueError):
        charger_config()
