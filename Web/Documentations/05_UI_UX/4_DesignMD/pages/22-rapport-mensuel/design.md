# Bilan mensuel — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /rapports/mensuel
**Source :** [Web/code/frontend/src/pages/rapports/PageRapportMensuel.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/rapports/PageRapportMensuel.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Présenter le bilan d'un mois civil, les dépenses et les budgets, puis exporter les informations. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête et navigation mensuel/annuel 12 col; mois 4 col, actions PDF/XLSX 8 col; résumé 12 col; répartition par catégorie/nature 6+6; budgets et comparaison 12 col. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : sections 8 col ou 4+4; mobile : sélecteur mois puis export, résumé chiffré, répartition, budgets, comparaison sous forme de registres. |
| Action dominante | Choisir le mois; Exporter PDF ou XLSX |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Sélecteur mois civil AAAA-MM (affichage FR); uniquement mois valide; signaler mois actif. Résumé/budget/total converti selon données du serveur et taux.
2. Répartition par catégorie puis nature; libellé, montant/devise, part; budgets et dépassements y compris absence de budget applicable.
3. Comparaison avec mois précédent : distinguer périodes, variations signe/valeur/%, pas de % trompeur base zéro. Aucun chiffre extrapolé.
4. Export PDF/XLSX de la période et mêmes données; pendant téléchargement signaler format en cours, désactiver les deux actions pour éviter double requête; erreur visible. Lien annuel.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester mois sans transactions, décembre↔janvier, taux absent, absence de budget.
- [ ] Un export conserve le mois affiché et le format choisi.
- [ ] Ne pas déclarer le fichier téléchargé avant retour réussi.
- [ ] Choix mensuel/annuel accessibles au clavier et respect des colonnes numériques.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
