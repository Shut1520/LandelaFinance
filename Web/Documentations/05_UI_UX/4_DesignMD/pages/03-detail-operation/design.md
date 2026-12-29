# Détail de l’opération — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /transactions/:id
**Source historique :** [Web/code/frontend/src/pages/historique/PageDetailOperation.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/historique/PageDetailOperation.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/historique/PageDetailOperation.jsx)

## 1. Intention et limite fonctionnelle

Expliquer l’origine, les effets et les corrections d'une opération unique. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Lien de retour avec restauration de la recherche et titre sur 12 colonnes. carte récapitulative 8 col (type, description, montant, statut, date, compte, catégorie selon réponse), actions 4 col; paiements, remboursements, financement en sections 12 col conditionnelles. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : résumé 8 col, actions sous résumé; mobile : montant et statut en premier, sections compte/devise/date puis actions; dialogues défilants dans la hauteur disponible. |
| Action dominante | Modifier (si autorisé); Annuler en action danger distincte |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Le montant d'origine et la devise sont conservés; ne pas réécrire les valeurs historiques avec le taux courant. Afficher la date de création, le statut et la trace d’annulation quand ils sont fournis. Le compte de l’opération est indiqué par son identifiant. Le journal complet des modifications reste dans la vue dédiée.
2. Paiements : rendre visibles les lignes existantes; Ajouter un paiement ouvre montant, devise, taux conditionnel, date; distinguer réglé/restant si fourni. Remboursements : compte destination, montant reçu, devise, date, taux et choix si dépassement du restant remboursable.
3. Financement : sources et allocations, dialogue réaffectation avec motif; ne pas confondre source de financement et compte de débit.
4. Modifier : description et montant avec motif. Le montant d’une dépense réglée en plusieurs devises reste en lecture seule. Annulation définitive : impacts et autorisation du serveur, motif obligatoire, case de confirmation, statut conservé. Erreurs serveur lisibles.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester opération inexistante, annulée, avec paiement partiel, remboursement interdevise, réaffectation; masquer uniquement actions inapplicables.
- [ ] Après une mutation, état rafraîchi et retour focus sur commande cohérente.
- [ ] Aucune mutation déclenchée par un clic sur la carte ou l'ouverture d'un dialogue.
- [ ] Les libellés 'paiement' et 'remboursement reçu' ne sont jamais interchangeables.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.3

Les [aperçus Storybook](../../../../../code/frontend/src/pages/historique/DetailOperation.stories.jsx) couvrent les trois formats et montrent une dépense avec paiement partiel, remboursement interdevise et financement. Les autres aperçus présentent le chargement, la lecture en erreur, une opération introuvable ou annulée et la confirmation d’annulation.

Le contrôle Chromium sur le build de production couvre six largeurs de 320 à 1 440 px dans les deux thèmes. Les formulaires et le dialogue restent dans la largeur de la page, y compris en paysage. L’ouverture du formulaire de paiement place le focus sur le premier champ. La fermeture du dialogue d’édition le rend à « Modifier ».

Les essais manuels au lecteur d’écran et à 200 % de zoom restent à faire.
