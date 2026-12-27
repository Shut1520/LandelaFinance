# LandelaFinance — spécifications design V1.0

Ce dossier complète la charte graphique Word et le [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq). Contrat de refonte du frontend React + Vite + JavaScript. L’archive ZIP conserve la version initiale. Les fichiers Markdown de ce dossier constituent la version de travail.

**Snapshot :** [main / 71b2e124e933](https://github.com/Shut1520/LandelaFinance/tree/71b2e124e9339e0371fdab2dbd85cd16ae699b36), consulté le 19 décembre 2026.
**Inventaire :** 29 vues actives ou états d'accès distincts (PagePrevision couvre deux routes), 1 composant de réserve hors routage, 2 états partagés, 2 contrats transversaux : 34 fichiers design.md et ce README.

## Phases 4.1 à 4.6 — Structure commune

Le [socle](socle/design.md) décrit les fondations et la [navigation](navigation/design.md) les seuils d’affichage. La branche de travail est `design/landela-ui`. Les liens GitHub au SHA 71b2e124e933 décrivent le point de départ historique. Les fiches métier restent des cibles de conception.

- [Structure React](../../../code/frontend/src/layouts/MiseEnPage.jsx) et [destinations](../../../code/frontend/src/layouts/navigation.js)
- [Aperçus des trois formats](../../../code/frontend/src/layouts/MiseEnPage.stories.jsx)
- [Audit et corrections des contrastes](../3_CharteGraphique/Audit_Design_System_3.13.md)

## Phase 5 — Écrans métier

La [fiche Tableau de bord](pages/01-tableau-de-bord/design.md) tient compte du bandeau global et des données effectivement exposées par les trois requêtes de la vue.

## Utilisation
1. Lire [socle/design.md](socle/design.md), puis [navigation/design.md](navigation/design.md).
2. Ouvrir la fiche de la vue. Elle donne sections, grille, comportements, interactions, tests de recette et source figée.
3. Concevoir les composants et la maquette Figma dans les deux thèmes, valider les propositions UI puis implémenter. Ce n'est ni une maquette validée ni une nouvelle règle métier.
4. Conserver tests/contrats existants; signaler écarts. Geist et les tokens LandelaFinance sont intégrés. Les pages métier migrent progressivement.
5. /rapports et * sont redirections, pas des pages; connexion/récupération sont états de GardeSession, non routes URL.

## Index des vues
| N° | Vue | Route ou état | Fichier |
| --- | --- | --- | --- |
| 1 | Tableau de bord | / | [design.md](pages/01-tableau-de-bord/design.md) |
| 2 | Transactions | /transactions | [design.md](pages/02-transactions/design.md) |
| 3 | Détail de l’opération | /transactions/:id | [design.md](pages/03-detail-operation/design.md) |
| 4 | Nouvelle opération | /operations/nouvelle | [design.md](pages/04-nouvelle-operation/design.md) |
| 5 | Opérations à qualifier | /a-qualifier | [design.md](pages/05-a-qualifier/design.md) |
| 6 | Doublons potentiels | /doublons | [design.md](pages/06-doublons/design.md) |
| 7 | Comptes | /comptes | [design.md](pages/07-comptes/design.md) |
| 8 | Nouveau compte | /comptes/nouveau | [design.md](pages/08-compte-nouveau/design.md) |
| 9 | Modifier le compte | /comptes/:id/modifier | [design.md](pages/09-compte-modifier/design.md) |
| 10 | Mouvements du compte | /comptes/:id/mouvements | [design.md](pages/10-compte-mouvements/design.md) |
| 11 | Taux de change | /taux-de-change | [design.md](pages/11-taux-change/design.md) |
| 12 | Catégories | /categories | [design.md](pages/12-categories/design.md) |
| 13 | Épargne | /epargne | [design.md](pages/13-epargne/design.md) |
| 14 | Dettes et créances | /dettes | [design.md](pages/14-dettes/design.md) |
| 15 | Budgets | /budgets | [design.md](pages/15-budgets/design.md) |
| 16 | Prévisions | /previsions | [design.md](pages/16-previsions/design.md) |
| 17 | Nouvelle prévision | /previsions/nouvelle | [design.md](pages/17-prevision-nouvelle/design.md) |
| 18 | Modifier la prévision | /previsions/:id/modifier | [design.md](pages/18-prevision-modifier/design.md) |
| 19 | Alertes | /alertes | [design.md](pages/19-alertes/design.md) |
| 20 | Analyses | /analyses | [design.md](pages/20-analyses/design.md) |
| 21 | Habitudes et comparaison | /analyses/habitudes | [design.md](pages/21-habitudes/design.md) |
| 22 | Bilan mensuel | /rapports/mensuel | [design.md](pages/22-rapport-mensuel/design.md) |
| 23 | Synthèse annuelle | /rapports/annuel | [design.md](pages/23-rapport-annuel/design.md) |
| 24 | Sauvegardes | /sauvegardes | [design.md](pages/24-sauvegardes/design.md) |
| 25 | Paramètres | /parametres | [design.md](pages/25-parametres/design.md) |
| 26 | Plus | /plus | [design.md](pages/26-plus/design.md) |
| 27 | Connexion | État de GardeSession (pas de route dédiée) | [design.md](pages/27-connexion/design.md) |
| 28 | Premier lancement | État de GardeSession sans accès existant | [design.md](pages/28-premier-lancement/design.md) |
| 29 | Récupération de l’accès | État de GardeSession après Mot de passe oublié | [design.md](pages/29-recuperation/design.md) |
| 30 | Page en construction (hors routage actuel) | Aucune route active – composant de réserve | [design.md](pages/30-page-en-construction/design.md) |

## États partagés
- [Vérification session](etats-acces/garde-session/design.md)
- [Code de récupération](etats-acces/code-recuperation/design.md)

## Limites
Placements, seuils responsive CSS, composants, persistance thème et navigation tablette/mobile proposés demandent validation. Analyse du code sans test en exécution. Données de démonstration fictives. Figma ne contient pas encore ces maquettes métier.
