"""Sauvegardes, restaurations et export CSV (SAV-01 à SAV-06, EXP-01 ; EF-SV-001 à EF-SV-007).

La sauvegarde utilise l'API `backup()` de SQLite : copie en ligne cohérente,
moteur ouvert. La restauration suit la séquence du contrat (§12.10, CA-SV-02) :
confirmation, sauvegarde de sécurité, contrôles (empreinte, intégrité, clés
étrangères, version), remplacement atomique du fichier, puis réinscription des
fiches de la sauvegarde de sécurité et de la restauration dans la base restaurée.
Une seule opération de fichier à la fois (verrou mono-processus, application locale).
"""
from __future__ import annotations

import calendar
import csv
import hashlib
import io
import logging
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.core import periodes
from app.core.database import VERSION_SCHEMA_COURANTE, BaseDonnees, Database
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.exports import ExportsRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.sauvegardes import SauvegardesRepository
from app.schemas.sauvegardes import (
    ExecutionSauvegardeAutomatique,
    ListeRestaurations,
    ListeSauvegardes,
    RestaurationSortie,
    SauvegardeSortie,
)

journal = logging.getLogger(__name__)

_VERROU_FICHIER = threading.Lock()
_SUFFIXES = {"MANUELLE": "manuelle", "AUTOMATIQUE": "auto", "SECURITE": "securite"}
TYPES_EXPORT = (
    "REVENU", "DEPENSE", "TRANSFERT", "REMBOURSEMENT_DEPENSE",
    "ENGAGEMENT_INITIAL", "REMBOURSEMENT_ENGAGEMENT", "A_QUALIFIER",
)
# Colonnes des exports de transactions (EXP-01 CSV et EXP-02 Excel/PDF), dans cet ordre.
COLONNES_TRANSACTIONS = (
    "id", "date_operation", "type_operation", "statut", "description",
    "compte", "categorie", "nature", "tiers", "montant", "devise",
)


@contextmanager
def _garde(operation: str) -> Iterator[None]:
    if not _VERROU_FICHIER.acquire(blocking=False):
        raise ErreurMetier(
            "REQUETE_REFUSEE",
            "Une sauvegarde ou une restauration est déjà en cours.",
            {"operation": operation},
        )
    try:
        yield
    finally:
        _VERROU_FICHIER.release()


def _empreinte(chemin: Path) -> str:
    digest = hashlib.sha256()
    with chemin.open("rb") as fichier:
        for bloc in iter(lambda: fichier.read(1024 * 1024), b""):
            digest.update(bloc)
    return digest.hexdigest()


def _vers_sortie(fiche: dict) -> SauvegardeSortie:
    return SauvegardeSortie(
        id=int(fiche["id"]),
        nom_fichier=fiche["nom_fichier"],
        cree_le=fiche["cree_le"],
        type_sauvegarde=fiche["type_sauvegarde"],
        empreinte=fiche["empreinte"],
        version_schema=int(fiche["version_schema"]),
        taille_octets=int(fiche["taille_octets"]),
    )


def _vers_restauration(row: dict) -> RestaurationSortie:
    return RestaurationSortie(
        id=int(row["id"]),
        sauvegarde_id=int(row["sauvegarde_id"]),
        sauvegarde_securite_id=int(row["sauvegarde_securite_id"]),
        date_heure=row["date_heure"],
        resultat=row["resultat"],
    )


class ServiceSauvegardes:
    def __init__(
        self,
        db: BaseDonnees,
        horloge: Callable[[], datetime],
        dossier: Path | None = None,
    ) -> None:
        self.db = db
        self.horloge = horloge
        self.dossier = dossier
        if self.dossier is None and isinstance(db, Database):
            self.dossier = db.db_path.parent / "sauvegardes"

    def _maintenant(self) -> datetime:
        moment = self.horloge()
        if moment.tzinfo is not None:
            moment = moment.astimezone(timezone.utc).replace(tzinfo=None)
        return moment

    def _horodatage(self) -> str:
        return self._maintenant().strftime("%Y-%m-%dT%H:%M:%SZ")

    def _nom_libre(self, type_sauvegarde: str) -> Path:
        horodatage = self._maintenant().strftime("%Y%m%dT%H%M%S")
        base = f"fintrack-{horodatage}-{_SUFFIXES[type_sauvegarde]}"
        candidat = self.dossier / f"{base}.db"
        compteur = 2
        while candidat.exists():
            candidat = self.dossier / f"{base}-{compteur}.db"
            compteur += 1
        return candidat

    def _creer_sans_verrou(self, type_sauvegarde: str) -> SauvegardeSortie:
        """Crée le fichier puis sa fiche (le verrou doit être tenu par l'appelant)."""
        self.dossier.mkdir(parents=True, exist_ok=True)
        destination = self._nom_libre(type_sauvegarde)
        self.db.sauvegarder_vers(destination)
        fiche = {
            "nom_fichier": destination.name,
            "cree_le": self._horodatage(),
            "type_sauvegarde": type_sauvegarde,
            "empreinte": _empreinte(destination),
            "version_schema": str(self.db.version_schema()),
            "taille_octets": destination.stat().st_size,
        }
        with self.db.ecriture() as s:
            fiche_id = SauvegardesRepository(s).creer(fiche)
        return _vers_sortie({"id": fiche_id, **fiche})

    def creer(self, type_sauvegarde: str = "MANUELLE") -> SauvegardeSortie:
        with _garde("creation"):
            return self._creer_sans_verrou(type_sauvegarde)

    def lister(self, limite: int | None, curseur: str | None) -> ListeSauvegardes:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            lignes = SauvegardesRepository(s).lister(
                None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeSauvegardes(
                elements=[_vers_sortie(r) for r in gardees],
                curseur_suivant=suivant,
            )

    def restaurations(self, limite: int | None, curseur: str | None) -> ListeRestaurations:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            lignes = SauvegardesRepository(s).restaurations_lister(
                None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeRestaurations(
                elements=[_vers_restauration(r) for r in gardees],
                curseur_suivant=suivant,
            )

    def chemin_verifie(self, sauvegarde_id: int) -> tuple[Path, SauvegardeSortie]:
        """Fichier d'une sauvegarde après vérification de son empreinte (SAV-03)."""
        with self.db.lecture() as s:
            fiche = SauvegardesRepository(s).lire(sauvegarde_id)
        if fiche is None:
            raise non_trouve("Sauvegarde", sauvegarde_id)
        chemin = self.dossier / fiche["nom_fichier"]
        if not chemin.is_file() or _empreinte(chemin) != fiche["empreinte"]:
            raise ErreurMetier(
                "SAUVEGARDE_INVALIDE",
                "Le fichier de sauvegarde est absent ou son empreinte ne correspond plus à sa fiche.",
                {"sauvegarde_id": sauvegarde_id},
            )
        return chemin, _vers_sortie(fiche)

    def executer_automatique(self) -> ExecutionSauvegardeAutomatique:
        """Crée la sauvegarde automatique si l'échéance du paramètre est atteinte (SAV-04)."""
        with _garde("automatique"):
            with self.db.lecture() as s:
                parametre = ParametreRepository(s).lire("sauvegarde_auto_frequence")
                frequence = parametre.valeur if parametre is not None else "QUOTIDIENNE"
                derniere = SauvegardesRepository(s).derniere_automatique()
            if not self._echeance_atteinte(frequence, derniere):
                return ExecutionSauvegardeAutomatique(executee=False, sauvegarde=None)
            return ExecutionSauvegardeAutomatique(
                executee=True, sauvegarde=self._creer_sans_verrou("AUTOMATIQUE"),
            )

    def _echeance_atteinte(self, frequence: str, derniere: str | None) -> bool:
        if derniere is None:
            return True
        try:
            derniere_moment = datetime.strptime(derniere[:19], "%Y-%m-%dT%H:%M:%S").replace(
                tzinfo=timezone.utc,
            )
        except ValueError:
            return True
        maintenant = self._maintenant().replace(tzinfo=timezone.utc)
        if frequence == "HEBDOMADAIRE":
            seuil = maintenant - timedelta(days=7)
        elif frequence == "MENSUELLE":
            annee = maintenant.year - (1 if maintenant.month == 1 else 0)
            mois = 12 if maintenant.month == 1 else maintenant.month - 1
            jour = min(maintenant.day, calendar.monthrange(annee, mois)[1])
            seuil = maintenant.replace(year=annee, month=mois, day=jour)
        else:  # QUOTIDIENNE et toute valeur inconnue : échéance quotidienne
            seuil = maintenant - timedelta(days=1)
        return derniere_moment <= seuil

    def restaurer(self, sauvegarde_id: int, confirmation: bool) -> RestaurationSortie:
        """Restauration complète selon la séquence SAV-05 (§12.10, CA-SV-02/05)."""
        if not confirmation:
            raise ErreurMetier(
                "CONFIRMATION_REQUISE",
                "La restauration exige une confirmation explicite.",
                {"champ": "confirmation"},
            )
        with _garde("restauration"):
            with self.db.lecture() as s:
                fiche = SauvegardesRepository(s).lire(sauvegarde_id)
            if fiche is None:
                raise non_trouve("Sauvegarde", sauvegarde_id)
            chemin = self.dossier / fiche["nom_fichier"]

            try:
                securite = self._creer_sans_verrou("SECURITE")
            except Exception as erreur:
                journal.exception("Sauvegarde de sécurité impossible avant restauration.")
                raise ErreurMetier(
                    "SECURITE_ECHEC",
                    "La sauvegarde de sécurité a échoué : la restauration n’est pas lancée.",
                ) from erreur

            probleme: str | None = None
            try:
                if not chemin.is_file():
                    raise ValueError("Fichier de sauvegarde absent.")
                if _empreinte(chemin) != fiche["empreinte"]:
                    raise ValueError("L’empreinte du fichier ne correspond plus à sa fiche.")
                version = Database.verifier_fichier(chemin)
                if version > VERSION_SCHEMA_COURANTE:
                    raise ValueError(
                        f"Version de schéma {version} plus récente que celle de l’application "
                        f"({VERSION_SCHEMA_COURANTE})."
                    )
            except ValueError as erreur:
                probleme = str(erreur)
            if probleme is not None:
                with self.db.ecriture() as s:
                    SauvegardesRepository(s).restaurer_creer(
                        sauvegarde_id, securite.id, self._horodatage(), "ECHEC",
                    )
                raise ErreurMetier(
                    "SAUVEGARDE_INVALIDE",
                    f"La sauvegarde ne peut pas être restaurée : {probleme}",
                    {"sauvegarde_id": sauvegarde_id},
                )

            try:
                self.db.remplacer_par(chemin)
            except Exception:
                journal.exception("Échec du remplacement lors d’une restauration ; retour à l’état antérieur.")
                try:
                    self.db.remplacer_par(self.dossier / securite.nom_fichier)
                except Exception:
                    journal.exception("Le retour à l’état antérieur a aussi échoué.")
                raise ErreurMetier(
                    "INTERNE",
                    "La restauration a échoué pendant le remplacement des données.",
                ) from None

            # Réinscription des fiches dans la base restaurée (EF-SV-007) : le cliché
            # restauré précède la création des fiches de la cible et de la sécurité.
            with self.db.ecriture() as s:
                depot = SauvegardesRepository(s)
                existantes = {r["nom_fichier"] for r in depot.lister(None, 10_000)}
                cible_id = sauvegarde_id
                if fiche["nom_fichier"] not in existantes:
                    cible_id = depot.creer({
                        "nom_fichier": fiche["nom_fichier"],
                        "cree_le": fiche["cree_le"],
                        "type_sauvegarde": fiche["type_sauvegarde"],
                        "empreinte": fiche["empreinte"],
                        "version_schema": str(fiche["version_schema"]),
                        "taille_octets": int(fiche["taille_octets"]),
                    })
                securite_id = securite.id
                if securite.nom_fichier not in existantes:
                    securite_id = depot.creer({
                        "nom_fichier": securite.nom_fichier,
                        "cree_le": securite.cree_le,
                        "type_sauvegarde": securite.type_sauvegarde,
                        "empreinte": securite.empreinte,
                        "version_schema": str(securite.version_schema),
                        "taille_octets": securite.taille_octets,
                    })
                restauration_id = depot.restaurer_creer(
                    cible_id, securite_id, self._horodatage(), "REUSSIE",
                )
                ligne = depot.restauration_lire(restauration_id)
            return _vers_restauration(ligne)

    # ---------- EXP-01 / EXP-02 : transactions filtrées (CSV, Excel, PDF) ----------

    def transactions_filtrees(
        self,
        periode: str | None,
        debut,
        fin,
        compte_id: int | None,
        categorie_id: int | None,
        type_operation: str | None,
        statut: str | None,
    ) -> list[dict]:
        """Lignes d'export des transactions : mêmes filtres et conversions pour EXP-01 et EXP-02."""
        if statut is not None and statut not in ("ACTIVE", "ANNULEE"):
            raise validation("Statut inconnu.", "statut", valeurs_admises=["ACTIVE", "ANNULEE"])
        type_base: str | None = None
        if type_operation is not None:
            if type_operation == "A_QUALIFIER":
                type_base = "INCONNU"
            elif type_operation in TYPES_EXPORT:
                type_base = type_operation
            else:
                raise validation(
                    "Type d’opération inconnu.", "type_operation",
                    valeurs_admises=list(TYPES_EXPORT),
                )
        with self.db.lecture() as s:
            parametre = ParametreRepository(s).lire("periode_defaut")
            choisie = periodes.periode_choisie(
                periode, parametre.valeur if parametre else "MOIS_COURANT", debut, fin,
            )
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            devises = DeviseRepository(s).toutes()
            lignes = ExportsRepository(s).transactions({
                "debut": premier.isoformat(), "fin": dernier.isoformat(),
                "compte_id": compte_id, "categorie_id": categorie_id,
                "type_operation": type_base, "statut": statut,
            })

        resultat: list[dict] = []
        for ligne in lignes:
            devise = ligne["devise_code"]
            decimales = devises[devise].decimales if devise in devises else 2
            type_affiche = "A_QUALIFIER" if ligne["type_operation"] == "INCONNU" else ligne["type_operation"]
            resultat.append({
                "id": ligne["id"],
                "date_operation": ligne["date_operation"],
                "type_operation": type_affiche,
                "statut": ligne["statut"],
                "description": ligne["description"] or "",
                "compte": ligne["compte"] or "",
                "categorie": ligne["categorie"] or "",
                "nature": ligne["nature"] or "",
                "tiers": ligne["tiers"] or "",
                "montant": ecrire_montant(int(ligne["montant_mineur"]), decimales),
                "devise": devise,
            })
        return resultat

    def exporter_csv(
        self,
        periode: str | None,
        debut,
        fin,
        compte_id: int | None,
        categorie_id: int | None,
        type_operation: str | None,
        statut: str | None,
    ) -> bytes:
        """CSV UTF-8 des transactions filtrées (séparateur ';', BOM, CRLF)."""
        lignes = self.transactions_filtrees(
            periode, debut, fin, compte_id, categorie_id, type_operation, statut,
        )
        tampon = io.StringIO(newline="")
        redacteur = csv.writer(tampon, delimiter=";", lineterminator="\r\n")
        redacteur.writerow(list(COLONNES_TRANSACTIONS))
        for ligne in lignes:
            redacteur.writerow([
                ligne["id"], ligne["date_operation"], ligne["type_operation"],
                ligne["statut"], ligne["description"], ligne["compte"],
                ligne["categorie"], ligne["nature"], ligne["tiers"],
                ligne["montant"], ligne["devise"],
            ])
        return tampon.getvalue().encode("utf-8-sig")
