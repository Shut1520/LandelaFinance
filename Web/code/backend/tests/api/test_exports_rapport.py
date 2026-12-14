"""EXP-02 : export d'un rapport en Excel ou PDF (UC-062 ; CA-RA-02, mêmes chiffres que l'écran)."""
from __future__ import annotations

import io
import re
import zlib

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from tests.api.aides_analyses import categories, creer_compte, depenser, encaisser

DECEMBRE = {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}


def _texte_pdf(contenu: bytes) -> str:
    parties = []
    for m in re.finditer(rb"stream\r?\n(.*?)endstream", contenu, re.S):
        brut = m.group(1)
        try:
            parties.append(zlib.decompress(brut))
        except zlib.error:
            parties.append(brut)
    return b"\n".join(parties).decode("latin-1", errors="ignore")


def _valeurs(classeur) -> list[str]:
    valeurs: list[str] = []
    for feuille in classeur.worksheets:
        for ligne in feuille.iter_rows(values_only=True):
            valeurs.extend(str(v) for v in ligne if v is not None)
    return valeurs


def _preparer(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    salaire = categories(connecte, "REVENU")[0]
    alimentation = categories(connecte)[0]
    encaisser(connecte, compte["id"], salaire["id"], "250.00")
    depenser(connecte, compte["id"], alimentation["id"], "35.00", description="Courses")


def test_ca_ra_02_mensuel_xlsx_memes_chiffres(connecte: TestClient) -> None:
    _preparer(connecte)
    bilan = connecte.get("/api/v1/rapports/mensuel", params={"mois": "2026-12"})
    assert bilan.status_code == 200, bilan.text
    assert bilan.json()["revenus"] == {"montant": "250.00", "devise": "USD"}

    r = connecte.get("/api/v1/export/rapport", params={"rapport": "MENSUEL", "format": "XLSX", "mois": "2026-12"})
    assert r.status_code == 200, r.text
    assert r.content[:2] == b"PK"  # fichier Excel (zip)
    assert "rapport-mensuel-2026-12.xlsx" in r.headers["content-disposition"]

    classeur = load_workbook(io.BytesIO(r.content), read_only=True)
    valeurs = _valeurs(classeur)
    assert "250.00 USD" in valeurs  # revenus du bilan affiché
    assert "35.00 USD" in valeurs  # dépenses nettes
    assert any("Alimentation" in v for v in valeurs)
    synthese = classeur["Synthèse"]
    assert "Bilan mensuel 2026-12" in str(synthese["A1"].value)


def test_mensuel_pdf_memes_chiffres(connecte: TestClient) -> None:
    _preparer(connecte)
    r = connecte.get("/api/v1/export/rapport", params={"rapport": "MENSUEL", "format": "PDF", "mois": "2026-12"})
    assert r.status_code == 200, r.text
    assert r.content.startswith(b"%PDF")
    assert "rapport-mensuel-2026-12.pdf" in r.headers["content-disposition"]
    texte = _texte_pdf(r.content)
    assert "Bilan mensuel 2026-12" in texte
    assert "250.00" in texte and "35.00" in texte


def test_annuel_xlsx_et_pdf(connecte: TestClient) -> None:
    _preparer(connecte)
    r = connecte.get("/api/v1/export/rapport", params={"rapport": "ANNUEL", "format": "XLSX", "annee": 2026})
    assert r.status_code == 200, r.text
    assert "rapport-annuel-2026.xlsx" in r.headers["content-disposition"]
    classeur = load_workbook(io.BytesIO(r.content), read_only=True)
    assert "2026-12" in _valeurs(classeur)
    assert "250.00 USD" in _valeurs(classeur)

    pdf = connecte.get("/api/v1/export/rapport", params={"rapport": "ANNUEL", "format": "PDF", "annee": 2026})
    assert pdf.content.startswith(b"%PDF")
    assert "2026-12" in _texte_pdf(pdf.content)


def test_transactions_xlsx_pdf_filtres_et_annulees(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "10.00", description="Courses")
    annulee = depenser(connecte, compte["id"], alimentation["id"], "5.00", date="2026-12-06T12:00:00Z")
    assert connecte.post(f"/api/v1/operations/{annulee['id']}/annulation", json={
        "motif": "Saisie erronée", "confirmation": True,
    }).status_code == 200

    r = connecte.get("/api/v1/export/rapport", params={
        "rapport": "TRANSACTIONS", "format": "XLSX", **DECEMBRE,
    })
    assert r.status_code == 200, r.text
    classeur = load_workbook(io.BytesIO(r.content), read_only=True)
    feuille = classeur["Transactions"]
    en_tetes = [str(c.value) for c in next(feuille.iter_rows(min_row=1, max_row=1))]
    assert en_tetes == [
        "id", "date_operation", "type_operation", "statut", "description",
        "compte", "categorie", "nature", "tiers", "montant", "devise",
    ]
    valeurs = _valeurs(classeur)
    assert "ANNULEE" in valeurs  # annulées incluses sans filtre statut, comme EXP-01

    filtre = connecte.get("/api/v1/export/rapport", params={
        "rapport": "TRANSACTIONS", "format": "XLSX", **DECEMBRE, "statut": "ACTIVE",
    })
    classeur_filtre = load_workbook(io.BytesIO(filtre.content), read_only=True)
    assert "ANNULEE" not in _valeurs(classeur_filtre)

    pdf = connecte.get("/api/v1/export/rapport", params={
        "rapport": "TRANSACTIONS", "format": "PDF", **DECEMBRE,
    })
    assert pdf.content.startswith(b"%PDF")
    assert "Courses" in _texte_pdf(pdf.content)


def test_export_rapport_validations(connecte: TestClient) -> None:
    sans_mois = connecte.get("/api/v1/export/rapport", params={"rapport": "MENSUEL", "format": "PDF"})
    assert sans_mois.status_code == 422 and sans_mois.json()["code"] == "VALIDATION"
    assert sans_mois.json()["details"]["champ"] == "mois"

    sans_annee = connecte.get("/api/v1/export/rapport", params={"rapport": "ANNUEL", "format": "PDF"})
    assert sans_annee.status_code == 422 and sans_annee.json()["code"] == "VALIDATION"
    assert sans_annee.json()["details"]["champ"] == "annee"

    mauvais_format = connecte.get("/api/v1/export/rapport", params={
        "rapport": "MENSUEL", "format": "CSV", "mois": "2026-12",
    })
    assert mauvais_format.status_code == 422 and mauvais_format.json()["code"] == "VALIDATION"

    mauvais_rapport = connecte.get("/api/v1/export/rapport", params={
        "rapport": "FOO", "format": "PDF",
    })
    assert mauvais_rapport.status_code == 422 and mauvais_rapport.json()["code"] == "VALIDATION"


def test_export_rapport_exige_session(client: TestClient) -> None:
    assert client.get("/api/v1/export/rapport", params={
        "rapport": "MENSUEL", "format": "PDF", "mois": "2026-12",
    }).status_code == 401
