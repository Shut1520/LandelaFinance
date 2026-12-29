# Taux de change — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /taux-de-change
**Source :** [Web/code/frontend/src/pages/taux/PageTaux.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/taux/PageTaux.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Fixer un taux USD/CDF explicite, convertir un montant et consulter la trace des évolutions. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; taux courant grand 12 col; fixation du taux 6 col, convertisseur 6 col; historique 12 col. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : deux panneaux 4+4 si lisibles; mobile : taux, fixation, conversion, historique; taux en toutes lettres '1 USD = … CDF'. |
| Action dominante | Enregistrer le taux |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. État initial sans taux : afficher Fixer le taux de départ et désactiver conversion jusqu'au taux valide, pas de taux par défaut arbitraire.
2. Le taux s’exprime en CDF pour 1 USD, avec quatre décimales au maximum. Le taux de départ s’enregistre directement et le motif y est facultatif. Un remplacement exige un motif et une confirmation qui montre l’ancien taux, le nouveau et le motif. Les opérations précédentes conservent leur taux.
3. Le convertisseur simule les deux sens au taux courant via le serveur. Le résultat est identifié comme une estimation et rappelle le taux ainsi que l’arrondi utilisé. Une modification du montant ou du sens retire l’ancienne estimation. La simulation ne modifie aucun compte.
4. L’historique affiche l’année en cours par défaut. Le filtre de période permet de consulter les autres versions dans leur ordre serveur, avec date, taux et motif. Les lignes chargées restent visibles si la page suivante échoue.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester absence de taux, taux invalide, ancien/nouveau, motif manquant et envoi échoué.
- [ ] Tester 1 USD vers CDF et CDF vers USD; afficher référence clairement.
- [ ] Un changement de taux n'altère pas les transactions historiques.
- [ ] Le taux conservé apparaît après confirmation/rafraîchissement.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.11

- Dix-sept stories couvrent les formats, l’initialisation, le remplacement et ses refus, la simulation dans les deux sens, les états de chargement et la pagination. L’audit automatisé d’accessibilité ne signale aucune violation.
- Chromium a vérifié le premier usage et l’estimation à 320, 390, 667, 768, 1024 et 1440 px dans les deux thèmes. Les panneaux passent côte à côte à partir de 768 px. La confirmation avec un motif long tient à 320 px.
- Les tests de l’application contrôlent l’envoi idempotent du taux, le motif affiché dans la confirmation, les réponses du serveur et la disparition de l’ancienne estimation lors d’une nouvelle saisie. Le lecteur d’écran et le zoom à 200 % restent à vérifier manuellement.
