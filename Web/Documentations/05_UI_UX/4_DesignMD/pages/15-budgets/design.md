# Budgets — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /budgets
**Source :** [PageBudgets.jsx](../../../../../code/frontend/src/pages/budgets/PageBudgets.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Comparer limite et consommation sur une période, adapter le budget sans perdre les versions précédentes. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; formulaire nouveau budget 5 col; liste 7 col avec filtre statut et suivi; cartes consommation alignées et limite catégorie; détails modification/clôture. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : création 8 col et suivi dessous; mobile : carte libellé, période, limite, dépensé, restant et pourcentage; catégories verticales. |
| Action dominante | Créer un budget |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Formulaire libellé, portée Global/Par catégorie, devise USD/CDF, début/fin, montant global ou limites par catégorie; expliquer devise de référence selon logique backend. Ne pas imposer arbitrairement une somme en USD.
2. Carte de suivi : budget libellé, période, statut, limite, dépense, reste et consommation avec pourcentage; dépassement textuel, pas seulement rouge. Si limite 0 ou indisponible ne pas afficher un % absurde.
3. Changement de limite : action Modifier, motif obligatoire, nouvelle version; une adaptation ponctuelle ex. décembre 200→300 ne doit pas écraser les autres périodes ni l'historique. Les choix de portée réellement supportés priment; en cas d'écart métier ouvrir une décision produit.
4. Clôturer via action secondaire avec contexte, statut après réponse; montrer dépassements par catégorie et version pertinente selon résultats.
5. Vue de suivi mobile : nombre exact visible et barre plafonnée graphiquement, signaler >100% par texte et couleur de statut.

Les deux dates peuvent être identiques. La fin ne peut pas précéder le début. Les montants du suivi, le reste et la projection proviennent du service et sont affichés dans la devise de chaque montant. Le suivi cumule les dépenses de la période selon la version applicable à leur date. La limite affichée est celle de la version courante.

Le registre charge les budgets par page et le suivi par carte. La liste fournit la version courante. Le détail, chargé à l’ouverture de l’historique, fournit les versions, leurs dates d’effet, leurs motifs et leurs limites. La modification d’un budget actif sur sa période crée une version applicable à la date retenue par le service. Elle conserve le libellé, la devise, la période et la portée. Pour un budget par catégorie, les limites soumises remplacent celles de la version courante.

La clôture demande une confirmation nommant le budget. Le service l’autorise à partir de la fin de période. Un refus reste affiché dans la confirmation et l’historique reste consultable après clôture.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester budget global, catégoriel, USD/CDF, 80%, 100%, 120%, période passée.
- [x] Tester modification avec motif et vérifier sauvegarde de version; pas de rétroaction arbitraire.
- [x] Filtre vide, requête de suivi d'un budget en erreur : les autres budgets restent consultables.
- [x] Les dates début/fin invalides ne partent pas au serveur.

Les stories couvrent ces cas et la confirmation de clôture. Le test clavier dans Chromium vérifie qu’Échap ferme le dialogue et rend le focus au bouton.

## 6. Définition de terminé

- [x] Contrôler le rendu de 320 à 1440 px dans Chromium en clair et sombre. Aucun débordement horizontal sur les données de recette.
- [ ] Vérifier le zoom natif à 200 %, les libellés longs et le parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
