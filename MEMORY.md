# Mémoire FinTrack

Dernière mise à jour : 8 décembre 2026

## Projet

FinTrack est une application locale de gestion financière personnelle en français. Cible actuelle : MVP en cinq lots, monolithe modulaire avec backend FastAPI + SQLite et frontend React + Vite.

## Architecture

- Backend : Python 3.12, FastAPI, SQLite, SQLAlchemy 2.1, transactions explicites, montants en unités mineures en base, texte aux frontières API.
- Frontend : React 19, Vite, React Router, TanStack Query, React Hook Form, Vitest.
- Contrat principal : `openapi.yaml` V1.1, 107 points d'entrée.
- Base : `schema.sql` chargé au premier démarrage, migrations numérotées par évolution.
- Authentification : sessions obligatoires dès le lot 1.
- Style : cahier de comptes, fond papier, encre bleue pour actions/liens, graphite pour texte, rouge pour refus/annulation, surligneur pour actif.

## État vérifié

- Documentation, conception, contrat API, MLD, architecture et planification sont largement rédigés.
- Socle backend, frontend, données initiales et auth existent.
- Le lot 1 est implémenté : comptes/devises, catégories/qualification, saisie, sources de financement, historique/réaffectation et tableau de bord.
- Les dépenses exigent des fonds disponibles et des sources enregistrées ; les nouvelles dépenses peuvent répartir les montants entre sources, et les annulations rendent leur capacité.
- Le tableau de bord garde les totaux dans leur devise d’origine et signale les conversions indisponibles au lieu d’afficher un faux zéro.
- Validation de fin de lot : suite backend complète réussie ; 14 fichiers frontend et 103 tests réussis ; lint et build frontend réussis ; workflow CI GitHub ajouté.
- Les maquettes Figma restent à compléter pour la gestion des catégories, les paramètres et la réaffectation des sources. Leur implémentation fonctionnelle ne signifie pas que ces écrans ont été dessinés ou validés dans Figma.
- Les finitions du lot 1 sont livrées.
- Épargne (lot 2) validée : tests backend ciblés Épargne/Tableau de bord/Saisie réussis, test frontend Épargne/Tableau de bord réussi, lint frontend réussi, build frontend réussi, OpenAPI YAML valide. Les maquettes dédiées restent à dessiner/valider.
- Dettes et créances (lot 2) validées : TIE-01 à TIE-03 et ENG-01 à ENG-08 implémentés côté backend et frontend. Les dettes sont des entrées hors revenu avec source DETTE ; les créances sont des sorties hors dépense ; les remboursements sont spécialisés, soldent automatiquement les engagements et peuvent produire un excédent à qualifier. Tests backend/frontend, lint, build et OpenAPI YAML validés. Commit `37cedbc`. Maquettes dédiées à dessiner/valider.
- Budgets (lot 2) validés : BUD-01 à BUD-06 implémentés côté backend et frontend. Budgets globaux ou par catégorie, périodes/devises, seuil d’alerte, suivi des dépenses actives, historique des versions et clôture en fin de période. Les dépassements restent informatifs et ne bloquent pas les dépenses. Tests backend/frontend, lint, build et OpenAPI YAML validés. Maquettes dédiées à dessiner/valider.
- Alertes et paramètres (lot 2) validés : ALE-01 à ALE-03 et paramètres associés implémentés. Évaluation des seuils et dépassements budgétaires, niveaux gradués, historique d’évolution, résolution automatique et centre d’alertes responsive. Les notifications externes restent hors MVP. Tests backend/frontend, lint, build et OpenAPI YAML validés. Commit `6dd785c`.
- Analyses (lot 2) validées : ANA-01 (`GET /api/v1/analyses/depenses`) implémenté côté backend et frontend. Groupement par catégorie, nature, compte ou mois ; dépenses nettes des remboursements par défaut ; classement décroissant ; conversion dans la devise de référence et `null` explicite si le taux manque. Page React responsive avec période, groupement, bascule net, total, ventilation et pourcentages d’affichage. Tests backend et frontend, lint, build et OpenAPI YAML validés. Maquette Figma dédiée à dessiner/valider. Écarts INC-18 à INC-22 consignés.

## Maquette Figma

- Fichier : « FinTrack — Wireframes lot 1 ».
- Lien : https://www.figma.com/design/PsAJseZWMSczufkz41cNe2
- Page principale : `Maquettes lot 1`, nœud `14:2`.
- Fondations : nœud `14:3`.
- Variantes déclarées : ordinateur 1280 px et téléphone 390 px.
- Douze écrans lot 1 : connexion, premier lancement, tableau de bord, comptes, nouveau compte, taux de change, nouvelle dépense, nouveau revenu, nouveau transfert, historique, détail d'une opération, confirmation d'annulation.
- Trois écrans restent absents : modification avec réaffectation des sources, gestion des catégories, paramètres. Ces écrans sont à produire lors des modules concernés.

## Interfaces restant à concevoir

Inventaire tiré du contrat OpenAPI et de `repartition_par_module.md`. Le planning compte 28 maquettes : 26 pour le MVP (lots 1 à 4) et 2 pour le lot 5, hors MVP. Une interface peut déjà exister dans React et rester à dessiner ou valider dans Figma. Les descriptions ci-dessous sont centralisées dans cette mémoire ; elles ne signifient pas que les maquettes sont déjà réalisées.

Direction commune : conserver le style « cahier de comptes » (papier, bleu d’encre, graphite, trait rouge et surligneur jaune), les typographies Literata et Schibsted Grotesk, et les composants Figma existants. Prévoir les versions ordinateur (1280 px) et téléphone (390 px), les états de chargement, vide, erreur et confirmation appropriés, et reprendre les règles métier et les champs du contrat plutôt que d’inventer des comportements d’interface.

### Lot 1 — 3 maquettes restantes

1. **Gestion des catégories** — registre filtrable des catégories par type et état, avec création, renommage, activation et désactivation. Distinguer les catégories système des catégories personnalisées et rendre visibles les états inactifs.
2. **Paramètres** — formulaire des préférences déjà prises en charge : devise de référence, période par défaut, délai d’inactivité, tolérance de doublon et seuil d’alerte budgétaire. Regrouper les réglages par usage, afficher les limites admises et rendre explicites l’enregistrement et les erreurs de validation.
3. **Modification d’une opération et réaffectation des sources** — vue d’édition avec les informations actuelles, le motif obligatoire et une répartition modifiable entre sources disponibles. Présenter clairement l’impact avant confirmation et permettre de distinguer les valeurs initiales des changements.

### Lot 2 — 10 maquettes restantes

1. **Épargne — synthèse et objectifs** — soldes d’épargne par devise, objectifs et progression, statut et projection au rythme net moyen. Le compte réel et les montants disponibles restent distincts des objectifs afin de ne pas présenter l’épargne comme une dépense.
2. **Épargne — contribution ou retrait** — formulaire de transfert lié à un objectif, avec compte, montant, devise et sens du mouvement, puis historique associé. Afficher les fonds disponibles et les erreurs de solde sans traiter le transfert comme un revenu ou une dépense.
3. **Dettes et créances — liste** — registre filtrable des engagements, séparant dette et créance, avec tiers, montants, échéances et états de règlement.
4. **Dettes et créances — nouvel engagement** — formulaire de création du tiers ou de sélection d’un tiers existant, du type d’engagement, du principal, de la devise et des informations d’échéance prévues au contrat.
5. **Dettes et créances — détail et remboursement** — détail du solde restant, des mouvements et remboursements ; action de remboursement avec montant, compte et devise, y compris les retours d’erreur ou excédents.
6. **Budgets — liste et suivi** — budgets par période, devise et catégorie éventuelle, dépenses consommées, progression et niveaux d’alerte ; rendre les dépassements informatifs, sans bloquer la saisie.
7. **Budgets — définition ou modification** — formulaire de création et de modification avec portée, période, devise, montant et limites par catégorie ; expliciter qu’une modification en cours de période crée une nouvelle version.
8. **Budgets — détail** — consommation et dépenses prises en compte, limites, projection, versions et action de clôture lorsque disponible.
9. **Centre d’alertes** — liste des alertes budgétaires avec niveau, contexte, état courant et évolution historique ; filtres et action d’évaluation à la demande cohérents avec l’interface livrée.
10. **Analyse des dépenses** — sélection de période et regroupement (catégorie, nature, compte ou mois), indicateurs et ventilation des dépenses, avec montants et devises clairement identifiés et sans conversion présentée comme zéro si le taux manque.

### Lot 3 — 9 maquettes restantes

1. **Paiements partiels** — détail d’une dépense et registre des paiements déjà effectués, reste à payer et action d’ajout d’un paiement partiel.
2. **Remboursement d’une dépense** — formulaire rattaché à la dépense d’origine, compte, montant, devise et date ; montrer le remboursement comme réduction de la dépense nette, sans modifier l’opération d’origine.
3. **Opérations « À qualifier »** — liste des mouvements en attente et formulaire de qualification en revenu ou dépense, avec catégorie et nature. Garder visible leur état non qualifié ; ils affectent le solde mais restent exclus des totaux de revenus, dépenses et budgets jusqu’à qualification.
4. **Décision sur un doublon** — comparaison côte à côte des deux opérations similaires et choix explicite « légitime » ou « fusionnée » ; expliquer que la seconde opération est annulée et tracée, jamais supprimée.
5. **Prévisions — liste et occurrences** — liste filtrable par état et dates, avec échéances, montants estimés, récurrences et actions disponibles. Les occurrences futures sont calculées à la demande, pas affichées comme opérations réelles.
6. **Prévisions — création ou modification** — formulaire de montant, devise, catégorie, échéance et frais prévus, avec paramètres de récurrence (fréquence, début/fin et règles de calendrier). Prévoir reporter, suspendre, reprendre et annuler selon l’état.
7. **Analyses — petites dépenses et dépenses répétitives** — résultats détectés avec période et détails des opérations, sans suggérer qu’une détection est une opération nouvelle.
8. **Analyses — comparaison de périodes** — choix des deux périodes et présentation comparable des indicateurs, variations et répartitions, avec devise et limites de conversion explicites.
9. **Rapports — bilan mensuel et synthèse annuelle** — vues de synthèse par période, navigables entre mois/années, avec montants, tendances et principaux postes ; génération à la demande.

### Lot 4 — 4 maquettes restantes

1. **Sauvegardes** — liste des sauvegardes, date et statut, action de sauvegarde manuelle, téléchargement et réglage de la fréquence automatique via les paramètres existants.
2. **Restauration et journal** — choix d’une sauvegarde, confirmation explicite de l’action, explication de la sauvegarde de sécurité et du contrôle d’intégrité, puis résultat ; accès au journal des restaurations.
3. **Changement de mot de passe** — formulaire sécurisé avec vérification du mot de passe actuel et saisie/confirmation du nouveau mot de passe, messages de validation et résultat de l’opération.
4. **Récupération d’accès** — parcours guidé utilisant le code de récupération, saisie lisible des groupes de caractères et retours explicites en cas de code invalide ou de réussite.

L’export CSV du lot 4 est une action filtrable selon la période et les critères de transactions du contrat ; le planning ne le compte pas comme un écran séparé. À concevoir comme une action dans l’interface d’historique/export, avec confirmation ou retour de téléchargement.

### Lot 5 — 2 maquettes hors MVP

1. **Notifications externes** — écran de configuration des notifications selon les options réellement exposées par le contrat ; distinguer activation, paramètres et état de configuration, sans suggérer que l’envoi est disponible avant l’implémentation.
2. **Export Excel ou PDF** — formulaire de sélection du rapport (mensuel, annuel ou transactions), du format et de la période pertinente, avec action de génération et retour de téléchargement.

## Écarts connus

- INC-02 : remplacer les exemples de catégories obsolètes dans les maquettes.
- INC-03 : revenus en Graphite, pas en bleu.
- INC-04 : format français avec espace des milliers.
- INC-05 : navigation active au surligneur.
- INC-06 : déconnexion en bas de la barre latérale.
- INC-07 : texte de récupération lisible.
- INC-12 : fond papier sur le téléphone de l'écran Connexion.
- INC-14 à INC-17 : décisions de réalisation à reporter ou aligner dans certains contrats/documents.
- INC-18 à INC-22 : analyses (libellé de groupe, pourcentage dérivé par l’interface, « plus forte hausse » reportée à ANA-03), conversion des totaux de période au taux courant plutôt qu’au taux de chaque opération (§12.11) et conversion des remboursements dans `v_depense_nette` (INC-22 résolu par la migration 004).
- INC-23 à INC-26 : saisie avancée — mapping `A_QUALIFIER`/`INCONNU` et `OperationAQualifier`, critères et `description_similaire` des doublons, report de champs OPE-12, modèle de paiement initial et devise de contrôle (tous résolus dans le contrat 1.2.0 et le code).
- INC-27 à INC-31 : prévisions — occurrences matérialisées bornées par PRV-10 (366 j / 500), `prevision_reglement` et restant/dépassement (résolus, contrat 1.3.0 + migration 005) ; fréquences quotidienne/personnalisée et dépense répartie entre plusieurs prévisions différées ; jours non ouvrés = samedi/dimanche réglables.

## Décisions prioritaires

- Authentification avancée au lot 1.
- Schéma complet chargé dès le lot 1.
- Tableau de bord de base au lot 1.
- Paramètres avancés au lot 1.
- Comptes et devises sont le socle réalisé avant Saisie et Historique.

## Modules livrés

- Catégories et qualification (UC-010 à UC-012).
- Backend : routes CAT-01 à CAT-05 ajoutées, plus qualification OPE-13.
- Frontend : page Gestion des catégories responsive ajoutée avec filtres, création, renommage, désactivation et réactivation.
- Validation ciblée backend et frontend réussie.
- Paquet UX conservé partiel tant que la maquette Figma dédiée n'est pas dessinée.

- Saisie des opérations (UC-013 à UC-016) : routes revenus, dépenses, simulation des fonds et transferts, page responsive unifiée.
- Validation complète précédente : backend réussie, frontend 12 fichiers et 97 tests réussis, lint et build réussis.
- Historique et corrections (UC-022 à UC-028) : liste/recherche, détail, modification motivée, annulation irréversible, réaffectation, événements et actions refusées.
- Validation précédente : frontend 13 fichiers et 99 tests réussis, suites backend complètes, lint et build réussis.
- Tableau de bord (UC-029 à UC-030) : synthèse, patrimoine, revenus, dépenses nettes, répartition par catégorie et évolution.
- Compléments de fin de lot : sources de financement CPT-10, réaffectation dans l’historique, migrations SQLite et CI GitHub.
- Validation complète : frontend 14 fichiers et 103 tests réussis, suite backend complète, lint et build réussis.
- Épargne (UC-031 à UC-035) : objectifs liés à des comptes d’épargne réels, contributions/retraits sous forme de transferts, projection au rythme net moyen, synthèse disponible/épargne libre et intégration du tableau de bord. Commit `c8afece`.
- Dettes et créances (UC-036 à UC-039) : tiers, dettes, créances, remboursements spécialisés, conversions, excédents et soldage automatique. Commit `37cedbc`.
- Budgets (UC-040 à UC-043) : budgets globaux ou par catégorie, versions, suivi des dépenses, projection, seuil d’alerte et clôture.
- Alertes et paramètres (UC-044 à UC-046) : seuil d’alerte, évaluation des budgets, évolution des alertes, résolution automatique et paramètres configurables.
- Analyses (UC-052) : ANA-01, analyse des dépenses par catégorie, nature, compte ou mois, nette des remboursements, conversion en devise de référence et page responsive.
- Saisie avancée (L3-TR, UC-017 à UC-021) terminée le 11/12/2026 : contrat `openapi.yaml` aligné en 1.2.0 (décisions D1–D7, commit `cbe68f2`), puis paiement initial partiel (OPE-02), paiements partiels multi-devises (OPE-05), remboursements de dépense avec excédent qualifiable (OPE-07, migration 004), qualification complète de six natures (OPE-10), doublons avec `description_similaire` et report de champs à la fusion (OPE-11/OPE-12). Validations : 262 tests backend, 119 tests frontend (21 fichiers), lint et build réussis, YAML valide. Incidents INC-22 à INC-26 consignés ; les écrans sont réalisés en React (Figma abandonné, paquet UX conservé `partiel`).
- Prévisions et récurrences (L3-PV, UC-048 à UC-051) terminée le 11/12/2026 : contrat `openapi.yaml` aligné en 1.3.0 (commit `df9069e`), puis PRV-01 à PRV-11 — création avec récurrence et frais prévus, occurrences matérialisées à la demande bornée (366 jours / 500, index unique), modification/report/suspension/reprise/annulation avec portée, réalisation par paiements partiels multi-devises (`prevision_reglement`, migration 005, schéma v5), états `EN_RETARD` par le planificateur interne S-06 (démarrage + tableau de bord). Validations : 288 tests backend, 122 tests frontend (22 fichiers), lint et build réussis, YAML valide (89 chemins). Incidents INC-27 à INC-31 consignés ; écrans React réalisés (paquet UX `partiel`, S-06 `partiel`).
- Analyses et rapports (L3-AN, UC-053 à UC-056) terminée le 11/12/2026 : contrat `openapi.yaml` aligné en 1.4.0 (commit `9a90c86`, décisions D-AN-1 à D-AN-6), puis ANA-02 (petites dépenses et dépenses répétitives, seuil paramétrable 5,00 en devise de référence, migration 006, schéma v6), ANA-03 (comparaison A/B, ventilation réelles/planifiées/non planifiées/prévisionnelles, dépassements récurrents), RAP-01 (bilan mensuel) et RAP-02 (synthèse annuelle), chiffres nets identiques au tableau de bord (CA-RA-01, INC-33 corrigé) ; ANA-01 enrichi de `groupe`/`libelle`/`pourcentage` (INC-19/INC-20 résolus). Validations : 314 tests backend, 134 tests frontend (24 fichiers), lint et build réussis, YAML valide (89 chemins). Incidents INC-32 à INC-36 consignés (INC-21 différé) ; écrans React réalisés sur trois écrans (paquet UX `partiel`).
- Sauvegarde, restauration, export et accès (L4-SA, UC-057 à UC-061 et UC-063 à UC-066) terminée le 13/12/2026 : contrat `openapi.yaml` aligné en 1.5.0 (commit `8049d33`, décisions D-SV-1 à D-SV-6), puis SAV-01 à SAV-06 et EXP-01 — sauvegarde en ligne SQLite avec empreinte SHA-256 et idempotence, téléchargement vérifié, restauration atomique en cinq temps (confirmation, sauvegarde de sécurité, contrôles d’intégrité, remplacement du fichier, réinscription des fiches), sauvegarde automatique branchée au planificateur S-06 (SAV-04), export CSV tableur (`;`, BOM, annulées incluses) ; migration 007 (`taille_octets`, schéma v7). L’authentification (AUT-01 à AUT-06) était déjà livrée au lot 1. Validations : 323 tests backend, 139 tests frontend (25 fichiers), lint et build réussis, YAML valide. Incidents INC-37 à INC-39 consignés ; écran React `/sauvegardes` réalisé (paquet UX `partiel`).
- Lot 5 (UC-062 export Excel/PDF, UC-047 notifications externes) terminé le 14/12/2026 : contrat `openapi.yaml` aligné en 1.6.0 (commit `766ab24`, décisions D-L5-1 à D-L5-6), puis EXP-02 (`GET /export/rapport`, XLSX via openpyxl et PDF via reportlab, mêmes chiffres que RAP-01/RAP-02/EXP-01, filtres transactions alignés) et ALE-04/ALE-05 (`/notifications-externes` : configuration persistée désactivée par défaut, journal append-only `NON_ENVOYEE` sans connecteur, migration 008, schéma v8). Validations : 335 tests backend, 144 tests frontend (25 fichiers), lint et build réussis, YAML valide (89 chemins). Incidents INC-40/INC-41 consignés ; boutons d’export sur les rapports et section Paramètres notifications réalisés (paquets UX `partiels`). La V1 est complète : 66/66 cas d’utilisation.

## Règles Git

- Aucun nom d’assistant ni co-auteur n’est ajouté aux commits.
- Les commits utilisent uniquement l’identité Git configurée pour l’utilisateur.

## État actuel

Le lot 1 est terminé. Les modules Épargne, Dettes et créances, Budgets, Alertes et paramètres puis Analyses sont livrés dans le lot 2 ; le lot 2 est donc fonctionnellement complet, même si ses maquettes Figma restent à dessiner. La Saisie avancée (L3-TR) est terminée : le contrat `openapi.yaml` 1.2.0 a été aligné avant implémentation (décisions D1–D7 confirmées, commit `cbe68f2`), puis OPE-02 (paiement initial), OPE-05, OPE-07, OPE-10 et le report de champs d’OPE-12 ont été implémentés et testés avec le reste du module (262 tests backend, 119 tests frontend, lint et build validés) ; les écarts sont consignés dans `Web/Documentations/incoherences.md` (INC-22 à INC-26 résolus) et dans `Web/Documentations/05_UI_UX/1_WireFrame/L3-TR-UX.md`. Prévisions et récurrences (L3-PV) est terminée : contrat 1.3.0 aligné (`df9069e`), PRV-01 à PRV-11 implémentés avec migration 005 et planificateur S-06 (288 tests backend, 122 tests frontend, lint et build validés) ; écarts INC-27 à INC-31 dans le registre et écrans décrits dans `Web/Documentations/05_UI_UX/1_WireFrame/L3-PV-UX.md`. Les maquettes Figma ne sont plus produites : le développement se fait directement à partir du contrat et des spécifications locales. Analyses et rapports (L3-AN) est terminée : contrat 1.4.0 aligné (`9a90c86`), ANA-02/ANA-03/RAP-01/RAP-02 implémentés avec migration 006 (314 tests backend, 134 tests frontend, lint et build validés) ; écarts INC-32 à INC-36 dans le registre et écrans décrits dans `Web/Documentations/05_UI_UX/1_WireFrame/L3-AN-UX.md`. Sauvegarde, export et accès (L4-SA) est terminée : contrat 1.5.0 aligné (`8049d33`), SAV-01 à SAV-06 et EXP-01 implémentés avec migration 007 et sauvegarde automatique par S-06 (323 tests backend, 139 tests frontend, lint et build validés) ; écarts INC-37 à INC-39 dans le registre et écrans décrits dans `Web/Documentations/05_UI_UX/1_WireFrame/L4-SA-UX.md`. Le MVP des lots 1 à 4 est fonctionnellement complet, et le lot 5 est terminé : EXP-02 et ALE-04/ALE-05 implémentés avec migration 008 (335 tests backend, 144 tests frontend, lint et build validés) ; écarts INC-40/INC-41 dans le registre et écrans décrits dans `Web/Documentations/05_UI_UX/1_WireFrame/L5-UX.md`. La V1 est complète (66/66 cas d’utilisation). La version web passe à PostgreSQL uniquement : le module M0 est réalisé (`FINTRACK_DATABASE_URL` normalisée vers `postgresql+psycopg://`, driver `psycopg 3`, PostgreSQL local `docker compose`, `.env.example`, script de vérification et tests de configuration, 341 tests backend) ; le module M1 (noyau base) est réalisé : `DatabasePostgres` (`app/core/database_postgres.py`) fournit le moteur SQLAlchemy/psycopg 3, les transactions, la table `schema_version` et l’application des migrations `database/migrations_postgres/NNN_*.sql`, avec tests unitaires et test d’intégration sur base jetable (`FINTRACK_TEST_DATABASE_URL`) ; 346 tests backend réussis, 2 tests d’intégration ignorés par défaut et réussis sur un PostgreSQL 18.4 temporaire. Le module M2 (schéma PostgreSQL et basculement du moteur) reste à faire ; SQLite reste branché en attendant et réservé à la future version exécutable locale.
