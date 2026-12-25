# Alertes — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /alertes
**Source :** [Web/code/frontend/src/pages/alertes/PageAlertes.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/alertes/PageAlertes.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Comprendre les alertes en cours, celles résolues et leurs changements d'état. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col + Évaluer; filtre Statut 4 col et Niveau 4 col; liste 12 col, historique repliable sous chaque alerte. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtres 4+4; mobile : filtres en rangées, cartes avec libellé niveau, message, dates, historique accessible. |
| Action dominante | Évaluer les alertes |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Niveaux Information/Attention/Critique associés à info/warning/danger + texte et icône; états Active/Résolue séparés du niveau de gravité.
2. Chaque entrée : type lisible, description et dates de création/résolution selon réponse, historique déroulable (requête indépendante).
3. Évaluation : bouton secondaire, chargement et état de réussite explicites; ne pas présenter une alerte non évaluée comme résolue.
4. Filtrer toutes/actives/résolues et niveau; aucune alerte pour ce filtre, jamais notification artificielle. Lien paramètres si réglage nécessaire et disponible.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester filtre sans résultat, évaluation réussie/échouée, alerte critique et résolue.
- [ ] Ne pas utiliser uniquement coloration ou icône pour gravité.
- [ ] L'historique se charge sur demande sans déplacer le focus.
- [ ] Éviter notification clignotante et rappel sonore non demandé.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
