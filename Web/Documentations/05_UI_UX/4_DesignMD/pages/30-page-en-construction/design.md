# Page en construction (hors routage actuel) — spécification design

**Version :** 1.0 · **Statut :** Composant hors routage actuel, à utiliser seulement après validation.
**Route / état :** Aucune route active – composant de réserve
**Source :** [Web/code/frontend/src/pages/PageEnConstruction.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/PageEnConstruction.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Afficher honnêtement l'indisponibilité d'un module seulement si le produit l'expose ultérieurement. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Shell selon contexte si intégré; titre de module 12 col, message court et retour vers page accessible; pas de dashboard fictif. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette/mobile : simple groupe pleine largeur avec retour; pas de décor marketing, pas d'animation d'attente permanente. |
| Action dominante | Revenir à la page précédente ou Tableau de bord (proposition si réactivée) |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Composant actuellement non référencé dans App.jsx; ne pas l'ajouter au routage ou inventer de modules à venir.
2. Conserver titre fourni et message d'indisponibilité. La version de code dit 'Cette page arrive avec son module du lot 1' ; une version future doit adapter le message au statut réel.
3. Ne pas simuler données, CTA principal métier ou boutons inactifs trompeurs; aucune date de disponibilité inventée.
4. Si réactivée, distinguer indisponibilité planifiée d'erreur 404 et d'échec réseau.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Confirmer qu'aucune route existante n'est remplacée par ce composant.
- [ ] Si réutilisée, annoncer clairement l'état et fournir un retour fonctionnel.
- [ ] Pas de contenu factice, pas de spinner sans limite.
- [ ] Le titre dynamique est accessible et non tronqué.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
