# Habitudes et comparaison — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /analyses/habitudes
**Sources :** [Habitudes.jsx](../../../../../code/frontend/src/pages/analyses/Habitudes.jsx), [ComparaisonHabitudes.jsx](../../../../../code/frontend/src/pages/analyses/ComparaisonHabitudes.jsx) et [PageHabitudes.jsx](../../../../../code/frontend/src/pages/analyses/PageHabitudes.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Détecter petites dépenses cumulées, répétitions et différences entre périodes sans condamner automatiquement des dépenses. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête + retour analyses 12 col; blocs habitudes/comparaison 12 col; filtre période et seuil 12 col; deux registres catégorie/répétition; comparaison dates A/B 6+6, ventilation et dépassements en tables. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtres 8 col, A et B 4+4; mobile : A puis B clairement nommées, listes alternatives pour tableaux larges, détails accessibles. |
| Action dominante | Appliquer les filtres; Proposer une période équivalente |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Les résultats des habitudes indiquent le seuil effectivement utilisé, sa devise de référence et la période renvoyée. Le bouton « Appliquer les filtres » soumet la période et le seuil saisis. Un seuil vide reprend le paramètre global. Le seuil personnalisé est positif et accepte jusqu’à quatre décimales. La virgule est normalisée pour l’API. La règle de significativité et les constats sont ceux du service.
2. La comparaison distingue la période A de référence et la période B comparée. Elle se recharge pour les sélections valides. Chacune exige deux dates ordonnées, avec égalité autorisée. La proposition remplace A par une période de même durée que B, se terminant la veille de B. Elle laisse A modifiable. La variation vaut B moins A. Le service calcule le pourcentage sur A et laisse la part vide si la base vaut zéro ou si les montants sont indisponibles.
3. La ventilation porte sur la période B. Les dépenses réelles, planifiées, non planifiées et prévisionnelles restent séparées. Les prévisionnelles représentent le restant à payer. Lorsque l’indicateur des dépenses non planifiées n’est pas calculé, l’écran le distingue d’un taux manquant et reprend la justification du service.
4. Les registres présentent les catégories, répétitions, variations et dépassements avec leurs valeurs d’origine. Sur petit écran, ils sont accessibles dans des régions nommées et défilent horizontalement. Les deux requêtes restent indépendantes en cas de chargement ou d’erreur.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester petite dépense fréquente, seuil modifié, répétitions, zéro base de référence, dates inversées.
- [x] Les catégories et variations restent consultables sans graphique.
- [x] Vérifier le défilement horizontal au clavier dans le registre nommé sur mobile, sans élargir la page.
- [x] Bloquer les périodes invalides et signaler les taux manquants.

Les tests d’intégration vérifient que le seuil décimal est transmis à la validation du formulaire et qu’une période inversée ne lance aucune comparaison.

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px en clair et sombre avec des libellés longs et les dates personnalisées ouvertes. Aucun débordement horizontal de la page dans Chromium.
- [ ] Vérifier le zoom natif à 200 % et un parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
