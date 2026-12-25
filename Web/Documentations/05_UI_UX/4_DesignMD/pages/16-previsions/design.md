# Prévisions — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /previsions
**Source :** [Web/code/frontend/src/pages/previsions/PagePrevisions.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/previsions/PagePrevisions.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Anticiper les dépenses planifiées sans les débiter avant une réalisation explicite. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête + Nouvelle prévision; filtre état et plage date 12 col; liste échéances 8 col, occurrences à venir 4 col ou section dessous; actions contextualisées. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : liste 8 col, occurrences dessous; mobile : filtres en deux rangées, date & montant prévu en tête de chaque carte, états visibles, actions détail repliées. |
| Action dominante | Nouvelle prévision → /previsions/nouvelle |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Afficher état, libellé, montant prévu, date, estimation, devise, règle récurrence/échéance et frais si fournis; distinguer visuellement prévue, reportée, en retard, réalisée, annulée.
2. Filtrer par état/du/au; bloc Occurrences à venir avec fenêtre choisie et bouton Afficher les occurrences; distinguer occurrence calculée d'une transaction.
3. Réaliser (payer) : compte, montant réel, devise, nature, date/heure, taux ponctuel si devise diffère, frais réels; différencier prévu du réel, aucun débit à l'ouverture.
4. Reporter : nouvelle date et contexte/motif si offert; annuler via action distincte, motif selon règles; modification par route id. Récurrence : bascule/état et portée selon backend.
5. Prévision échue non payée ne devient pas automatiquement dépense réelle; confirmation utilisateur et rapprochement selon règles métier. Ne pas inventer de paiement.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester échéance dépassée, report, annulation, récurrence, paiement autre devise avec frais.
- [ ] Prévu et payé ne sont pas intégrés deux fois aux dépenses.
- [ ] État vide d'une plage n'est pas absence globale de prévisions.
- [ ] Le formulaire de réalisation ne confirme pas paiement en cas d'erreur.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
