# Recette globale de la refonte LandelaFinance

La recette couvre les [29 vues et états actifs](README.md#index-des-vues) sur `design/landela-ui`, à partir de `c8ab261`. Le frontend compilé et FastAPI tournent sur la même origine locale, avec une base SQLite de recette et des données fictives.

## Parcours exécutés dans Chromium avec l’API locale

| Parcours | Vérifications effectuées |
| --- | --- |
| Accès et session | Création de l’accès, confirmation du premier code, blocage d’une route métier après déconnexion, récupération avec émission d’un nouveau code, connexion avec le nouveau mot de passe. Vérification de session retardée, échec réseau simulé puis récupération par « Réessayer ». |
| Comptes et opérations | Création d’un compte, simulation puis enregistrement d’une dépense, lecture dans le registre et dans le détail. Qualification d’une entrée en revenu, puis comparaison et validation d’un doublon légitime. |
| Données de pilotage | Budget, prévision, objectif d’épargne et contribution, dette et remboursement alimentés via l’API. Affichage dans les registres, modification d’une prévision et relecture. |
| Devises et préférences | Premier taux fixé depuis l’écran et relu via l’API. Seuil d’alerte modifié depuis Paramètres et relu via l’API. |
| Rapports et sauvegardes | Téléchargement du bilan mensuel en PDF et de la synthèse annuelle en XLSX. Création et téléchargement d’une sauvegarde, restauration confirmée, affichage du retour de restauration puis export des transactions en CSV. |

## Responsive, thèmes et accessibilité

- Les 26 routes authentifiées ont été ouvertes avec les données de recette dans les deux thèmes. Aucun débordement au niveau de la page aux largeurs de 320, 390, 667, 768, 1 024 et 1 440 px. Les registres défilables gardent leur propre zone de défilement.
- À 200 % de zoom natif dans Chromium, les 26 routes authentifiées ont été vérifiées en clair et en sombre. La largeur utile au zoom était de 640 px à partir de 1 280 px.
- Le premier lancement, la remise du code initial, la connexion, le formulaire de récupération et la remise du nouveau code ont également été vérifiés de 320 à 1 440 px, à 200 % de zoom et avec Axe, en clair et en sombre.
- Le choix du thème dans Paramètres prend effet et persiste au rechargement. En mode Système, l’interface suit le changement clair/sombre de Chromium.
- Axe n’a signalé aucune violation dans les états de page visités sur les 26 routes authentifiées à 390 px en clair et en sombre. Les états d’attente, d’erreur et de relance vers la connexion ont aussi passé le contrôle Axe en clair et en sombre. Les mesures de largeur de ces états ont couvert 320 à 1 440 px.
- Parcours clavier contrôlés pour le lien d’évitement, l’ouverture de « Plus », le changement de destination et son repère actif, ainsi que la relance après erreur de session. Les titres et les noms des contrôles de connexion ont été relevés dans l’arbre d’accessibilité de Chromium, ainsi que les titres du premier lancement et de la récupération.

## Écart corrigé

La [vérification de session](etats-acces/garde-session/design.md) présentait un chargement générique dans l’ancienne carte d’accès. Elle réutilise désormais la carte LandelaFinance et les états de requête du Design System. L’attente indique ce qui est en cours. Lors d’un premier échec, le titre reçoit le focus et la commande « Réessayer » reste accessible au clavier. Une erreur d’actualisation avec une session déjà connue préserve l’écran en cours.

## Retour de recette sur iPhone

Dans Safari, après une navigation vers Transactions et Habitudes et comparaison, le titre recevait le focus mais l’en-tête LandelaFinance se retrouvait hors de la zone visible. La navigation replace désormais la page en haut et donne le focus au titre sans laisser le navigateur déplacer la vue. Le bandeau a été confirmé visible dès l’ouverture des deux écrans dans Safari sur iPhone. Le scénario Storybook vérifie aussi le retour en haut et le focus du titre après navigation depuis une page déjà défilée.

Les essais manuels dans Safari avec VoiceOver sur iPhone ont été validés par l’utilisateur. Sur Connexion, les champs Nom d’utilisateur et Mot de passe et le bouton Se connecter sont annoncés. Dans la navigation mobile, VoiceOver annonce le titre « Plus », puis le titre « Habitudes et comparaison » après activation du lien. L’essai de Nouvelle opération a également été validé.

## Vérifications automatisées

- Le lint, le build de production et les 192 tests frontend passent.
- Les 433 scénarios Storybook passent dans Chromium. Le contrôle automatisé d’accessibilité ne relève aucune violation.
- Les 335 tests backend passent sur des bases temporaires isolées.

Les résultats ci-dessus couvrent les états visités et les parcours décrits. Les contrôles sur iPhone avec VoiceOver portent sur les trois parcours ci-dessus. Les états de réserve hors routage sont décrits dans leurs fiches.
