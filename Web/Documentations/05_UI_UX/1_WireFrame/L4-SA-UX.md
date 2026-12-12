# L4-SA-UX — Wireframes sauvegarde, restauration, export et accès

Lot 4 — UC-057 à UC-061 et UC-063 à UC-066. Les écrans sont réalisés en React directement
depuis le contrat `openapi.yaml` 1.5.0 (les maquettes Figma ne sont plus produites) ; ce
document décrit leur structure, leurs états et les règles affichées. Le paquet UX reste
`partiel` tant qu’aucune maquette validée n’existe.

## Direction et canevas

- Reprendre les fondations FinTrack : papier, encre bleue pour les actions, graphite pour les
  montants ; Literata pour les titres, Schibsted Grotesk pour le texte. Canevas ordinateur
  1280 px et téléphone 390 px.
- La restauration est l’action la plus destructive de l’application : elle exige toujours une
  confirmation explicite en deux temps, avec un avertissement nommant la sauvegarde de
  sécurité créée automatiquement avant remplacement. Aucune restauration silencieuse.
- Les téléchargements passent par le navigateur (blob) : sauvegarde SQLite vérifiée par son
  empreinte avant envoi, export CSV lisible dans un tableur. Le CSV n’est jamais présenté
  comme un moyen de restauration.

## 1. Sauvegardes — `/sauvegardes` (UC-057, UC-059, UC-060)

**Entrées API :** SAV-01 (liste), SAV-02 (création manuelle idempotente), SAV-03
(téléchargement après vérification d’empreinte), SAV-05 (restauration).

**Structure**

1. Bouton « Créer une sauvegarde » (envoi unique par clé d’idempotence ; message de succès
   nommant le fichier créé).
2. Tableau des sauvegardes : nom du fichier (empreinte SHA-256 en infobulle), date de
   création, type (Manuelle / Automatique / Sécurité), version de schéma, taille lisible
   (o/Ko/Mo), actions Télécharger et Restaurer par ligne.
3. Confirmation de restauration : avertissement explicite — les données actuelles seront
   remplacées, une sauvegarde de sécurité sera créée avant tout remplacement et la
   restauration ne sera pas lancée si elle échoue — puis « Confirmer la restauration » ou
   « Annuler ». Après une restauration réussie, l’utilisateur peut devoir se reconnecter
   (la session restaurée peut être antérieure à la session courante).

**États :** chargement, erreur avec réessai, liste vide (« Aucune sauvegarde pour le
moment »), création en cours (bouton désactivé), erreur de téléchargement ou de
restauration affichée près des actions.

## 2. Journal des restaurations (UC-060)

**Entrée API :** SAV-06.

**Structure :** tableau date, sauvegarde restaurée, sauvegarde de sécurité, résultat
(badges Réussie / Échec) ; bouton « Exporter le journal (CSV) » qui génère un CSV local
depuis les listes SAV-01/SAV-06 (aucun calcul financier côté interface).

## 3. Export CSV des transactions — `/sauvegardes`, section export (UC-061)

**Entrée API :** EXP-01.

**Structure :** filtres période / compte / catégorie / type / statut (mêmes filtres que la
recherche de l’historique), bouton « Télécharger le CSV ». Le fichier produit est en
séparateur `;` avec BOM UTF-8, lisible dans Excel ; les opérations annulées y figurent
sauf filtre de statut, la colonne statut les distingue.

## 4. Accès (UC-063 à UC-066, livrés au lot 1)

Connexion, création de l’accès et récupération existent depuis le lot 1 (S-07) et ne changent
pas dans L4-SA ; le changement de mot de passe vit dans l’écran Paramètres. Ces écrans restent
ceux des maquettes du lot 1.

## 5. Sauvegarde automatique (UC-058)

Aucun écran nouveau : la fréquence se règle dans Paramètres (`sauvegarde_auto_frequence`) ;
l’exécution est assurée par le planificateur interne au démarrage et à l’ouverture du
tableau de bord, et exposée par SAV-04. Les sauvegardes automatiques apparaissent dans la
liste avec le type « Automatique », téléchargeables et restaurables comme les manuelles.

**Adaptation mobile :** tableaux à défilement horizontal avec en-têtes de lignes, actions
côte à côte enroulées, confirmation en pleine largeur accessible au pouce.

**Alignement du contrat (13/12/2026, openapi.yaml 1.5.0) :** SAV-04 typé
(`ExecutionSauvegardeAutomatique`), SAV-05 complété du 404 et d’un schéma d’entrée nommé,
`statut` d’EXP-01 énuméré comme HIS-01, colonne `taille_octets` ajoutée par migration 007
(INC-37, INC-38). L’export Excel/PDF (EXP-02, UC-062) reste au lot 5 et n’est pas suggéré
par l’interface.
