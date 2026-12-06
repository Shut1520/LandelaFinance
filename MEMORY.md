# Mémoire FinTrack

Dernière mise à jour : 6 décembre 2026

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
- Backend contient les modules authentification, paramètres, comptes, devises et taux.
- Frontend contient authentification, comptes, mouvements, taux, paramètres et pages de navigation.
- Tableau de bord, transactions, saisie, catégories et historique restent principalement des écrans en construction ou des modules à livrer.
- Les paquets de lot 1 montrent déjà une implémentation partielle du module Comptes.
- Validation backend : 196 tests passent, avec une couverture totale déclarée de 98 %.
- Validation frontend : 10 fichiers de tests passent, 92 tests au total.
- Git : les cinq derniers commits sont consacrés aux socles, à l'accès, aux paramètres et au module Comptes.
- L'espace de travail contient seulement les nouveaux fichiers `.copilot/` et `MEMORY.md` comme modifications non suivies.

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

## Prochain module recommandé
Modules livrés :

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
- Validation complète : frontend 14 fichiers et 101 tests réussis, suite backend complète, lint et build réussis.

Le noyau du lot 1 est terminé. Prochaine étape hors MVP : Lot 2 — Épargne.
