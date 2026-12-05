# Répartition du travail par module et par lot

Version 1.0 du 19 octobre 2026. Source : cas d’utilisation V1.2 (66 cas), spécification de l’API V1.0 (107 points d’entrée), MLD V1.1 (38 tables), maquettes du lot 1.

Ce document répartit les 12 modules de conception sur les 5 lots. Il ne donne pas de dates : la durée dépend de ton temps disponible. Les tailles sont relatives (S, M, L), calculées d’après le nombre de cas d’utilisation traités dans le lot.

## 1. Vue d’ensemble

| Module | Lot 1 | Lot 2 | Lot 3 | Lot 4 | Lot 5 | Total |
|---|---|---|---|---|---|---|
| Comptes et devises | 9 |  |  |  |  | 9 |
| Catégories et qualification | 3 |  |  |  |  | 3 |
| Saisie des opérations | 4 |  | 5 |  |  | 9 |
| Historique et corrections | 7 |  |  |  |  | 7 |
| Tableau de bord | 2 |  |  |  |  | 2 |
| Épargne |  | 5 |  |  |  | 5 |
| Dettes et créances |  | 4 |  |  |  | 4 |
| Budgets |  | 4 |  |  |  | 4 |
| Alertes et paramètres |  | 3 |  |  | 1 | 4 |
| Prévisions et récurrences |  |  | 4 |  |  | 4 |
| Analyses et rapports |  | 1 | 4 |  |  | 5 |
| Sauvegarde, export et accès |  |  |  | 9 | 1 | 10 |
| **Total** | **25** | **17** | **13** | **9** | **2** | **66** |

Nombre de cas d’utilisation par module et par lot. Le tableau de bord (UC-029) et l’évaluation des alertes (UC-045) commencent à un lot et se complètent au suivant.

## 2. Ce qui est déjà fait pour tous les modules

- Spécification : cahier des charges, exigences, règles métier, cas d’utilisation, critères d’acceptation.
- Conception : MCD, MLD avec schema.sql testé (22 tests), dictionnaire des données, architecture.
- Contrat d’API : spécification et openapi.yaml.
- Interface du lot 1 : 12 écrans maquettés. 3 écrans restent à dessiner (modification d’une opération, catégories, paramètres).

## 3. Socle commun (avant le premier module)

| ID | Travail | Taille |
|---|---|---|
| S-01 | Mise en place du dépôt : structure backend (routes, services, repositories), frontend, configuration, chargement de schema.sql | S |
| S-02 | Socle backend : connexion SQLite, transactions BEGIN IMMEDIATE, format d’erreur {code,message,details}, Idempotency-Key, montants en texte aux frontières, journal d’historique | M |
| S-03 | Données initiales : devises USD et CDF, catégories par défaut, paramètres par défaut (seuils provisoires) | S |
| S-04 | Socle frontend : routage, mise en page ordinateur et téléphone, composants du style « cahier de comptes », client API, affichage des montants à la française | M |
| S-05 | Banc de tests : tests de schéma existants, tests unitaires, tests d’API, tests d’acceptation, exécution automatique | M |
| S-06 | Planificateur interne (budgets, alertes, prévisions, sauvegarde automatique) : à mettre en place au premier lot qui en a besoin (lot 2) | M |
| S-07 | Authentification par session, branchée dès le lot 1 (décision du §10) | M |

## 4. Lot 1 : Noyau

25 cas d’utilisation.

### Comptes et devises (CO) : UC-001 à UC-009

- **Cas d’utilisation :** 9
- **API :** comptes (12), taux (4) (total du module)
- **Tables :** devise, taux_change, compte, compte_devise, conversion, parametre (devise de référence)
- **Écrans :** Comptes, Nouveau compte, Taux de change : maquettés. Paramètres (devise de référence, période, inactivité, tolérance de doublon) : à dessiner.
- **Points d’attention :** Solde dérivé des mouvements ; compte multi-devises ; taux fixé par l’utilisateur avec motif ; conversion en arrondi demi supérieur.
- **Dépend de :** S-02
- **Paquets de travail :** L1-CO-UX, -BE, -FE, -TE

### Catégories et qualification (CA) : UC-010 à UC-012

- **Cas d’utilisation :** 3
- **API :** categories (8) (total du module)
- **Tables :** categorie
- **Écrans :** Gestion des catégories : à dessiner. Le sélecteur de catégorie existe déjà dans les écrans de saisie.
- **Points d’attention :** Catégorie obligatoire à la saisie ; nature de la dépense (nécessaire, utile, évitable, impulsive).
- **Dépend de :** CO
- **Paquets de travail :** L1-CA-UX, -BE, -FE, -TE

### Saisie des opérations (TR) : UC-013, UC-014, UC-015, UC-016

- **Cas d’utilisation :** 4
- **API :** saisie (13) (total du module)
- **Tables :** operation, revenu, depense, transfert, mouvement_compte, source_financement, allocation, conversion
- **Écrans :** Nouvelle dépense, revenu, transfert : maquettés.
- **Points d’attention :** Contrôle des fonds et affectation des sources ; refus tracé dans action_refusee ; Idempotency-Key ; transaction BEGIN IMMEDIATE.
- **Dépend de :** CO, CA
- **Paquets de travail :** L1-TR-UX, -BE, -FE, -TE

### Historique et corrections (HC) : UC-022 à UC-028

- **Cas d’utilisation :** 7
- **API :** historique (8) (total du module)
- **Tables :** evenement_historique, action_refusee (+ lien_operation si besoin)
- **Écrans :** Historique, détail, confirmation d’annulation : maquettés. Modification d’une opération avec réaffectation des sources : à dessiner.
- **Points d’attention :** Aucune suppression physique ; annulation irréversible avec confirmation et motif ; recalcul des effets ; journal en écriture seule.
- **Dépend de :** TR
- **Paquets de travail :** L1-HC-UX, -BE, -FE, -TE

### Tableau de bord (DB) : UC-029 (version de base), UC-030

- **Cas d’utilisation :** 2
- **API :** tableau (3) (total du module)
- **Tables :** vues de calcul (soldes, revenus, dépenses)
- **Écrans :** Tableau de bord : maquetté (version de base).
- **Points d’attention :** Évolue aux lots 2 et 3 : budgets, épargne, dettes, alertes, prévisions s’ajoutent. Aucun calcul côté interface.
- **Dépend de :** CO, TR, HC
- **Paquets de travail :** L1-DB-UX, -BE, -FE, -TE

## 5. Lot 2 : Épargne, dettes, budgets, alertes

17 cas d’utilisation.

### Épargne (EP) : UC-031 à UC-035

- **Cas d’utilisation :** 5
- **API :** epargne (8) (total du module)
- **Tables :** objectif_epargne, operation_epargne
- **Écrans :** 2 écrans : suivi de l’épargne et objectifs ; contribuer ou retirer.
- **Points d’attention :** L’épargne est un compte réel ; un transfert vers l’épargne n’est pas une dépense.
- **Dépend de :** CO, TR
- **Paquets de travail :** L2-EP-UX, -BE, -FE, -TE

### Dettes et créances (DE) : UC-036 à UC-039

- **Cas d’utilisation :** 4
- **API :** dettes (8) (total du module)
- **Tables :** engagement, remboursement_engagement, tiers
- **Écrans :** 3 écrans : liste, nouvel engagement, détail avec remboursement.
- **Points d’attention :** Une dette n’est pas un revenu ; le principal d’une dette est hors dépenses ; intérêts et remboursements.
- **Dépend de :** CO, TR
- **Paquets de travail :** L2-DE-UX, -BE, -FE, -TE

### Budgets (BU) : UC-040 à UC-043

- **Cas d’utilisation :** 4
- **API :** budgets (6) (total du module)
- **Tables :** budget, budget_version, limite_categorie, frais_prevu
- **Écrans :** 3 écrans : liste et suivi, définir ou modifier un budget, détail d’un budget.
- **Points d’attention :** Versions de budget en cours de période ; clôture en fin de période par le planificateur ; dépense non planifiée.
- **Dépend de :** CA, TR
- **Paquets de travail :** L2-BU-UX, -BE, -FE, -TE

### Alertes et paramètres (AL) : UC-044, UC-045, UC-046

- **Cas d’utilisation :** 3
- **API :** alertes (7) (total du module)
- **Tables :** alerte, alerte_evolution, parametre (seuils)
- **Écrans :** 1 écran : centre d’alertes. La section « seuils » s’ajoute à l’écran Paramètres du lot 1.
- **Points d’attention :** Évaluation par le planificateur ; l’alerte suit une évolution (alerte_evolution) ; UC-045 se complète au lot 3 (doublons, prévisions).
- **Dépend de :** BU, DE, EP
- **Paquets de travail :** L2-AL-UX, -BE, -FE, -TE

### Analyses et rapports (AN) : UC-052

- **Cas d’utilisation :** 1
- **API :** analyses (5) (total du module)
- **Tables :** vues de calcul
- **Écrans :** 1 écran : analyse des dépenses.
- **Points d’attention :** Taux des indicateurs : taux le plus récent ou taux de l’opération selon la règle métier §12.
- **Dépend de :** TR, CA
- **Paquets de travail :** L2-AN-UX, -BE, -FE, -TE

## 6. Lot 3 : Remboursements, prévisions, doublons, « À qualifier », analyses

13 cas d’utilisation.

### Saisie des opérations (TR) : UC-017 à UC-021

- **Cas d’utilisation :** 5
- **API :** saisie (13) (total du module)
- **Tables :** paiement, remboursement_depense, lien_operation, decision_doublon
- **Écrans :** Règlement en paiements partiels, remboursement de dépense, opérations « À qualifier », traitement d’un doublon : 4 écrans à concevoir.
- **Points d’attention :** « À qualifier » (type INCONNU) modifie le solde mais reste hors revenus, dépenses et budgets ; détection de doublons.
- **Dépend de :** CO, CA
- **Paquets de travail :** L3-TR-UX, -BE, -FE, -TE

### Prévisions et récurrences (PV) : UC-048 à UC-051

- **Cas d’utilisation :** 4
- **API :** previsions (11) (total du module)
- **Tables :** recurrence, prevision
- **Écrans :** 2 écrans : liste des prévisions, créer ou modifier.
- **Points d’attention :** Occurrences générées à la demande ; planificateur pour les états ; réalisation d’une prévision = opération réelle liée.
- **Dépend de :** TR, CA
- **Paquets de travail :** L3-PV-UX, -BE, -FE, -TE

### Analyses et rapports (AN) : UC-053 à UC-056

- **Cas d’utilisation :** 4
- **API :** analyses (5) (total du module)
- **Tables :** vues de calcul
- **Écrans :** 3 écrans : petites dépenses et répétitives avec comparaison de périodes, bilan mensuel, synthèse annuelle.
- **Points d’attention :** Rapports générés à la demande.
- **Dépend de :** TR, CA
- **Paquets de travail :** L3-AN-UX, -BE, -FE, -TE

## 7. Lot 4 : Sauvegarde, restauration, export CSV, authentification

9 cas d’utilisation.

### Sauvegarde, export et accès (SA) : UC-057 à UC-061, UC-063 à UC-066

- **Cas d’utilisation :** 9
- **API :** sauvegardes (8), auth (6) (total du module)
- **Tables :** sauvegarde, restauration, utilisateur, session, tentative_connexion
- **Écrans :** Connexion et création d’accès : maquettés (dessinés au lot 1). Sauvegardes, restauration, changement de mot de passe, récupération d’accès : 4 écrans à concevoir.
- **Points d’attention :** Sauvegarde de sécurité avant restauration ; export et téléchargement des sauvegardes ; Argon2id ; session par cookie.
- **Dépend de :** tous les modules (sauvegarde globale)
- **Paquets de travail :** L4-SA-UX, -BE, -FE, -TE

## 8. Lot 5 : Évolutions (hors MVP)

2 cas d’utilisation.

### Alertes et paramètres (AL) : UC-047

- **Cas d’utilisation :** 1
- **API :** alertes (7) (total du module)
- **Tables :** —
- **Écrans :** 1 écran : notifications externes.
- **Points d’attention :** Hors MVP.
- **Dépend de :** BU, DE, EP
- **Paquets de travail :** L5-AL-UX, -BE, -FE, -TE

### Sauvegarde, export et accès (SA) : UC-062

- **Cas d’utilisation :** 1
- **API :** sauvegardes (8), auth (6) (total du module)
- **Tables :** —
- **Écrans :** Export Excel ou PDF : 1 écran (extension de l’export CSV).
- **Points d’attention :** Hors MVP.
- **Dépend de :** tous les modules (sauvegarde globale)
- **Paquets de travail :** L5-SA-UX, -BE, -FE, -TE

## 9. Ordre de réalisation proposé

1. Socle (S-01 à S-05).
2. Lot 1 : authentification et paramètres (S-07, AUT-01 à AUT-06, PAR-01, PAR-02 ; décision du §10), puis Comptes et devises, puis Catégories, puis Saisie des opérations, puis Historique et corrections, puis Tableau de bord. Les écrans manquants du lot 1 se dessinent en parallèle.
3. Lot 2 : planificateur (S-06), puis Épargne et Dettes, puis Budgets, puis Alertes, puis Analyse des dépenses.
4. Lot 3 : Saisie avancée (paiements partiels, remboursements, « À qualifier », doublons), puis Prévisions, puis Analyses et rapports.
5. Lot 4 : Sauvegarde et restauration, export CSV (l'authentification est avancée au lot 1, §10).
6. Lot 5 : après le MVP.

Principe : chaque module suit le même cycle, UI, backend, frontend, tests. Un module est terminé quand ses scénarios d’acceptation passent, pas quand son écran s’affiche.

## 10. Décisions prises (5 décembre 2026)

Les quatre points à confirmer ont été tranchés par le propriétaire du projet avant le démarrage du code :

- **Authentification :** la session est branchée dès le lot 1 (connexion, création de l'accès et récupération, AUT-01 à AUT-06). Les exigences EF-AU la rendent obligatoire et les écrans Connexion et Premier lancement sont déjà maquettés. S-07 n'est plus reporté au lot 4.
- **Schéma :** schema.sql est chargé en entier dès le lot 1 ; les tables des lots suivants restent vides jusqu'à leur module. Les évolutions passent par des scripts numérotés (AR-07).
- **Tableau de bord :** version de base au lot 1, enrichie aux lots 2 et 3.
- **Paramètres :** PAR-01 et PAR-02 (classés « alertes » dans le contrat) sont avancés au lot 1, avec l'écran Paramètres.
- **Environnement :** Python 3.12 pour le backend.

Choix de réalisation confirmés pendant le lot 1 (5 décembre 2026) :

- **Délai après échecs de connexion :** 3 essais libres, puis une attente de 5 s qui double à chaque échec, plafonnée à 900 s (15 minutes).
- **Code de récupération :** 4 groupes de 4 caractères (format de la maquette), sans caractères ambigus (0/O, 1/I/L).
- **Bornes des paramètres :** tolérance de doublon de 0 à 30 jours, seuil d'alerte budgétaire de 1 à 100 %, inactivité de 1 à 1 440 minutes. Libellés des périodes : « Mois en cours », « Mois précédent », « Semaine en cours », « Année en cours ».
- **Fréquence de la sauvegarde automatique :** réglable par l'utilisateur dans l'écran Paramètres (paramètre `sauvegarde_auto_frequence`).
- **Écarts assumés avec la maquette, pour l'accessibilité (WCAG 2.2) :** trait des champs en Graphite doux au lieu de Trait pâle (contraste d'au moins 3:1), champs obligatoires signalés aux lecteurs d'écran sans astérisque visible.
- **Technique :** entrées Catégories et Paramètres ajoutées à la navigation ; SQLAlchemy 2.1 ; `@vitest/coverage-v8` pour la couverture ; vitest en mode `vmThreads`.

Choix de réalisation du module Comptes et devises, à confirmer (5 décembre 2026) :

- **CPT-10 (`/comptes/{id}/sources`) reporté au module Saisie :** il repose sur les revenus et les allocations, qui n'existent pas encore. Le paquet L1-CO-BE reste donc « partiel ».
- **Écran « Modifier un compte » (non maquetté) :** une seule page regroupe le nom et le type (CPT-04), la qualité de compte d'épargne (CPT-08) et l'ajout d'une devise (CPT-05). Un compte désactivé n'y propose que la réactivation.
- **Désactivation :** boîte de confirmation avec un motif facultatif (CPT-06) ; la réactivation se fait sans confirmation, car elle n'efface rien.
- **Taux de change :** le remplacement d'un taux montre l'ancien et le nouveau taux avant confirmation (UC-007) ; la fixation du premier taux se fait sans motif ni confirmation. L'historique s'ouvre sur l'année en cours, et la simulation se recalcule à chaque saisie.
- **Écarts avec le contrat d'API :** voir `incoherences.md`, INC-14 à INC-17.

Reste ouvert :

- **Écrans :** estimation de 26 écrans restants pour le MVP (3 au lot 1, 10 au lot 2, 9 au lot 3, 4 au lot 4), 28 avec le lot 5.
