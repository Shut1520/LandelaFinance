# Nouvelle opération — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /operations/nouvelle
**Source historique :** [Web/code/frontend/src/pages/operations/PageNouvelleOperation.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/operations/PageNouvelleOperation.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/operations/PageNouvelleOperation.jsx)

## 1. Intention et limite fonctionnelle

Enregistrer un mouvement quotidien rapidement, même minime, sans sacrifier exactitude ni justification. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; onglets Dépense/Revenu/Transfert/À qualifier sur 12; formulaire 8 col, panneau récapitulatif et simulation 4 col; groupes compte/devise, montant, qualification et détails; actions en bas. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : formulaire 8 col et récapitulatif dessous; mobile : onglets sur deux lignes ou liste déroulante accessible; un champ par rangée, montant et devise voisins si place; CTA accessible au-dessus de navigation mobile. |
| Action dominante | Enregistrer (une validation par type) |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Dépense : compte, devise, montant, montant réglé maintenant, devise du premier paiement, taux seulement si différente, catégorie, nature, description. Sources facultatives avec restant et montant alloué; Simuler donne verdict explicite. La simulation vérifie le solde du compte dans la devise débitée et prend le montant réglé maintenant en cas de paiement partiel. Si les fonds sont insuffisants, la saisie identique reste bloquée jusqu’à une nouvelle simulation favorable ou une modification du paiement. Enregistrer au préalable le revenu ou le remboursement réel si nécessaire. Le serveur valide la répartition et le taux lors de l’enregistrement.
2. Revenu : compte, devise, montant, catégorie, description, nature régulier/exceptionnel; don d'ami = exceptionnel. Afficher l'alerte doublon et décision explicite avant confirmation éventuelle.
3. Transfert : source/destination et leurs devises, montant, description; montrer taux/équivalence uniquement fournis par backend ou si le formulaire l'expose. L'épargne est une sortie du disponible dans le suivi, même si mouvement de compte; ne pas la traiter comme revenu.
4. À qualifier : compte, sens entrée/sortie, devise, montant, date, description, note; expliquer que solde est impacté mais revenus/dépenses/budgets/analyses ne le sont pas avant qualification.
5. Ne pas effacer la saisie sur rejet; signaler les champs requis, conserver un brouillon par type pendant la visite de la page. Désactiver les champs et l’enregistrement pendant l’envoi.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester 10 USD disponibles, tentative 20 USD sans source additionnelle : rejet, jamais succès fictif.
- [ ] Tester revenu exceptionnel, transfert interdevise, montant minime CDF, doublon et erreur API.
- [ ] Les actions Simuler et Enregistrer sont visuellement distinctes; simulation n'enregistre rien.
- [ ] Tester À qualifier, enregistrement et lien vers liste À qualifier; pas d'inclusion prématurée dans agrégats.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.4

Les [aperçus Storybook](../../../../../code/frontend/src/pages/operations/NouvelleOperation.stories.jsx) couvrent les trois formats ainsi que le chargement, l’enregistrement, les fonds insuffisants, le doublon et une erreur de saisie renvoyée par le service. Les exemples utilisent des données fictives.

Le contrôle Chromium sur le build de production couvre les quatre types, en clair et sombre, à six largeurs de 320 à 1 440 px. Il vérifie la conservation du brouillon sur changement de type, le paiement partiel interdevise et le blocage après une simulation insuffisante. Aucun enregistrement ne part pendant la simulation.

Les essais manuels au lecteur d’écran et à 200 % de zoom restent à faire.
