# Nouvelle prévision — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /previsions/nouvelle
**Sources :** [NouvellePrevision.jsx](../../../../../code/frontend/src/pages/previsions/NouvellePrevision.jsx) et [PagePrevision.jsx](../../../../../code/frontend/src/pages/previsions/PagePrevision.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Créer une dépense future estimée ou précise, éventuellement récurrente, sans transaction réelle. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour + titre 12 col; formulaire 8 col, récapitulatif proposé 4 col; groupes identité, montant/devise/estimation, compte/date, récurrence, frais prévus. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : récapitulatif sous formulaire 8 col; mobile : groupe date, fréquence et jours conditionnels en pile; frais répétés avec libellé + montant + retirer. |
| Action dominante | Créer la prévision |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Le libellé (100 caractères maximum), la catégorie de dépense active, la devise et un montant strictement positif sont requis. Le compte suggéré est facultatif. La saisie accepte la virgule ou le point pour les USD (deux décimales maximum) et des montants entiers en CDF.
2. Sans récurrence, la date d’échéance est obligatoire. Pour une série, le champ d’échéance simple laisse place à une date de début obligatoire et à une date de fin facultative. La date de début renseigne aussi le champ technique date_echeance requis par l’API. Le service détermine ensuite la première occurrence effective. Le jour du mois ne concerne que la fréquence mensuelle. La règle des jours inexistants concerne les fréquences mensuelle et annuelle. La règle des jours non ouvrés suit les réglages du service.
3. Les frais prévus utilisent la devise du montant principal. Une ligne entièrement vide est ignorée. Une ligne partielle doit être complétée ou retirée. Le récapitulatif liste les frais séparément, sans présenter de débit ni de montant agrégé.
4. Le récapitulatif reprend les valeurs saisies, dont la date d’échéance simple ou le début de la série. Il ne projette pas de calendrier. La création revient au registre après confirmation du service. Un refus conserve la saisie.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester une dépense simple, estimée, jour 31, week-end, récurrence sans fin.
- [x] Tester la création sans compte, l’erreur de montant et la conservation de la saisie après un refus.
- [x] Vérifier que l’enregistrement ne modifie pas le solde et ne crée aucun mouvement réel.
- [x] Les champs de récurrence sont cachés/inactifs si non choisis.

Le clavier permet de retirer une ligne de frais. Le focus retourne alors au bouton « Ajouter un frais prévu ».

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px en clair et sombre, formulaire et récurrence remplis avec des libellés longs. Aucun débordement horizontal dans Chromium.
- [ ] Vérifier le zoom natif à 200 % et un parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
