# Modifier la prévision — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /previsions/:id/modifier
**Sources :** [ModifierPrevision.jsx](../../../../../code/frontend/src/pages/previsions/ModifierPrevision.jsx) et [PagePrevision.jsx](../../../../../code/frontend/src/pages/previsions/PagePrevision.jsx).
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

1. Charger la prévision par son identifiant. Préremplir les champs en gardant la devise lisible en lecture seule, car elle constitue l’unité de suivi. Une prévision réalisée ou annulée reste consultable.
2. La portée « Cette occurrence et les suivantes » est disponible sur les prévisions récurrentes. Elle vise les occurrences ouvertes à la date théorique sélectionnée ou après. Le formulaire transmet uniquement les champs modifiés pour préserver les valeurs propres aux autres occurrences.
3. Une date d’échéance isolée se modifie avec la portée « Cette occurrence ». Le report enregistré conserve sa priorité. La nouvelle règle de récurrence est explicite et s’applique avec la portée étendue. Son début est proposé à la date théorique sélectionnée. Le service rattache les occurrences concernées en conservant leurs dates déjà enregistrées.
4. Les frais prévus et réels sont affichés en lecture seule. Le contrat de modification ne reçoit ni frais ni devise et ne crée aucun paiement.
5. Le succès ramène au registre. Un refus conserve le brouillon et la portée. Une prévision introuvable affiche un état dédié avec le retour au registre.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester édition simple, récurrente portée unique ou étendue, nouvelle règle et frais en lecture seule.
- [x] Devise non éditable et lisible; aucune mutation de paiement enregistré.
- [x] Tester conflit ou état non modifiable : message serveur et retour.
- [x] Vérifier que la modification met à jour les occurrences par identifiant et revient au registre après confirmation du service.

La touche Espace ouvre les champs de la nouvelle règle depuis sa case à cocher. Le formulaire de création réutilise la même règle de saisie.

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px en clair et sombre, avec un libellé long et le formulaire de nouvelle règle ouvert. Aucun débordement horizontal dans Chromium.
- [ ] Vérifier le zoom natif à 200 % et un parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
