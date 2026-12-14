# L5-UX — Wireframes export Excel/PDF et notifications externes

Lot 5 — UC-062 (export) et UC-047 (notifications). Les écrans sont réalisés en React
directement depuis le contrat `openapi.yaml` 1.6.0 (les maquettes Figma ne sont plus
produites) ; ce document décrit leur structure et leurs états. Les paquets UX restent
`partiels` tant qu’aucune maquette validée n’existe.

## 1. Export Excel/PDF d’un rapport (UC-062, EXP-02)

**Entrées API :** `GET /export/rapport?rapport=MENSUEL|ANNUEL|TRANSACTIONS&format=XLSX|PDF`
(+ `mois` pour MENSUEL, `annee` pour ANNUEL, filtres EXP-01 pour TRANSACTIONS).

**Structure**

1. Sur le **bilan mensuel** (`/rapports/mensuel`) : boutons « Exporter en PDF » et
   « Exporter en Excel (XLSX) » sous le sélecteur de mois, visibles dès que le bilan est
   chargé. Le fichier (`rapport-mensuel-AAAA-MM.pdf/.xlsx`) porte les mêmes chiffres
   que l’écran (CA-RA-02) : synthèse, répartition par catégorie et par nature, budgets
   et dépassements, comparaison avec le mois précédent, constats.
2. Sur la **synthèse annuelle** (`/rapports/annuel`) : mêmes boutons
   (`rapport-annuel-AAAA.pdf/.xlsx`) : totaux annuels, les douze mois, répartition,
   comparaison, constats.
3. Sur **Sauvegardes** (`/sauvegardes`, section export des transactions) : à côté du
   bouton CSV existant, boutons « Excel (XLSX) » et « PDF » utilisant les mêmes filtres
   (période, compte, catégorie, type, statut) et les mêmes colonnes que le CSV.

**États :** export en cours (boutons désactivés, libellé « Export en cours… »), erreur
affichée près des boutons, téléchargement par le navigateur (blob) comme le CSV.

## 2. Notifications externes (UC-047, ALE-04/ALE-05)

**Entrées API :** `GET|PUT /notifications-externes`. Section « Notifications externes »
de l’écran Paramètres, sous les préférences et avant le mot de passe.

**Structure**

1. Case « Les activer » (désactivée par défaut, EF-AL-005/CA-BU-07), sélecteur de canal
   (E-mail / Messagerie) et champ destination, désactivés tant que la case est décochée.
2. Aide permanente : sans connecteur d’envoi configuré dans cette installation, les
   tentatives sont journalisées sans être envoyées (transparence plutôt que silence).
3. Bouton « Enregistrer » ; refus du serveur affiché en bandeau (ex. destination requise
   quand les notifications sont activées).
4. Liste « Dernières tentatives » (réponses ALE-04) : date, canal, destination, statut
   (Envoyée / Non envoyée / En attente) et raison éventuelle.

**États :** chargement, erreur avec réessai, configuration relue après enregistrement,
journal vide masqué.

## 3. Alignement du contrat (14/12/2026, openapi.yaml 1.6.0)

EXP-02 : filtres transactions ajoutés (INC-40) ; ALE-04/05 : schémas typés et journal
embarqué dans la vue de configuration (INC-41). Migration 008 (schéma v8) : tables
`notification_externe_config` (unique, inactive par défaut) et `notification_externe`
(journal en lecture seule).
