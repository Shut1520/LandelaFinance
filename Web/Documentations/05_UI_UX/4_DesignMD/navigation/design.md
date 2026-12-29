# Shell et navigation
**Source** : [MiseEnPage.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/layouts/MiseEnPage.jsx), [navigation.js](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/layouts/navigation.js), [App.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/App.jsx).
**Statut** : structure existante préservée ; agencement proposé à valider. [Socle](../socle/design.md).

## Structure implémentée en phase 4.1

| Largeur de fenêtre | Navigation | Grille disponible | Marges du contenu |
| --- | --- | --- | --- |
| 1 024 px et plus | Barre latérale de 240 px | 12 colonnes | 32 px |
| 768 à 1 023 px | Barre compacte de 216 px | 8 colonnes | 24 px |
| Moins de 768 px | En-tête et barre basse fixe | 4 colonnes | 16 px |

Le contenu est centré dans la largeur restante et limité à 72 rem. Les liens défilent entre la marque et le pied de la barre latérale. Le lien actif porte un repère Ember et conserve son indication accessible. La déconnexion reste en pied.

Sur mobile, les cinq destinations sont Accueil, Opérations, + Saisir, Comptes et Plus. La barre de 64 px réserve aussi la zone sûre inférieure. La marge en bas du contenu protège la dernière action.

Le lien « Aller au contenu » cible le contenu principal. Après un changement de route, le focus rejoint le titre de la page ou, à défaut, le contenu principal. Tester à 390, 768 et 1 280 px ainsi que de part et d’autre des deux seuils.

## Phase 4.3 — En-tête et actions globales

La rubrique active et le lien vers la liste parente donnent le contexte sur ordinateur et tablette. Le titre principal reste celui de la page pour conserver les libellés dynamiques et le focus à la navigation.

- « Nouvelle opération » ouvre /operations/nouvelle. Le lien est prioritaire sur le tableau de bord et les transactions, secondaire ailleurs et masqué pendant la saisie. Les actions métier restent dans la page.
- La cloche ouvre le centre des alertes sans compteur. Le sélecteur propose Système, Clair et Sombre. Le choix est mémorisé localement lorsque le navigateur le permet.
- Sur mobile, la marque, les alertes et le thème occupent le bandeau. La saisie reste dans la barre basse.

## Phase 4.2 — Navigation latérale

Les six groupes restent ouverts. Chaque lien présente une icône Lucide décorative et un libellé lisible.

| Groupe | Destinations |
| --- | --- |
| Vue générale | Tableau de bord |
| Opérations | Transactions, À qualifier, Doublons |
| Ressources | Comptes, Taux de change, Catégories |
| Planification | Budgets, Épargne, Dettes, Prévisions |
| Pilotage | Analyses, Rapports, Alertes |
| Système | Sauvegardes, Paramètres |

Vérifier au clavier que le dernier lien est accessible et que le focus rejoint le titre après activation. La marque et la déconnexion restent visibles pendant le défilement des liens. Sous 768 px, la barre mobile conserve ses cinq destinations.

## Phase 4.4 — Navigation mobile

La barre affiche cinq liens avec icône et libellé. Le bouton orange « Saisir » ouvre le formulaire de nouvelle opération. Le repère actif marque la destination et « Plus » signale la rubrique lors de la consultation de ses écrans.

Le menu « Plus » reprend les destinations complémentaires et les présente dans quatre groupes : Organiser, Planifier, Comprendre et Système. Il inclut le raccourci « Habitudes et comparaison ». La déconnexion suit les groupes. Une zone sûre et une marge de défilement protègent les contrôles en bas de page. Quand le navigateur signale une réduction de la zone visible pendant la saisie, la barre basse se masque le temps de la frappe.

## Phase 4.5 — Thèmes de l’application

Le bandeau et la carte d’accès proposent le même choix entre Système, Clair et Sombre. Les modes explicites sont enregistrés dans ce navigateur. Système efface le choix explicite et suit immédiatement la préférence du système, y compris si elle change pendant la session.

Au chargement, le script de la même origine applique la préférence avant les feuilles de style et React. Le fond général, les écrans d’accès, la navigation et les pages métier partagent les couleurs du thème. Les anciens noms de variables CSS servent désormais d’alias vers les tokens. Le thème détermine aussi le rendu des contrôles natifs.

## Phase 4.6 — Recette responsive et accessibilité

La recette de la structure commune couvre les écrans d’accès, les parcours de navigation et les deux thèmes dans Chromium. Les tailles contrôlées sont 320, 390, 667, 767, 768, 1 023, 1 024 et 1 280 px. Le format 667 × 375 px représente le téléphone en paysage. Les contrôles portent sur le débordement horizontal, les cibles tactiles, le repère de rubrique et le focus clavier.

Dans la synthèse annuelle, le lien Rapports indique la rubrique courante et conduit au bilan mensuel. Sur téléphone, Plus indique la rubrique courante. Le lien « Aller au contenu » place le focus sur le contenu principal lors de son activation.

Ces contrôles s’appuient sur les exemples Storybook et Chromium. La recette des écrans métier et les essais manuels sur téléphone et lecteur d’écran sont à compléter lors des phases suivantes.

## Destinations existantes
| Libellé | Route |
| --- | --- |
| Tableau de bord | / |
| Transactions | /transactions |
| À qualifier | /a-qualifier |
| Doublons | /doublons |
| Comptes | /comptes |
| Taux de change | /taux-de-change |
| Catégories | /categories |
| Épargne | /epargne |
| Dettes | /dettes |
| Budgets | /budgets |
| Prévisions | /previsions |
| Alertes | /alertes |
| Analyses | /analyses |
| Rapports | /rapports/mensuel |
| Sauvegardes | /sauvegardes |
| Paramètres | /parametres |
| Plus | /plus |
| Saisir | /operations/nouvelle |

Routes de détail/formulaire : retour contextuel, module actif si approprié. /rapports redirige vers /rapports/mensuel ; * redirige vers /. GardeSession gère accès hors shell.

## Recette
- [ ] Aucune route perdue sur téléphone ; marque cohérente.
- [ ] Active et focus visibles dans les deux thèmes ; barre mobile ne masque pas CTA.
- [ ] Menu clavier, fermeture et retour focus si tiroir, lien d'évitement.
- [ ] Déconnexion respecte la session actuelle, sans accès aux données après fermeture.
- [ ] Pas de modification de redirections, API ou session au seul titre du design.
