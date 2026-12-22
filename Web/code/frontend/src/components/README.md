# Composants LandelaFinance

Avant de créer un composant, vérifier si un composant existant couvre déjà le besoin.

## Où placer le code

- Garder les composants partagés ici, à côté de leur CSS. Un composant propre à un écran reste dans son dossier sous [pages](../pages/).
- Conserver la navigation et la structure générale dans [layouts](../layouts/).
- Extraire un élément quand plusieurs usages partagent le même comportement. Une apparence similaire ne suffit pas à fusionner deux formulaires métier.

## Noms et interfaces

Nommer les nouveaux composants et leurs propriétés métier en français, comme [Bouton](Bouton.jsx) et sa propriété `variante`. Garder les attributs React et HTML usuels tels que `onClick`, `disabled` et `type`. Conserver les noms et imports existants tant qu’ils répondent au besoin.

Utiliser le CSS natif et les [tokens en anglais](../styles/tokens/index.css). Choisir les couleurs par rôle, par exemple `--lf-accent-primary` avec `--lf-accent-foreground`. Les [thèmes](../styles/themes/) déterminent les valeurs.

## Migrer un composant

1. Relever les usages, les valeurs par défaut et les états à préserver. Par exemple, un bouton sans type explicite doit rester un bouton simple dans un formulaire.
2. Modifier le composant en place. Garder les calculs et les appels réseau hors des composants de présentation. Pour les montants, préserver la devise, la précision et la distinction entre zéro et valeur indisponible.
3. Documenter les états dans une story à côté du composant et tester les interactions au clavier. Vérifier les deux thèmes et les petites largeurs dans Storybook.
4. Depuis la racine du frontend, exécuter `npx storybook tools test run --changed`, puis `npm test`, `npm run lint` et `npm run build`.
