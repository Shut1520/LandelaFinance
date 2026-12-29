# Prévisions — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /previsions
**Source :** [PagePrevisions.jsx](../../../../../code/frontend/src/pages/previsions/PagePrevisions.jsx).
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
2. Filtrer par état et par échéance effective (report, ajustement ou date initiale). La fenêtre « Occurrences à venir » est indépendante et se fonde sur la date théorique ou initiale. Elle accepte une fin égale au début et jusqu’à 366 jours d’écart. Le service peut créer les échéances manquantes des récurrences actives dans cette fenêtre. Cette action ne crée aucune dépense. Afficher la date retenue pour la fenêtre et l’échéance effective quand elles diffèrent.
3. Réaliser (payer) : compte, montant réel, devise, nature, date/heure, taux ponctuel si devise diffère, frais réels; différencier prévu du réel, aucun débit à l'ouverture.
4. Le report demande une date strictement postérieure à l’échéance effective. Il ne collecte pas de motif. L’annulation demande confirmation avec le libellé, un motif facultatif et, pour une prévision récurrente, la portée. Arrêter la récurrence annule l’occurrence sélectionnée et les suivantes non réalisées. La modification et la création restent sur leurs routes dédiées.
5. Un paiement crée une dépense sur confirmation et actualise les montants réglés et restants selon la réponse du service. Les frais saisis utilisent la devise du paiement. La réussite, y compris celle d’un paiement partiel, s’annonce seulement après la réponse du service. Le tableau de bord actualise l’état « En retard » indépendamment des paiements.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester échéance dépassée, report, annulation, récurrence, paiement autre devise avec frais.
- [ ] Prévu et payé ne sont pas intégrés deux fois aux dépenses.
- [x] État vide d'une plage n'est pas absence globale de prévisions.
- [x] Le formulaire de réalisation ne confirme pas paiement en cas d'erreur.

Les stories couvrent les états du registre, la fenêtre d’occurrences et les actions. Dans Chromium, Échap ferme la confirmation d’annulation et rend le focus au bouton.

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px, en clair et sombre, avec un libellé long et le formulaire de paiement ouvert. Aucun débordement horizontal dans Chromium.
- [ ] Vérifier le zoom natif à 200 % et le parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
