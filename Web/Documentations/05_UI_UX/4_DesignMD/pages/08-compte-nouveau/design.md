# Nouveau compte — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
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

1. Nom obligatoire (100 caractères au plus), type de compte et option de classement dans l’épargne. Le type Épargne active automatiquement ce classement. Groupe LignesDevises : sélecteur devise, solde de départ, retrait et ajout d'une devise libre.
2. Solde initial = argent déjà possédé à création, avec zéro envoyé si le champ est laissé vide; futur argent reçu doit être enregistré comme revenu. Ne pas qualifier un solde initial comme revenu courant.
3. Proposer les devises actives renvoyées par le service (CDF et USD dans la configuration actuelle). Écarter les doublons et respecter la précision propre à chaque devise. Solde par devise, pas de total inventé.
4. Pendant la création, conserver le focus sur le bouton et bloquer la nouvelle soumission. Associer les refus aux champs concernés et conserver la saisie. Annuler revient à la liste des comptes. Si aucune devise libre, masquer l'ajout plutôt que simuler un troisième code.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester compte nouveau à zéro, nouveau compte avec deux soldes initiaux, et montant invalide.
- [ ] Vérifier les noms longs, erreur doublon de devise et rappel de solde initial.
- [ ] Retrait de ligne rend le focus à la ligne proche.
- [ ] Le succès renvoie à la liste ou comportement existant, pas une fausse notification.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.8

- Les stories présentent la saisie dans trois formats, le classement en épargne, la validation du nom, l’ajout et le retrait d’une devise ainsi que les états de chargement et de création.
- Chromium a vérifié un compte à deux devises à 320, 390, 667, 768, 1024 et 1440 px, dans les deux thèmes. L’aide reste sous le formulaire jusqu’à 1099 px et passe à droite à partir de 1100 px. Aucun défilement horizontal aux largeurs testées.
- Les tests de l’application couvrent la requête multidevise, la clé d’idempotence, le retour à la liste, les erreurs du serveur et le classement forcé des comptes de type Épargne. Le zoom à 200 % et la lecture avec une technologie d’assistance restent à vérifier manuellement.
