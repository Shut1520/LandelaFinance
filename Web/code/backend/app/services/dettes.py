"""Dettes, créances et remboursements ENG-01 à ENG-08."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant, lire_taux
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.dettes import DettesRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.parametres import DeviseRepository
from app.repositories.sources import SourceFinancementRepository
from app.services.saisie import ServiceSaisie
from app.services.taux import convertir_montant
from app.schemas.dettes import (
    EngagementEntree, EngagementSortie, ListeEngagements, ListeTiers,
    RemboursementEntree, TiersEntree, TiersModification, TiersSortie,
)
from app.utils.temps import iso_utc


class ServiceDettes:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _tiers_sortie(self, ligne: dict) -> TiersSortie:
        return TiersSortie(
            id=int(ligne["id"]), nom=ligne["nom"], type_tiers=ligne["type_tiers"],
            contact=ligne["contact"], note=ligne["note"], actif=bool(ligne["actif"]),
        )

    def _engagement_sortie(self, s: Session, ligne: dict) -> EngagementSortie:
        depot = DettesRepository(s)
        tiers = depot.tiers_lire(int(ligne["tiers_id"]))
        if tiers is None:
            raise non_trouve("Tiers", int(ligne["tiers_id"]))
        devise = DeviseRepository(s).toutes()[ligne["devise_code"]]
        restant = depot.engagement_restant(int(ligne["id"]))
        return EngagementSortie(
            id=int(ligne["id"]),
            sens=ligne["sens"],
            tiers=self._tiers_sortie(tiers),
            initial= {
                "montant": ecrire_montant(int(ligne["montant_initial_mineur"]), devise.decimales),
                "devise": ligne["devise_code"],
            },
            restant={
                "montant": ecrire_montant(restant, devise.decimales),
                "devise": ligne["devise_code"],
            },
            date_engagement=ligne["date_engagement"],
            echeance=ligne["echeance"],
            statut=ligne["statut"],
            operation_initiale_id=int(ligne["operation_initiale_id"]),
        )

    def _compte(self, s: Session, compte_id: int) -> dict:
        ligne = s.execute(text(
            "SELECT id, nom, actif FROM compte WHERE id=:id"
        ), {"id": compte_id}).mappings().first()
        if ligne is None:
            raise non_trouve("Compte", compte_id)
        if not ligne["actif"]:
            raise ErreurMetier("COMPTE_INACTIF", "Ce compte est désactivé : réactivez-le avant cette opération.")
        return dict(ligne)

    def _devise_compte(self, s: Session, compte_id: int, code: str) -> dict:
        devise = DeviseRepository(s).toutes().get(code)
        if devise is None or not devise.active:
            raise validation("Devise inconnue ou inactive.", "devise")
        tenu = s.execute(text(
            "SELECT 1 FROM compte_devise WHERE compte_id=:compte AND devise_code=:devise"
        ), {"compte": compte_id, "devise": code}).first()
        if tenu is None:
            raise ErreurMetier(
                "DEVISE_NON_TENUE", "Le compte ne tient pas cette devise.",
                {"champ": "devise", "devise": code},
            )
        return {"decimales": devise.decimales}

    def tiers_lister(self, texte: str | None, limite: int | None, curseur: str | None) -> ListeTiers:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            depot = DettesRepository(s)
            lignes = depot.tiers_liste(
                texte, None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeTiers(
                elements=[self._tiers_sortie(r) for r in gardees],
                curseur_suivant=suivant,
            )

    def tiers_creer(self, entree: TiersEntree) -> TiersSortie:
        nom = " ".join(entree.nom.split())
        if not nom:
            raise validation("Le nom du tiers est obligatoire.", "nom")
        with self.db.ecriture() as s:
            depot = DettesRepository(s)
            if depot.tiers_nom_pris(nom):
                raise validation("Un tiers porte déjà ce nom.", "nom")
            tiers_id = depot.tiers_creer(
                nom, entree.type_tiers,
                (entree.contact or "").strip() or None,
                (entree.note or "").strip() or None,
            )
            HistoriqueRepository(s).journaliser(
                "CREATION", "tiers", tiers_id,
                nouvelle={"nom": nom, "type_tiers": entree.type_tiers},
            )
            return self._tiers_sortie(depot.tiers_lire(tiers_id))

    def tiers_modifier(self, tiers_id: int, entree: TiersModification) -> TiersSortie:
        champs_entree = entree.model_dump(exclude_unset=True)
        if not champs_entree:
            raise validation("Indiquez au moins un champ à modifier.", "tiers")
        with self.db.ecriture() as s:
            depot = DettesRepository(s)
            ancien = depot.tiers_lire(tiers_id)
            if ancien is None:
                raise non_trouve("Tiers", tiers_id)
            champs: dict = {}
            if "nom" in champs_entree:
                nom = " ".join(champs_entree["nom"].split())
                if not nom:
                    raise validation("Le nom du tiers est obligatoire.", "nom")
                if depot.tiers_nom_pris(nom, tiers_id):
                    raise validation("Un tiers porte déjà ce nom.", "nom")
                champs["nom"] = nom
            if "contact" in champs_entree:
                champs["contact"] = (champs_entree["contact"] or "").strip() or None
            if "note" in champs_entree:
                champs["note"] = (champs_entree["note"] or "").strip() or None
            if "actif" in champs_entree:
                champs["actif"] = int(champs_entree["actif"])
            depot.tiers_modifier(tiers_id, champs)
            nouveau = depot.tiers_lire(tiers_id)
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "tiers", tiers_id,
                ancienne=ancien, nouvelle=nouveau,
            )
            return self._tiers_sortie(nouveau)

    def engagement_lister(
        self, sens: str, statut: str | None, tiers_id: int | None,
        limite: int | None, curseur: str | None,
    ) -> ListeEngagements:
        if statut is not None and statut not in ("EN_COURS", "SOLDE", "ANNULE"):
            raise validation("Statut d’engagement inconnu.", "statut")
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            depot = DettesRepository(s)
            lignes = depot.engagement_liste(
                sens, statut, tiers_id,
                None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeEngagements(
                elements=[self._engagement_sortie(s, r) for r in gardees],
                curseur_suivant=suivant,
            )

    def engagement_lire(self, sens: str, engagement_id: int) -> EngagementSortie:
        with self.db.lecture() as s:
            ligne = DettesRepository(s).engagement_lire(engagement_id)
            if ligne is None or ligne["sens"] != sens:
                raise non_trouve("Engagement", engagement_id)
            return self._engagement_sortie(s, ligne)

    def engagement_creer(self, sens: str, entree: EngagementEntree) -> EngagementSortie:
        with self.db.ecriture() as s:
            depot = DettesRepository(s)
            tiers = depot.tiers_lire(entree.tiers_id)
            if tiers is None:
                raise non_trouve("Tiers", entree.tiers_id)
            if not tiers["actif"]:
                raise validation("Le tiers est désactivé.", "tiers_id")
            compte = self._compte(s, entree.compte_id)
            devise = self._devise_compte(s, entree.compte_id, entree.devise)
            montant = lire_montant(entree.montant, devise["decimales"])
            if sens == "CREANCE":
                solde = s.execute(text(
                    "SELECT solde_mineur FROM v_solde_compte "
                    "WHERE compte_id=:compte AND devise_code=:devise"
                ), {"compte": entree.compte_id, "devise": entree.devise}).scalar_one()
                if int(solde) < montant:
                    raise ErreurMetier(
                        "FONDS_INSUFFISANTS", "Fonds insuffisants pour accorder ce prêt.",
                        {
                            "disponible": ecrire_montant(int(solde), devise["decimales"]),
                            "demande": ecrire_montant(montant, devise["decimales"]),
                        },
                    )

            date_operation = (
                entree.date_engagement.isoformat()
                if entree.date_engagement is not None
                else iso_utc(self.horloge())[:10]
            )
            type_operation = "ENGAGEMENT_INITIAL"
            result = s.execute(text(
                "INSERT INTO operation "
                "(type_operation, date_operation, description, montant_mineur, devise_code) "
                "VALUES (:type, :date, :description, :montant, :devise) RETURNING id"
            ), {
                "type": type_operation, "date": date_operation,
                "description": entree.description,
                "montant": montant, "devise": entree.devise,
            })
            operation_id = int(result.scalar_one())
            mouvement = montant if sens == "DETTE" else -montant
            s.execute(text(
                "INSERT INTO mouvement_compte "
                "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {
                "operation": operation_id, "compte": entree.compte_id,
                "montant": mouvement, "devise": entree.devise,
                "date": date_operation,
            })
            if sens == "DETTE":
                SourceFinancementRepository(s).creer(
                    entree.compte_id, operation_id, "DETTE", montant,
                    entree.devise, entree.description or "Prêt reçu",
                )
            engagement_id = depot.engagement_creer(
                sens, entree.tiers_id, montant, entree.devise,
                date_operation,
                None if entree.echeance is None else entree.echeance.isoformat(),
                operation_id, entree.description,
            )
            HistoriqueRepository(s).journaliser(
                "CREATION", "engagement", engagement_id,
                nouvelle={
                    "sens": sens, "tiers_id": entree.tiers_id,
                    "montant_initial_mineur": montant,
                    "devise_code": entree.devise,
                    "operation_initiale_id": operation_id,
                },
            )
            ligne = depot.engagement_lire(engagement_id)
            return self._engagement_sortie(s, ligne)

    def remboursement(
        self, sens: str, engagement_id: int, entree: RemboursementEntree,
    ):
        with self.db.ecriture() as s:
            depot = DettesRepository(s)
            engagement = depot.engagement_lire(engagement_id)
            if engagement is None or engagement["sens"] != sens:
                raise non_trouve("Engagement", engagement_id)
            if engagement["statut"] != "EN_COURS":
                raise ErreurMetier("ETAT_INVALIDE", "Cet engagement n’est pas en cours.")

            self._compte(s, entree.compte_id)
            compte_devise = self._devise_compte(s, entree.compte_id, entree.devise)
            montant_compte = lire_montant(entree.montant, compte_devise["decimales"])
            solde = s.execute(text(
                "SELECT solde_mineur FROM v_solde_compte "
                "WHERE compte_id=:compte AND devise_code=:devise"
            ), {"compte": entree.compte_id, "devise": entree.devise}).scalar_one()
            if sens == "DETTE" and int(solde) < montant_compte:
                raise ErreurMetier(
                    "FONDS_INSUFFISANTS", "Fonds insuffisants pour ce remboursement.",
                    {
                        "disponible": ecrire_montant(int(solde), compte_devise["decimales"]),
                        "demande": ecrire_montant(montant_compte, compte_devise["decimales"]),
                    },
                )

            devise_engagement = engagement["devise_code"]
            devise_compte = entree.devise
            ponctuel = lire_taux(entree.taux) if entree.taux else None
            conversion_id = None
            taux_x10000 = None
            origine_taux = None
            taux_compte = None
            if devise_compte == devise_engagement:
                montant_applique = montant_compte
            else:
                conversion = convertir_montant(
                    s, montant_compte, devise_compte, devise_engagement, ponctuel,
                )
                montant_applique = conversion.montant_cible_mineur
                taux_x10000 = conversion.taux_x10000
                taux_compte = conversion.taux
                origine_taux = "SAISI" if ponctuel is not None else "COURANT"

            restant = depot.engagement_restant(engagement_id)
            excedent_applique = montant_applique - restant
            if montant_applique > restant:
                if entree.excedent == "REFUSER":
                    raise ErreurMetier(
                        "EXCEDENT_REMBOURSEMENT",
                        "Le remboursement dépasse le montant restant.",
                        {
                            "restant": ecrire_montant(restant, compte_devise["decimales"]),
                            "demande": ecrire_montant(montant_applique, compte_devise["decimales"]),
                        },
                    )
                montant_applique = restant

            date_operation = entree.date_operation or iso_utc(self.horloge())
            type_operation = "REMBOURSEMENT_ENGAGEMENT"
            result = s.execute(text(
                "INSERT INTO operation "
                "(type_operation, date_operation, description, montant_mineur, devise_code) "
                "VALUES (:type, :date, :description, :montant, :devise) RETURNING id"
            ), {
                "type": type_operation, "date": date_operation,
                "description": f"Remboursement — engagement {engagement_id}",
                "montant": montant_compte, "devise": devise_compte,
            })
            operation_id = int(result.scalar_one())

            mouvement = -montant_compte if sens == "DETTE" else montant_compte
            s.execute(text(
                "INSERT INTO mouvement_compte "
                "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {
                "operation": operation_id, "compte": entree.compte_id,
                "montant": mouvement, "devise": devise_compte,
                "date": date_operation,
            })

            if devise_compte != devise_engagement:
                decimales_engagement = DeviseRepository(s).toutes()[devise_engagement].decimales
                c = s.execute(text(
                    "INSERT INTO conversion "
                    "(operation_id, devise_source, montant_source_mineur, devise_cible, "
                    "montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) "
                    "VALUES (:operation, :source, :montant_source, :cible, :montant_cible, "
                    ":base, :taux, :origine, :taux_id) RETURNING id"
                ), {
                    "operation": operation_id,
                    "source": devise_compte,
                    "montant_source": montant_compte,
                    "cible": devise_engagement,
                    "montant_cible": montant_applique,
                    "base": "USD" if devise_compte == "USD" else "CDF",
                    "taux": taux_x10000,
                    "origine": origine_taux,
                    "taux_id": None if taux_compte is None else taux_compte.id,
                })
                conversion_id = int(c.scalar_one())
            else:
                conversion_id = None

            depot.remboursement_ajouter(
                operation_id, engagement_id, montant_applique, conversion_id,
            )
            depot.engagement_solder_si_necessaire(engagement_id)

            if entree.excedent == "QUALIFIER" and excedent_applique > 0:
                inverse = montant_applique
                if devise_compte != devise_engagement:
                    inverse_conversion = convertir_montant(
                        s, montant_applique, devise_engagement, devise_compte, ponctuel,
                    )
                    inverse = inverse_conversion.montant_cible_mineur
                montant_inconnu = max(0, montant_compte - inverse)
                if montant_inconnu > 0:
                    result = s.execute(text(
                        "INSERT INTO operation "
                        "(type_operation, date_operation, description, montant_mineur, devise_code) "
                        "VALUES ('INCONNU', :date, 'Excédent de remboursement à qualifier', :montant, :devise) RETURNING id"
                    ), {
                        "date": date_operation,
                        "montant": montant_inconnu,
                        "devise": devise_compte,
                    })
                    inconnu_id = int(result.scalar_one())
                    mouvement_inconnu = -montant_inconnu if sens == "DETTE" else montant_inconnu
                    s.execute(text(
                        "INSERT INTO mouvement_compte "
                        "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                        "VALUES (:operation, :compte, :montant, :devise, :date)"
                    ), {
                        "operation": inconnu_id, "compte": entree.compte_id,
                        "montant": mouvement_inconnu, "devise": devise_compte,
                        "date": date_operation,
                    })
                    s.execute(text(
                        "INSERT INTO lien_operation "
                        "(operation_origine_id, operation_liee_id, type_lien) "
                        "VALUES (:origine, :liee, 'EXCEDENT_DE')"
                    ), {"origine": operation_id, "liee": inconnu_id})

            HistoriqueRepository(s).journaliser(
                "CREATION", "remboursement_engagement", operation_id,
                nouvelle={
                    "engagement_id": engagement_id,
                    "montant_applique_mineur": montant_applique,
                    "devise_engagement": devise_engagement,
                    "devise_compte": devise_compte,
                },
            )
            return ServiceSaisie(self.db, self.horloge)._sortie(s, operation_id)
