# Habitudes et comparaison — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /analyses/habitudes
**Source :** [Web/code/frontend/src/pages/analyses/PageHabitudes.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/analyses/PageHabitudes.jsx) au SHA 71b2e124e933.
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

1. Petites dépenses : seuil en devise de référence, période, règle de significativité affichée; par catégorie nombre/total/part/cumul significatif. Dépenses répétitives : description/catégorie/occurrences/total/moyenne/écart/première/dernière.
2. Comparer référence A et comparée B avec 4 dates et regroupement; bouton équivalence selon composant; préciser sens de variation et afficher base de calcul, pas de pourcentage si base nulle/indisponible.
3. Ventilation réelle, planifiée, non planifiée et prévisionnelle séparée; conserver justification serveur. Dépassements budget limite/dépense/dépassement/récurrent.
4. Constats contextuels neutres : cumul significatif ≠ automatiquement inutile; les valeurs invalides, périodes vides ou taux manquant sont explicites.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester petite dépense fréquente, seuil modifié, répétitions, zéro base de référence, dates inversées.
- [ ] Les catégories et variations restent consultables sans graphique.
- [ ] Mobile : tableau large dans conteneur scrollable nommé ou listes structurées; aucun champ/date tronqué.
- [ ] Ne pas comparer des périodes non valides ou masquer l'absence de taux.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
