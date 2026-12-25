# Modifier le compte — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /comptes/:id/modifier
**Source :** [Web/code/frontend/src/pages/comptes/PageModifierCompte.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/comptes/PageModifierCompte.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Modifier les attributs du compte sans réécrire les mouvements ni transformer un futur revenu en solde initial. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour + nom 12 col; formulaire attributs 7 col, état/désignation épargne 5 col; devises tenues 12 col et ajout en ligne. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : sections pleine largeur 8 col; mobile : retour, statut, formulaire nom/type, épargne, devises puis ajout. |
| Action dominante | Enregistrer les modifications du nom/type; actions de désignation et ajout séparées |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Charger compte, devise et état; nom/type avec validation et bouton Enregistrer inactif si pas de modification; afficher erreur située.
2. Désignation épargne explicite et conséquence sur disponibilité; pas d'enveloppe virtuelle. Une réactivation n'efface pas le passé; compte désactivé affiche l'état avant les commandes.
3. Devises tenues : afficher montants et soldes d'origine si fournis; Ajouter devise et solde de départ conformément au service (ne pas éditer rétroactivement un ancien solde).
4. Chaque mutation a son propre retour succès/erreur et actualise les données. Aucun bouton global ne combine plusieurs opérations non atomiques.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester compte actif/désactivé, passage vers ou depuis épargne, devise supplémentaire disponible ou déjà présente.
- [ ] Les autres valeurs ne sont pas perdues en cas d'échec d'une section.
- [ ] La désignation du compte comme épargne n'est pas une transaction fictive.
- [ ] Retour aux comptes visible, champs non modifiés ne déclenchent pas d'envoi.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
