# Nouveau compte — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /comptes/nouveau
**Source :** [Web/code/frontend/src/pages/comptes/PageNouveauCompte.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/comptes/PageNouveauCompte.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Créer un compte avec des devises tenues et un solde initial réel, distinct d'un encaissement ultérieur. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour/contexte 12 col; formulaire 8 col, aide sur solde initial 4 col; nom et type puis groupe devises; actions Annuler/Créer. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : aide sous le groupe devises, formulaire 8 col; mobile : une ligne devise, un champ montant; ajout/retrait de ligne visible et ciblable. |
| Action dominante | Créer le compte |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Nom obligatoire, type de compte, état épargne induit si type Épargne. Groupe LignesDevises : sélecteur devise, solde de départ, retrait et ajout d'une devise libre.
2. Solde initial = argent déjà possédé à création, éventuellement zéro ou champ vide selon API; futur argent reçu doit être enregistré comme revenu. Ne pas qualifier un solde initial comme revenu courant.
3. USD/CDF seulement et aucun code en double; format de précision fourni par DEVISES/MontantInput. Solde par devise, pas de total inventé.
4. Créer inactive pendant mutation; erreur champ ciblée; Annuler vers comptes sans mutation. Si aucune devise libre, masquer l'ajout plutôt que simuler un troisième code.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester compte nouveau à zéro, compte existant avec deux soldes initiaux, et montant invalide.
- [ ] Vérifier les noms longs, erreur doublon de devise et rappel de solde initial.
- [ ] Retrait de ligne rend le focus à la ligne proche.
- [ ] Le succès renvoie à la liste ou comportement existant, pas une fausse notification.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
