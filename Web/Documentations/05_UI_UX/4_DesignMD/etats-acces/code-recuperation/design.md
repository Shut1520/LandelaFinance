# État partagé — Code de récupération
[CodeRecuperation.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/acces/CodeRecuperation.jsx) · [Socle](../../socle/design.md). Composant après création/récupération, pas de route dédiée.
La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## Composition
Carte surface 480 px max, rayon 8, padding 24/32, pile 16. H2 « Votre code de récupération », valeur visible/sélectionnable (Geist, chiffres tabulaires, retour de ligne sans couper caractères) ; aide sur affichage unique et conservation sûre. Case « J’ai noté ce code », CTA Continuer Ember + Ink, inactif tant que non cochée. Clair/sombre. Mobile 390/320 largeur utile moins 32, code intégralement visible, scroll si nécessaire.
## Interactions
Afficher uniquement si réponse du service; focus au titre. Ne pas stocker/journaliser le code, ni afficher ancien code, pas de copie automatique. Erreur avant émission reste dans formulaire parent. Continuer selon garde existante.
## Recette
- [ ] Code long lisible en deux thèmes ; clavier et focus corrects.
- [ ] Continuer impossible avant confirmation ; nouveau code après récupération, ancien non affiché.
- [ ] Aucun accès métier avant fin du parcours.
