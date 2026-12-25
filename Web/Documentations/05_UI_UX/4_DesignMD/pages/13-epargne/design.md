# Épargne — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /epargne
**Source :** [Web/code/frontend/src/pages/epargne/PageEpargne.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/epargne/PageEpargne.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Protéger les fonds de secours tout en suivant des objectifs flexibles et des comptes d’épargne réels. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; trois indicateurs 4 col (disponible, épargne totale, épargne libre); nouveau objectif 5 col, liste objectifs 7 col avec filtre; cartes de progression en registre. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : indicateurs 4+4 puis 8; formulaire 8 col au-dessus des objectifs; mobile : montants par devise en pile, création repliable proposée, actions par objectif explicites. |
| Action dominante | Créer un objectif; Contribuer/Retirer selon intention |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Séparer disponible, épargne totale et épargne libre; USD/CDF séparés. Pas d'épargne virtuelle. Si aucun compte d'épargne : lien Créer un compte d'épargne; ne pas rendre l'objectif possible sans compte réel.
2. Création : nom, compte épargne, devise, montant cible, date limite et description; statut de filtre; carte objectif avec montant épargné sur cible, progression (% si fourni/calcul exact), date et statut; cible modifiable après atteinte.
3. Contribution : choisir compte source, devise, montant; traitée comme dépense du disponible vers le compte épargne, pas un revenu. Retrait : compte destination disponible, devise, montant, diminution du fonds d'épargne; ne pas étiqueter comme revenu externe.
4. Modifier cible/nom/date/description via action distincte; garder historique; Abandonner via confirmation et motif facultatif, fonds restent dans le compte d'épargne. Historique par objectif, ne pas masquer mouvements.
5. Barre de progression peut atteindre/dépasser cible; conserver valeur textuelle exacte, barre saturée à 100% avec libellé 'objectif dépassé' si applicable.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester 100% atteint, augmentation 100→150, retrait, abandon avec fonds conservés.
- [ ] Tester aucun compte d'épargne, objectif CDF, montants USD/CDF non agrégés sans conversion.
- [ ] Une contribution n'augmente pas le disponible; retrait ne double pas les revenus.
- [ ] Contrôler historique et erreurs sans épargne négative inventée.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
