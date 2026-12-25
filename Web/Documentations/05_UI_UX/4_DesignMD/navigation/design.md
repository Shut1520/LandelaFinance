# Shell et navigation
**Source** : [MiseEnPage.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/layouts/MiseEnPage.jsx), [navigation.js](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/layouts/navigation.js), [App.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/App.jsx).
**Statut** : structure existante préservée ; agencement proposé à valider. [Socle](../socle/design.md).

## Structure implémentée en phase 4.1

| Largeur de fenêtre | Navigation | Grille disponible | Marges du contenu |
| --- | --- | --- | --- |
| 1 024 px et plus | Barre latérale de 240 px | 12 colonnes | 32 px |
| 768 à 1 023 px | Barre compacte de 216 px | 8 colonnes | 24 px |
| Moins de 768 px | En-tête et barre basse fixe | 4 colonnes | 16 px |

Le contenu est centré dans la largeur restante et limité à 72 rem. La barre latérale défile indépendamment si la hauteur manque. Le lien actif porte un repère Ember et conserve son indication accessible. La déconnexion reste en pied.

Sur mobile, les cinq destinations sont Accueil, Opérations, + Saisir, Comptes et Plus. La barre de 56 px réserve aussi la zone sûre inférieure. La marge en bas du contenu protège la dernière action.

Le lien « Aller au contenu » cible le contenu principal. Après un changement de route, le focus rejoint le titre de la page ou, à défaut, le contenu principal. Tester à 390, 768 et 1 280 px ainsi que de part et d’autre des deux seuils.

Les étapes suivantes affineront la navigation et les actions globales. Le sélecteur de thème reste à intégrer. Les couleurs actuelles suivent la préférence enregistrée ou celle du système.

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
