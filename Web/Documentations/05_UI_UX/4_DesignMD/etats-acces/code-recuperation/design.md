# État partagé — Code de récupération
[CodeRecuperation.jsx](../../../../../code/frontend/src/pages/acces/CodeRecuperation.jsx) · [Recette globale](../../recette-globale.md). État partagé après création ou récupération.
La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## Composition
Carte surface 480 px max, rayon 8, padding 24/32, pile 16. H2 « Votre code de récupération », valeur visible et sélectionnable en police monospace, avec retour à la ligne si nécessaire. Une aide explique son affichage unique et sa conservation. Case « J’ai noté ce code », CTA Continuer Ember + Ink, inactif tant que non cochée. Clair/sombre. Mobile 390/320 largeur utile moins 32, code intégralement visible, scroll si nécessaire.
## Interactions
Afficher uniquement si réponse du service; focus au titre. Ne pas stocker/journaliser le code, ni afficher ancien code, pas de copie automatique. Erreur avant émission reste dans formulaire parent. Continuer selon garde existante.
## Recette
- [ ] Code long lisible en deux thèmes ; clavier et focus corrects.
- [x] Confirmation obligatoire. Après récupération, seul le nouveau code apparaît.
- [x] Dans les parcours vérifiés, les données métier restent masquées pendant la confirmation.
