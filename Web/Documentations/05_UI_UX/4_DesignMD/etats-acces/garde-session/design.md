# État partagé — Vérification de session
[GardeSession.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/acces/GardeSession.jsx) · [Socle](../../socle/design.md). Pas de route dédiée.
La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## Composition
Pas de shell ni solde pendant vérification. Fond canvas, carte surface 440 px max, message « Vérification de la session… » ou message serveur actionnable. role=status pour attente, erreur annoncée, Réessayer si disponible. Pas de progression fictive ou CTA de création/connexion avant résolution. Mobile marges 16, padding 24, texte 14/22.
## Transitions
Garde existante décide : accès inexistant → premier lancement, session expirée → connexion, récupération volontaire → récupération, session valide → Routage, erreur requête → Réessayer. Conserver notation du code. Thème sans contournement de session.
## Recette
- [ ] Attente stable sans flash de données métier.
- [ ] Erreur et relance lisibles, pas de boucle trompeuse.
- [ ] Transitions et authentification existantes conservées ; deux thèmes et clavier.
