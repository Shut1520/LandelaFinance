# Modifier la prévision — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /previsions/:id/modifier
**Source :** [Web/code/frontend/src/pages/previsions/PagePrevision.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/previsions/PagePrevision.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Adapter une prévision existante et choisir la portée de l'évolution sans toucher à des paiements historiques. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour + titre avec état/récurrence 12 col; formulaire prérempli 8 col; rappel état/portée 4 col; édition de règle dans un groupe distinct. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette et mobile : rappel d'état avant formulaire, portée juste avant les changements de récurrence, puis frais; CTA après synthèse. |
| Action dominante | Enregistrer les modifications |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Charger prévision id, compte/catégorie; formulaire prérempli; devise verrouillée en édition telle que source. Expliquer la raison du verrou, ne pas masquer la devise.
2. Sur récurrence : choix de portée du composant et case Modifier la règle de récurrence; rendre visibles les échéances concernées selon données, ne pas appliquer rétroactivement aux clôturées.
3. Champs identiques à création selon éligibilité, estimé, date, compte suggéré, frais; différencier 'nouvelle règle' des données modifiées sur occurrence.
4. Retour liste et sauvegarde explicite; en erreur API garder modifications et portée; si prévision introuvable, ne pas charger un formulaire vide pouvant créer autre prévision.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester édition simple, récurrente portée unique/future selon valeurs API, frais modifiés.
- [ ] Devise non éditable et lisible; aucune mutation de paiement enregistré.
- [ ] Tester conflit ou état non modifiable : message serveur et retour.
- [ ] Le succès ne duplique pas une occurrence et détails reflètent nouvelles valeurs.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
