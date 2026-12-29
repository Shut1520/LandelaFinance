# Alertes — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /alertes
**Sources :** [Alertes.jsx](../../../../../code/frontend/src/pages/alertes/Alertes.jsx) et [PageAlertes.jsx](../../../../../code/frontend/src/pages/alertes/PageAlertes.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Comprendre les alertes en cours, celles résolues et leurs changements d'état. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col + Évaluer; filtre Statut 4 col et Niveau 4 col; liste 12 col, historique repliable sous chaque alerte. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtres 4+4; mobile : filtres en rangées, cartes avec libellé niveau, message, dates, historique accessible. |
| Action dominante | Évaluer les alertes |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. La gravité (« Information », « Attention », « Critique ») associe texte, icône et couleur. Le statut (« Active », « Résolue ») est affiché séparément. Une alerte résolue garde son dernier niveau de gravité.
2. Chaque carte reprend le type, le message et les dates de création et de résolution fournies par le service. L’ouverture de l’historique déclenche une requête indépendante qui affiche les niveaux et les commentaires enregistrés. La résolution peut être enregistrée sans changement de niveau. Une erreur dans l’historique ne masque pas le registre.
3. « Évaluer les alertes » est une action secondaire explicite qui bloque un nouvel envoi pendant le traitement. Le service évalue les alertes budgétaires. Sa réponse ne recense pas toutes les résolutions. Le registre et les historiques ouverts sont donc relus après succès. L’écran affiche une confirmation d’exécution sans déduire un nombre de résolutions.
4. Les filtres de statut et de niveau se combinent et s’appliquent à toutes les pages. L’écran distingue un registre vide d’un filtre sans résultat. Le lien « Paramètres des alertes » ouvre les réglages disponibles.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester filtre sans résultat, évaluation réussie/échouée, alerte critique et résolue.
- [x] Vérifier que le niveau de gravité est indiqué par du texte sur chaque carte.
- [x] Ouvrir l’historique au clavier. Le chargement conserve le focus sur le résumé.
- [x] Présenter le résultat de l’évaluation par un message textuel, sans clignotement ni son.

Le test d’intégration couvre une résolution absente de la réponse d’évaluation. Le statut et l’historique actualisés l’affichent après relecture.

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px en clair et sombre, avec un message long et un historique ouvert. Aucun débordement horizontal dans Chromium.
- [ ] Vérifier le zoom natif à 200 % et un parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
