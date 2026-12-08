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

## Maquette Figma

- Fichier : « FinTrack — Wireframes lot 1 ».
- Lien : https://www.figma.com/design/PsAJseZWMSczufkz41cNe2
- Page principale : `Maquettes lot 1`, nœud `14:2`.
- Fondations : nœud `14:3`.
- Variantes déclarées : ordinateur 1280 px et téléphone 390 px.
- Douze écrans lot 1 : connexion, premier lancement, tableau de bord, comptes, nouveau compte, taux de change, nouvelle dépense, nouveau revenu, nouveau transfert, historique, détail d'une opération, confirmation d'annulation.
- Trois écrans restent absents : modification avec réaffectation des sources, gestion des catégories, paramètres. Ces écrans sont à produire lors des modules concernés.

## Écarts connus

- INC-02 : remplacer les exemples de catégories obsolètes dans les maquettes.
- INC-03 : revenus en Graphite, pas en bleu.
- INC-04 : format français avec espace des milliers.
- INC-05 : navigation active au surligneur.
- INC-06 : déconnexion en bas de la barre latérale.
- INC-07 : texte de récupération lisible.
- INC-12 : fond papier sur le téléphone de l'écran Connexion.
- INC-14 à INC-17 : décisions de réalisation à reporter ou aligner dans certains contrats/documents.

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

## Règles Git

- Aucun nom d’assistant ni co-auteur n’est ajouté aux commits.
- Les commits utilisent uniquement l’identité Git configurée pour l’utilisateur.

## État actuel

Le lot 1 est terminé. Les modules Épargne, Dettes et créances, Budgets puis Alertes et paramètres sont livrés dans le lot 2. Les maquettes Figma dédiées restent à dessiner/valider. Prochain module : Prévisions et récurrences (lot 3).
