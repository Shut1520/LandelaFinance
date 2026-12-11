-- =====================================================================
-- FinTrack — schéma SQLite (MLD V1.2)
-- Conventions : montants en entiers (unité mineure de la devise),
-- taux en entiers ×10 000, dates en texte ISO 8601, booléens 0/1.
-- Aucune suppression physique des données financières (voir triggers).
-- =====================================================================
PRAGMA foreign_keys = ON;

-- ---------- 1. Référentiel ----------
CREATE TABLE devise (
  code TEXT PRIMARY KEY CHECK (length(code) = 3 AND code = upper(code)),
  nom TEXT NOT NULL,
  symbole TEXT,
  decimales INTEGER NOT NULL CHECK (decimales BETWEEN 0 AND 4),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE taux_change (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  devise_base TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  devise_cible TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  taux_x10000 INTEGER NOT NULL CHECK (taux_x10000 > 0),
  ancien_taux_x10000 INTEGER CHECK (ancien_taux_x10000 IS NULL OR ancien_taux_x10000 > 0),
  fixe_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  motif TEXT,
  CHECK (devise_base <> devise_cible),
  CHECK (ancien_taux_x10000 IS NULL OR length(trim(COALESCE(motif, ''))) > 0)
);

CREATE TABLE compte (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  type_compte TEXT NOT NULL CHECK (type_compte IN ('ESPECES', 'BANQUE', 'MONNAIE_MOBILE', 'EPARGNE', 'AUTRE')),
  est_epargne INTEGER NOT NULL DEFAULT 0 CHECK (est_epargne IN (0, 1)),
  actif INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  desactive_le TEXT,
  CHECK ((actif = 0) = (desactive_le IS NOT NULL))
);

-- Devise tenue par un compte (V-07 : un compte détient au moins une devise).
CREATE TABLE compte_devise (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  compte_id INTEGER NOT NULL REFERENCES compte (id) ON DELETE RESTRICT,
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  solde_initial_mineur INTEGER NOT NULL DEFAULT 0 CHECK (solde_initial_mineur >= 0),
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (compte_id, devise_code)
);

CREATE TABLE categorie (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  sens TEXT NOT NULL CHECK (sens IN ('REVENU', 'DEPENSE')),
  personnalisee INTEGER NOT NULL DEFAULT 1 CHECK (personnalisee IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  UNIQUE (nom, sens)
);

CREATE TABLE tiers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  type_tiers TEXT NOT NULL DEFAULT 'PERSONNE' CHECK (type_tiers IN ('PERSONNE', 'ORGANISATION')),
  contact TEXT,
  note TEXT,
  actif INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1))
);

CREATE TABLE parametre (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL,
  description TEXT,
  modifie_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ---------- 2. Prévisions (avant les dépenses qui s'y réfèrent) ----------
CREATE TABLE recurrence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  frequence TEXT NOT NULL CHECK (frequence IN ('HEBDOMADAIRE', 'MENSUELLE', 'ANNUELLE')),
  jour_du_mois INTEGER CHECK (jour_du_mois IS NULL OR jour_du_mois BETWEEN 1 AND 31),
  regle_jour_absent TEXT CHECK (regle_jour_absent IS NULL OR regle_jour_absent IN ('DERNIER_JOUR', 'OMISSION')),
  regle_jour_non_ouvre TEXT NOT NULL DEFAULT 'AUCUNE' CHECK (regle_jour_non_ouvre IN ('AUCUNE', 'AVANT', 'APRES')),
  date_debut TEXT NOT NULL,
  date_fin TEXT,
  etat TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (etat IN ('ACTIVE', 'SUSPENDUE', 'ANNULEE')),
  CHECK (date_fin IS NULL OR date_fin >= date_debut)
);

CREATE TABLE prevision (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  libelle TEXT NOT NULL,
  montant_mineur INTEGER NOT NULL CHECK (montant_mineur > 0),
  montant_estime INTEGER NOT NULL DEFAULT 0 CHECK (montant_estime IN (0, 1)),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  categorie_id INTEGER NOT NULL REFERENCES categorie (id) ON DELETE RESTRICT,
  date_echeance TEXT NOT NULL,
  etat TEXT NOT NULL DEFAULT 'PREVUE' CHECK (etat IN ('PREVUE', 'REALISEE', 'ANNULEE', 'REPORTEE', 'EN_RETARD')),
  date_report TEXT,
  recurrence_id INTEGER REFERENCES recurrence (id) ON DELETE RESTRICT,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ---------- 3. Opérations et mouvements ----------
CREATE TABLE operation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type_operation TEXT NOT NULL CHECK (type_operation IN ('REVENU', 'DEPENSE', 'TRANSFERT', 'REMBOURSEMENT_DEPENSE', 'ENGAGEMENT_INITIAL', 'REMBOURSEMENT_ENGAGEMENT', 'INCONNU')),
  date_operation TEXT NOT NULL,
  description TEXT,
  note TEXT,
  montant_mineur INTEGER NOT NULL CHECK (montant_mineur > 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  statut TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (statut IN ('ACTIVE', 'ANNULEE')),
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  annule_le TEXT,
  motif_annulation TEXT,
  motif_modification TEXT,
  CHECK ((statut = 'ANNULEE') = (annule_le IS NOT NULL))
);

CREATE TABLE conversion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  devise_source TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  montant_source_mineur INTEGER NOT NULL CHECK (montant_source_mineur > 0),
  devise_cible TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  montant_cible_mineur INTEGER NOT NULL CHECK (montant_cible_mineur >= 0),
  devise_base_taux TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  taux_x10000 INTEGER NOT NULL CHECK (taux_x10000 > 0),
  origine_taux TEXT NOT NULL CHECK (origine_taux IN ('COURANT', 'SAISI')),
  taux_change_id INTEGER REFERENCES taux_change (id) ON DELETE RESTRICT,
  CHECK (devise_source <> devise_cible),
  CHECK (devise_base_taux IN (devise_source, devise_cible))
);

CREATE TABLE mouvement_compte (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  compte_id INTEGER NOT NULL REFERENCES compte (id) ON DELETE RESTRICT,
  montant_mineur INTEGER NOT NULL CHECK (montant_mineur <> 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  date_valeur TEXT NOT NULL,
  allocation_id INTEGER REFERENCES allocation (id) ON DELETE RESTRICT,
  FOREIGN KEY (compte_id, devise_code) REFERENCES compte_devise (compte_id, devise_code) ON DELETE RESTRICT
);

CREATE TABLE revenu (
  operation_id INTEGER PRIMARY KEY REFERENCES operation (id) ON DELETE RESTRICT,
  categorie_id INTEGER NOT NULL REFERENCES categorie (id) ON DELETE RESTRICT,
  nature TEXT NOT NULL CHECK (nature IN ('REGULIER', 'EXCEPTIONNEL')),
  tiers_id INTEGER REFERENCES tiers (id) ON DELETE RESTRICT
);

CREATE TABLE depense (
  operation_id INTEGER PRIMARY KEY REFERENCES operation (id) ON DELETE RESTRICT,
  categorie_id INTEGER NOT NULL REFERENCES categorie (id) ON DELETE RESTRICT,
  nature TEXT NOT NULL CHECK (nature IN ('NECESSAIRE', 'UTILE', 'EVITABLE', 'IMPULSIVE')),
  prevision_id INTEGER REFERENCES prevision (id) ON DELETE RESTRICT
);

CREATE TABLE transfert (
  operation_id INTEGER PRIMARY KEY REFERENCES operation (id) ON DELETE RESTRICT,
  compte_source_id INTEGER NOT NULL,
  devise_source_code TEXT NOT NULL,
  compte_destination_id INTEGER NOT NULL,
  devise_destination_code TEXT NOT NULL,
  FOREIGN KEY (compte_source_id, devise_source_code) REFERENCES compte_devise (compte_id, devise_code) ON DELETE RESTRICT,
  FOREIGN KEY (compte_destination_id, devise_destination_code) REFERENCES compte_devise (compte_id, devise_code) ON DELETE RESTRICT,
  CHECK (compte_source_id <> compte_destination_id OR devise_source_code <> devise_destination_code)
);

CREATE TABLE remboursement_depense (
  operation_id INTEGER PRIMARY KEY REFERENCES operation (id) ON DELETE RESTRICT,
  depense_id INTEGER NOT NULL REFERENCES depense (operation_id) ON DELETE RESTRICT
);

-- ---------- 4. Financement des dépenses ----------
CREATE TABLE paiement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  depense_id INTEGER NOT NULL REFERENCES depense (operation_id) ON DELETE RESTRICT,
  date_paiement TEXT NOT NULL,
  montant_mineur INTEGER NOT NULL CHECK (montant_mineur > 0)
);

CREATE TABLE source_financement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  compte_id INTEGER NOT NULL REFERENCES compte (id) ON DELETE RESTRICT,
  operation_origine_id INTEGER REFERENCES operation (id) ON DELETE RESTRICT,
  nature_source TEXT NOT NULL CHECK (nature_source IN ('REVENU', 'EPARGNE', 'DETTE', 'DON', 'AUTRE')),
  montant_total_mineur INTEGER CHECK (montant_total_mineur IS NULL OR montant_total_mineur > 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  description TEXT,
  FOREIGN KEY (compte_id, devise_code) REFERENCES compte_devise (compte_id, devise_code) ON DELETE RESTRICT
);

CREATE TABLE allocation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paiement_id INTEGER NOT NULL REFERENCES paiement (id) ON DELETE RESTRICT,
  source_id INTEGER NOT NULL REFERENCES source_financement (id) ON DELETE RESTRICT,
  montant_depense_mineur INTEGER NOT NULL CHECK (montant_depense_mineur > 0),
  montant_compte_mineur INTEGER NOT NULL CHECK (montant_compte_mineur > 0),
  devise_compte TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  conversion_id INTEGER REFERENCES conversion (id) ON DELETE RESTRICT
);

-- ---------- 5. Épargne ----------
CREATE TABLE objectif_epargne (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  montant_cible_mineur INTEGER NOT NULL CHECK (montant_cible_mineur > 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  date_limite TEXT,
  description TEXT,
  compte_epargne_id INTEGER NOT NULL REFERENCES compte (id) ON DELETE RESTRICT,
  statut TEXT NOT NULL DEFAULT 'EN_COURS' CHECK (statut IN ('EN_COURS', 'ATTEINT', 'ABANDONNE')),
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE operation_epargne (
  operation_id INTEGER PRIMARY KEY REFERENCES transfert (operation_id) ON DELETE RESTRICT,
  objectif_id INTEGER NOT NULL REFERENCES objectif_epargne (id) ON DELETE RESTRICT,
  sens TEXT NOT NULL CHECK (sens IN ('CONTRIBUTION', 'RETRAIT'))
);

-- ---------- 6. Dettes et créances ----------
CREATE TABLE engagement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sens TEXT NOT NULL CHECK (sens IN ('DETTE', 'CREANCE')),
  tiers_id INTEGER NOT NULL REFERENCES tiers (id) ON DELETE RESTRICT,
  montant_initial_mineur INTEGER NOT NULL CHECK (montant_initial_mineur > 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  date_engagement TEXT NOT NULL,
  echeance TEXT,
  statut TEXT NOT NULL DEFAULT 'EN_COURS' CHECK (statut IN ('EN_COURS', 'SOLDE', 'ANNULE')),
  operation_initiale_id INTEGER REFERENCES operation (id) ON DELETE RESTRICT,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE remboursement_engagement (
  operation_id INTEGER PRIMARY KEY REFERENCES operation (id) ON DELETE RESTRICT,
  engagement_id INTEGER NOT NULL REFERENCES engagement (id) ON DELETE RESTRICT,
  montant_applique_mineur INTEGER NOT NULL CHECK (montant_applique_mineur > 0),
  conversion_id INTEGER REFERENCES conversion (id) ON DELETE RESTRICT
);

-- ---------- 7. Liens et doublons ----------
CREATE TABLE lien_operation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation_origine_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  operation_liee_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  type_lien TEXT NOT NULL CHECK (type_lien IN ('DOUBLON_DE', 'EXCEDENT_DE', 'CORRECTION_DE')),
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  CHECK (operation_origine_id <> operation_liee_id),
  UNIQUE (operation_origine_id, operation_liee_id, type_lien)
);

CREATE TABLE decision_doublon (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation_a_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  operation_b_id INTEGER NOT NULL REFERENCES operation (id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('LEGITIME', 'FUSIONNEE')),
  decide_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  CHECK (operation_a_id < operation_b_id),
  UNIQUE (operation_a_id, operation_b_id)
);

-- ---------- 8. Budgets et alertes ----------
CREATE TABLE budget (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  libelle TEXT NOT NULL,
  portee TEXT NOT NULL CHECK (portee IN ('GLOBAL', 'PAR_CATEGORIE')),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  periode_debut TEXT NOT NULL,
  periode_fin TEXT NOT NULL,
  seuil_alerte_pct INTEGER CHECK (seuil_alerte_pct IS NULL OR seuil_alerte_pct BETWEEN 1 AND 100),
  statut TEXT NOT NULL DEFAULT 'ACTIF' CHECK (statut IN ('ACTIF', 'CLOTURE')),
  CHECK (periode_fin >= periode_debut)
);

CREATE TABLE budget_version (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  budget_id INTEGER NOT NULL REFERENCES budget (id) ON DELETE RESTRICT,
  numero INTEGER NOT NULL CHECK (numero >= 1),
  montant_global_mineur INTEGER CHECK (montant_global_mineur IS NULL OR montant_global_mineur >= 0),
  valide_du TEXT NOT NULL,
  valide_au TEXT,
  motif TEXT,
  UNIQUE (budget_id, numero),
  CHECK (valide_au IS NULL OR valide_au >= valide_du)
);

CREATE TABLE limite_categorie (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  budget_version_id INTEGER NOT NULL REFERENCES budget_version (id) ON DELETE RESTRICT,
  categorie_id INTEGER NOT NULL REFERENCES categorie (id) ON DELETE RESTRICT,
  montant_limite_mineur INTEGER NOT NULL CHECK (montant_limite_mineur > 0),
  UNIQUE (budget_version_id, categorie_id)
);

CREATE TABLE alerte (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type_alerte TEXT NOT NULL CHECK (type_alerte IN ('BUDGET_SEUIL', 'BUDGET_DEPASSE', 'IMPULSIVES', 'AUTRE')),
  budget_id INTEGER REFERENCES budget (id) ON DELETE RESTRICT,
  niveau TEXT NOT NULL CHECK (niveau IN ('INFO', 'ATTENTION', 'CRITIQUE')),
  message TEXT NOT NULL,
  creee_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  statut TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (statut IN ('ACTIVE', 'RESOLUE')),
  resolue_le TEXT,
  CHECK ((statut = 'RESOLUE') = (resolue_le IS NOT NULL))
);

CREATE TABLE alerte_evolution (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alerte_id INTEGER NOT NULL REFERENCES alerte (id) ON DELETE RESTRICT,
  date_heure TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ancien_niveau TEXT,
  nouveau_niveau TEXT NOT NULL,
  commentaire TEXT
);

CREATE TABLE frais_prevu (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prevision_id INTEGER NOT NULL REFERENCES prevision (id) ON DELETE RESTRICT,
  libelle TEXT NOT NULL,
  montant_prevu_mineur INTEGER NOT NULL CHECK (montant_prevu_mineur >= 0),
  montant_reel_mineur INTEGER CHECK (montant_reel_mineur IS NULL OR montant_reel_mineur >= 0),
  depense_id INTEGER REFERENCES depense (operation_id) ON DELETE RESTRICT
);

-- ---------- 9. Historique, refus, sauvegardes ----------
CREATE TABLE evenement_historique (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_heure TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  type_evenement TEXT NOT NULL CHECK (type_evenement IN ('CREATION', 'MODIFICATION', 'ANNULATION', 'QUALIFICATION', 'REAFFECTATION', 'FIXATION_TAUX', 'DESACTIVATION', 'RESTAURATION', 'AUTRE')),
  entite_type TEXT NOT NULL,
  entite_id INTEGER NOT NULL,
  operation_id INTEGER REFERENCES operation (id) ON DELETE RESTRICT,
  ancienne_valeur TEXT CHECK (ancienne_valeur IS NULL OR json_valid(ancienne_valeur)),
  nouvelle_valeur TEXT CHECK (nouvelle_valeur IS NULL OR json_valid(nouvelle_valeur)),
  motif TEXT
);

CREATE TABLE action_refusee (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_heure TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  type_operation TEXT NOT NULL CHECK (type_operation IN ('DEPENSE', 'TRANSFERT', 'REMBOURSEMENT_ENGAGEMENT')),
  compte_id INTEGER NOT NULL REFERENCES compte (id) ON DELETE RESTRICT,
  montant_mineur INTEGER NOT NULL CHECK (montant_mineur > 0),
  devise_code TEXT NOT NULL REFERENCES devise (code) ON DELETE RESTRICT,
  motif_refus TEXT NOT NULL
);

CREATE TABLE sauvegarde (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_fichier TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  type_sauvegarde TEXT NOT NULL CHECK (type_sauvegarde IN ('MANUELLE', 'AUTOMATIQUE', 'SECURITE')),
  empreinte TEXT NOT NULL,
  version_schema TEXT NOT NULL
);

CREATE TABLE restauration (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sauvegarde_id INTEGER NOT NULL REFERENCES sauvegarde (id) ON DELETE RESTRICT,
  sauvegarde_securite_id INTEGER NOT NULL REFERENCES sauvegarde (id) ON DELETE RESTRICT,
  date_heure TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  resultat TEXT NOT NULL CHECK (resultat IN ('REUSSIE', 'ECHEC')),
  CHECK (sauvegarde_id <> sauvegarde_securite_id)
);

-- ---------- 10. Accès ----------
CREATE TABLE utilisateur (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nom_utilisateur TEXT NOT NULL UNIQUE,
  mot_de_passe_hash TEXT NOT NULL,
  code_recuperation_hash TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE session (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateur (id) ON DELETE RESTRICT,
  jeton_hash TEXT NOT NULL UNIQUE,
  debut TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  derniere_activite TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  fin TEXT
);

CREATE TABLE tentative_connexion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id INTEGER REFERENCES utilisateur (id) ON DELETE RESTRICT,
  date_heure TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  succes INTEGER NOT NULL CHECK (succes IN (0, 1)),
  delai_impose_sec INTEGER NOT NULL DEFAULT 0 CHECK (delai_impose_sec >= 0)
);

-- =====================================================================
-- INDEX
-- =====================================================================
CREATE INDEX idx_operation_date ON operation (date_operation);
CREATE INDEX idx_operation_type_statut ON operation (type_operation, statut);
CREATE INDEX idx_mouvement_compte ON mouvement_compte (compte_id, operation_id);
CREATE INDEX idx_mouvement_operation ON mouvement_compte (operation_id);
CREATE INDEX idx_conversion_operation ON conversion (operation_id);
CREATE INDEX idx_taux_paire ON taux_change (devise_base, devise_cible, id);
CREATE INDEX idx_paiement_depense ON paiement (depense_id);
CREATE INDEX idx_allocation_paiement ON allocation (paiement_id);
CREATE INDEX idx_allocation_source ON allocation (source_id);
CREATE INDEX idx_remb_engagement ON remboursement_engagement (engagement_id);
CREATE INDEX idx_remb_depense ON remboursement_depense (depense_id);
CREATE INDEX idx_revenu_categorie ON revenu (categorie_id);
CREATE INDEX idx_depense_categorie ON depense (categorie_id);
CREATE INDEX idx_depense_prevision ON depense (prevision_id);
CREATE INDEX idx_prevision_echeance ON prevision (date_echeance, etat);
CREATE INDEX idx_historique_entite ON evenement_historique (entite_type, entite_id);
CREATE INDEX idx_historique_operation ON evenement_historique (operation_id);
CREATE INDEX idx_refus_date ON action_refusee (date_heure);
CREATE INDEX idx_budget_version_budget ON budget_version (budget_id, valide_du);
CREATE UNIQUE INDEX uq_objectif_en_cours ON objectif_epargne (compte_epargne_id) WHERE statut = 'EN_COURS';
CREATE UNIQUE INDEX uq_engagement_operation ON engagement (operation_initiale_id) WHERE operation_initiale_id IS NOT NULL;

-- =====================================================================
-- VUES (valeurs calculées, jamais stockées)
-- =====================================================================
-- VUE: Dernier taux fixé pour chaque paire de devises.
CREATE VIEW v_taux_courant AS
SELECT t.devise_base, t.devise_cible, t.taux_x10000, t.fixe_le
FROM taux_change t
WHERE t.id = (SELECT MAX(t2.id) FROM taux_change t2 WHERE t2.devise_base = t.devise_base AND t2.devise_cible = t.devise_cible);

-- VUE: Solde de chaque compte, devise par devise = solde initial + mouvements des opérations actives.
CREATE VIEW v_solde_compte AS
SELECT c.id AS compte_id, c.nom, cd.devise_code, c.est_epargne, c.actif,
       cd.solde_initial_mineur + COALESCE((
         SELECT SUM(m.montant_mineur) FROM mouvement_compte m
         JOIN operation o ON o.id = m.operation_id
         WHERE m.compte_id = c.id AND m.devise_code = cd.devise_code AND o.statut = 'ACTIVE'), 0) AS solde_mineur
FROM compte c JOIN compte_devise cd ON cd.compte_id = c.id;

-- VUE: Argent disponible, épargne et patrimoine par devise (comptes actifs).
CREATE VIEW v_patrimoine_devise AS
SELECT devise_code,
       SUM(CASE WHEN est_epargne = 0 THEN solde_mineur ELSE 0 END) AS disponible_mineur,
       SUM(CASE WHEN est_epargne = 1 THEN solde_mineur ELSE 0 END) AS epargne_mineur,
       SUM(solde_mineur) AS patrimoine_mineur
FROM v_solde_compte WHERE actif = 1 GROUP BY devise_code;

-- VUE: Restant de chaque dette ou créance (devise de l'engagement).
CREATE VIEW v_restant_engagement AS
SELECT e.id AS engagement_id, e.sens, e.devise_code, e.montant_initial_mineur,
       e.montant_initial_mineur - COALESCE((
         SELECT SUM(r.montant_applique_mineur) FROM remboursement_engagement r
         JOIN operation o ON o.id = r.operation_id
         WHERE r.engagement_id = e.id AND o.statut = 'ACTIVE'), 0) AS restant_mineur
FROM engagement e;

-- VUE: Dépense nette = montant moins les remboursements actifs liés.
CREATE VIEW v_depense_nette AS
SELECT d.operation_id AS depense_id, o.devise_code, o.montant_mineur AS brut_mineur,
       o.montant_mineur - COALESCE((
         SELECT SUM(ro.montant_mineur) FROM remboursement_depense rd
         JOIN operation ro ON ro.id = rd.operation_id
         WHERE rd.depense_id = d.operation_id AND ro.statut = 'ACTIVE'), 0) AS net_mineur
FROM depense d JOIN operation o ON o.id = d.operation_id;

-- VUE: Opérations « À qualifier » (type inconnu, actives).
CREATE VIEW v_a_qualifier AS
SELECT o.id AS operation_id, o.date_operation, o.montant_mineur, o.devise_code, o.description
FROM operation o WHERE o.type_operation = 'INCONNU' AND o.statut = 'ACTIVE';

-- =====================================================================
-- TRIGGERS (contraintes d'intégrité et journal automatique)
-- =====================================================================
-- TRG: CI-17 : evenement_historique est écrite seulement (UPDATE interdit).
CREATE TRIGGER trg_evenement_historique_no_update BEFORE UPDATE ON evenement_historique BEGIN SELECT RAISE(ABORT, 'CI-17 : evenement_historique est ecrite seulement'); END;

-- TRG: CI-17 : evenement_historique est écrite seulement (DELETE interdit).
CREATE TRIGGER trg_evenement_historique_no_delete BEFORE DELETE ON evenement_historique BEGIN SELECT RAISE(ABORT, 'CI-17 : evenement_historique est ecrite seulement'); END;

-- TRG: CI-17 : action_refusee est écrite seulement (UPDATE interdit).
CREATE TRIGGER trg_action_refusee_no_update BEFORE UPDATE ON action_refusee BEGIN SELECT RAISE(ABORT, 'CI-17 : action_refusee est ecrite seulement'); END;

-- TRG: CI-17 : action_refusee est écrite seulement (DELETE interdit).
CREATE TRIGGER trg_action_refusee_no_delete BEFORE DELETE ON action_refusee BEGIN SELECT RAISE(ABORT, 'CI-17 : action_refusee est ecrite seulement'); END;

-- TRG: CI-17 : alerte_evolution est écrite seulement (UPDATE interdit).
CREATE TRIGGER trg_alerte_evolution_no_update BEFORE UPDATE ON alerte_evolution BEGIN SELECT RAISE(ABORT, 'CI-17 : alerte_evolution est ecrite seulement'); END;

-- TRG: CI-17 : alerte_evolution est écrite seulement (DELETE interdit).
CREATE TRIGGER trg_alerte_evolution_no_delete BEFORE DELETE ON alerte_evolution BEGIN SELECT RAISE(ABORT, 'CI-17 : alerte_evolution est ecrite seulement'); END;

-- TRG: CI-17 : taux_change est écrite seulement (UPDATE interdit).
CREATE TRIGGER trg_taux_change_no_update BEFORE UPDATE ON taux_change BEGIN SELECT RAISE(ABORT, 'CI-17 : taux_change est ecrite seulement'); END;

-- TRG: CI-17 : taux_change est écrite seulement (DELETE interdit).
CREATE TRIGGER trg_taux_change_no_delete BEFORE DELETE ON taux_change BEGIN SELECT RAISE(ABORT, 'CI-17 : taux_change est ecrite seulement'); END;

-- TRG: CI-17 : conversion est écrite seulement (UPDATE interdit).
CREATE TRIGGER trg_conversion_no_update BEFORE UPDATE ON conversion BEGIN SELECT RAISE(ABORT, 'CI-17 : conversion est ecrite seulement'); END;

-- TRG: CI-17 : conversion est écrite seulement (DELETE interdit).
CREATE TRIGGER trg_conversion_no_delete BEFORE DELETE ON conversion BEGIN SELECT RAISE(ABORT, 'CI-17 : conversion est ecrite seulement'); END;

-- TRG: CI-03 : aucune suppression physique de operation.
CREATE TRIGGER trg_operation_no_delete BEFORE DELETE ON operation BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur operation'); END;

-- TRG: CI-03 : aucune suppression physique de mouvement_compte.
CREATE TRIGGER trg_mouvement_compte_no_delete BEFORE DELETE ON mouvement_compte BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur mouvement_compte'); END;

-- TRG: CI-03 : aucune suppression physique de revenu.
CREATE TRIGGER trg_revenu_no_delete BEFORE DELETE ON revenu BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur revenu'); END;

-- TRG: CI-03 : aucune suppression physique de depense.
CREATE TRIGGER trg_depense_no_delete BEFORE DELETE ON depense BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur depense'); END;

-- TRG: CI-03 : aucune suppression physique de transfert.
CREATE TRIGGER trg_transfert_no_delete BEFORE DELETE ON transfert BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur transfert'); END;

-- TRG: CI-03 : aucune suppression physique de remboursement_depense.
CREATE TRIGGER trg_remboursement_depense_no_delete BEFORE DELETE ON remboursement_depense BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur remboursement_depense'); END;

-- TRG: CI-03 : aucune suppression physique de remboursement_engagement.
CREATE TRIGGER trg_remboursement_engagement_no_delete BEFORE DELETE ON remboursement_engagement BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur remboursement_engagement'); END;

-- TRG: CI-03 : aucune suppression physique de paiement.
CREATE TRIGGER trg_paiement_no_delete BEFORE DELETE ON paiement BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur paiement'); END;

-- TRG: CI-03 : aucune suppression physique de allocation.
CREATE TRIGGER trg_allocation_no_delete BEFORE DELETE ON allocation BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur allocation'); END;

-- TRG: CI-03 : aucune suppression physique de source_financement.
CREATE TRIGGER trg_source_financement_no_delete BEFORE DELETE ON source_financement BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur source_financement'); END;

-- TRG: CI-03 : aucune suppression physique de compte.
CREATE TRIGGER trg_compte_no_delete BEFORE DELETE ON compte BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur compte'); END;

-- TRG: CI-03 : aucune suppression physique de compte_devise.
CREATE TRIGGER trg_compte_devise_no_delete BEFORE DELETE ON compte_devise BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur compte_devise'); END;

-- TRG: CI-03 : aucune suppression physique de engagement.
CREATE TRIGGER trg_engagement_no_delete BEFORE DELETE ON engagement BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur engagement'); END;

-- TRG: CI-03 : aucune suppression physique de budget.
CREATE TRIGGER trg_budget_no_delete BEFORE DELETE ON budget BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur budget'); END;

-- TRG: CI-03 : aucune suppression physique de budget_version.
CREATE TRIGGER trg_budget_version_no_delete BEFORE DELETE ON budget_version BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur budget_version'); END;

-- TRG: CI-03 : aucune suppression physique de objectif_epargne.
CREATE TRIGGER trg_objectif_epargne_no_delete BEFORE DELETE ON objectif_epargne BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur objectif_epargne'); END;

-- TRG: CI-03 : aucune suppression physique de lien_operation.
CREATE TRIGGER trg_lien_operation_no_delete BEFORE DELETE ON lien_operation BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur lien_operation'); END;

-- TRG: CI-03 : aucune suppression physique de decision_doublon.
CREATE TRIGGER trg_decision_doublon_no_delete BEFORE DELETE ON decision_doublon BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur decision_doublon'); END;

-- TRG: CI-03 : aucune suppression physique de operation_epargne.
CREATE TRIGGER trg_operation_epargne_no_delete BEFORE DELETE ON operation_epargne BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur operation_epargne'); END;

-- TRG: CI-01 : le compte doit être actif (la devise du mouvement est garantie par la clé étrangère composite vers compte_devise).
CREATE TRIGGER trg_mouvement_devise BEFORE INSERT ON mouvement_compte
WHEN (SELECT actif FROM compte WHERE id = NEW.compte_id) = 0
BEGIN SELECT RAISE(ABORT, 'CI-01 : compte inactif'); END;

-- TRG: CI-02 : le solde initial et la devise d’une ligne compte_devise ne changent jamais après la création.
CREATE TRIGGER trg_compte_immuable BEFORE UPDATE OF solde_initial_mineur, devise_code, compte_id ON compte_devise
WHEN NEW.solde_initial_mineur <> OLD.solde_initial_mineur OR NEW.devise_code <> OLD.devise_code OR NEW.compte_id <> OLD.compte_id
BEGIN SELECT RAISE(ABORT, 'CI-02 : solde initial et devise d un compte non modifiables'); END;

-- TRG: CI-11 : un compte d’épargne au solde non nul ne peut pas être désactivé.
CREATE TRIGGER trg_compte_desactivation BEFORE UPDATE OF actif ON compte
WHEN OLD.actif = 1 AND NEW.actif = 0 AND OLD.est_epargne = 1
 AND EXISTS (SELECT 1 FROM v_solde_compte WHERE compte_id = OLD.id AND solde_mineur <> 0)
BEGIN SELECT RAISE(ABORT, 'CI-11 : compte d epargne non vide, transferer les fonds avant desactivation'); END;

-- TRG: CI-03 : une opération annulée ne peut plus être modifiée ni réactivée.
CREATE TRIGGER trg_operation_gel BEFORE UPDATE ON operation
WHEN OLD.statut = 'ANNULEE'
BEGIN SELECT RAISE(ABORT, 'CI-03 : operation annulee non modifiable'); END;

-- TRG: D-04 : le type d’une opération ne change que de INCONNU vers un type connu.
CREATE TRIGGER trg_operation_type BEFORE UPDATE OF type_operation ON operation
WHEN NEW.type_operation <> OLD.type_operation AND OLD.type_operation <> 'INCONNU'
BEGIN SELECT RAISE(ABORT, 'D-04 : seul le type INCONNU peut etre qualifie'); END;

-- TRG: D-03 : revenu n’existe que pour une opération de type REVENU.
CREATE TRIGGER trg_revenu_type BEFORE INSERT ON revenu
WHEN (SELECT type_operation FROM operation WHERE id = NEW.operation_id) <> 'REVENU'
BEGIN SELECT RAISE(ABORT, 'D-03 : type d operation incompatible avec revenu'); END;

-- TRG: D-03 : depense n’existe que pour une opération de type DEPENSE.
CREATE TRIGGER trg_depense_type BEFORE INSERT ON depense
WHEN (SELECT type_operation FROM operation WHERE id = NEW.operation_id) <> 'DEPENSE'
BEGIN SELECT RAISE(ABORT, 'D-03 : type d operation incompatible avec depense'); END;

-- TRG: D-03 : transfert n’existe que pour une opération de type TRANSFERT.
CREATE TRIGGER trg_transfert_type BEFORE INSERT ON transfert
WHEN (SELECT type_operation FROM operation WHERE id = NEW.operation_id) <> 'TRANSFERT'
BEGIN SELECT RAISE(ABORT, 'D-03 : type d operation incompatible avec transfert'); END;

-- TRG: D-03 : remboursement_depense n’existe que pour une opération de type REMBOURSEMENT_DEPENSE.
CREATE TRIGGER trg_remboursement_depense_type BEFORE INSERT ON remboursement_depense
WHEN (SELECT type_operation FROM operation WHERE id = NEW.operation_id) <> 'REMBOURSEMENT_DEPENSE'
BEGIN SELECT RAISE(ABORT, 'D-03 : type d operation incompatible avec remboursement_depense'); END;

-- TRG: D-03 : remboursement_engagement n’existe que pour une opération de type REMBOURSEMENT_ENGAGEMENT.
CREATE TRIGGER trg_remboursement_engagement_type BEFORE INSERT ON remboursement_engagement
WHEN (SELECT type_operation FROM operation WHERE id = NEW.operation_id) <> 'REMBOURSEMENT_ENGAGEMENT'
BEGIN SELECT RAISE(ABORT, 'D-03 : type d operation incompatible avec remboursement_engagement'); END;

-- TRG: Une catégorie de revenu est exigée pour un revenu.
CREATE TRIGGER trg_revenu_categorie BEFORE INSERT ON revenu
WHEN (SELECT sens FROM categorie WHERE id = NEW.categorie_id) <> 'REVENU'
BEGIN SELECT RAISE(ABORT, 'categorie de sens DEPENSE utilisee pour un revenu'); END;

-- TRG: Une catégorie de dépense est exigée pour une dépense.
CREATE TRIGGER trg_depense_categorie BEFORE INSERT ON depense
WHEN (SELECT sens FROM categorie WHERE id = NEW.categorie_id) <> 'DEPENSE'
BEGIN SELECT RAISE(ABORT, 'categorie de sens REVENU utilisee pour une depense'); END;

-- TRG: CI-05 : aucune conversion avant la première fixation du taux de la paire.
CREATE TRIGGER trg_conversion_taux_initialise BEFORE INSERT ON conversion
WHEN NOT EXISTS (SELECT 1 FROM taux_change t WHERE t.devise_base = NEW.devise_base_taux
  AND t.devise_cible = CASE WHEN NEW.devise_source = NEW.devise_base_taux THEN NEW.devise_cible ELSE NEW.devise_source END)
BEGIN SELECT RAISE(ABORT, 'CI-05 : taux non initialise pour cette paire de devises'); END;

-- TRG: CI-05 : l’ancien taux d’une fixation égale le dernier taux fixé pour la paire (vide à l’initialisation).
CREATE TRIGGER trg_taux_continuite BEFORE INSERT ON taux_change
WHEN NEW.ancien_taux_x10000 IS NOT (SELECT t.taux_x10000 FROM taux_change t WHERE t.devise_base = NEW.devise_base AND t.devise_cible = NEW.devise_cible ORDER BY t.id DESC LIMIT 1)
BEGIN SELECT RAISE(ABORT, 'CI-05 : ancien taux incoherent avec le dernier taux fixe'); END;

-- TRG: Journal automatique : chaque fixation du taux produit un événement FIXATION_TAUX.
CREATE TRIGGER trg_taux_journal AFTER INSERT ON taux_change
BEGIN INSERT INTO evenement_historique (type_evenement, entite_type, entite_id, ancienne_valeur, nouvelle_valeur, motif)
VALUES ('FIXATION_TAUX', 'taux_change', NEW.id,
  CASE WHEN NEW.ancien_taux_x10000 IS NULL THEN NULL ELSE json_object('taux_x10000', NEW.ancien_taux_x10000) END,
  json_object('devise_base', NEW.devise_base, 'devise_cible', NEW.devise_cible, 'taux_x10000', NEW.taux_x10000), NEW.motif); END;

-- TRG: Journal automatique : chaque création d’opération produit un événement CREATION.
CREATE TRIGGER trg_operation_journal_creation AFTER INSERT ON operation
BEGIN INSERT INTO evenement_historique (type_evenement, entite_type, entite_id, operation_id, nouvelle_valeur)
VALUES ('CREATION', 'operation', NEW.id, NEW.id,
  json_object('type_operation', NEW.type_operation, 'montant_mineur', NEW.montant_mineur, 'devise_code', NEW.devise_code, 'date_operation', NEW.date_operation)); END;

-- TRG: Journal automatique : toute modification d’une opération conserve l’ancienne et la nouvelle valeur.
CREATE TRIGGER trg_operation_journal_modification AFTER UPDATE ON operation
WHEN NEW.statut = OLD.statut AND NEW.type_operation = OLD.type_operation
 AND (NEW.montant_mineur <> OLD.montant_mineur OR NEW.devise_code <> OLD.devise_code OR NEW.date_operation <> OLD.date_operation
      OR NEW.description IS NOT OLD.description OR NEW.note IS NOT OLD.note)
BEGIN INSERT INTO evenement_historique (type_evenement, entite_type, entite_id, operation_id, ancienne_valeur, nouvelle_valeur, motif)
VALUES ('MODIFICATION', 'operation', NEW.id, NEW.id,
  json_object('montant_mineur', OLD.montant_mineur, 'devise_code', OLD.devise_code, 'date_operation', OLD.date_operation, 'description', OLD.description, 'note', OLD.note),
  json_object('montant_mineur', NEW.montant_mineur, 'devise_code', NEW.devise_code, 'date_operation', NEW.date_operation, 'description', NEW.description, 'note', NEW.note),
  NEW.motif_modification); END;

-- TRG: Journal automatique : toute annulation produit un événement ANNULATION.
CREATE TRIGGER trg_operation_journal_annulation AFTER UPDATE OF statut ON operation
WHEN OLD.statut = 'ACTIVE' AND NEW.statut = 'ANNULEE'
BEGIN INSERT INTO evenement_historique (type_evenement, entite_type, entite_id, operation_id, ancienne_valeur, nouvelle_valeur, motif)
VALUES ('ANNULATION', 'operation', NEW.id, NEW.id, json_object('statut', 'ACTIVE'), json_object('statut', 'ANNULEE'), NEW.motif_annulation); END;

-- TRG: Journal automatique : toute qualification produit un événement QUALIFICATION.
CREATE TRIGGER trg_operation_journal_qualification AFTER UPDATE OF type_operation ON operation
WHEN OLD.type_operation = 'INCONNU' AND NEW.type_operation <> 'INCONNU'
BEGIN INSERT INTO evenement_historique (type_evenement, entite_type, entite_id, operation_id, ancienne_valeur, nouvelle_valeur, motif)
VALUES ('QUALIFICATION', 'operation', NEW.id, NEW.id, json_object('type_operation', 'INCONNU'), json_object('type_operation', NEW.type_operation), NEW.motif_modification); END;

-- TRG: CI-06 : la somme des paiements d’une dépense ne dépasse pas son montant.
CREATE TRIGGER trg_paiement_plafond BEFORE INSERT ON paiement
WHEN COALESCE((SELECT SUM(p.montant_mineur) FROM paiement p WHERE p.depense_id = NEW.depense_id), 0) + NEW.montant_mineur
   > (SELECT montant_mineur FROM operation WHERE id = NEW.depense_id)
BEGIN SELECT RAISE(ABORT, 'CI-06 : paiements superieurs au montant de la depense'); END;

-- TRG: CI-06 : la somme des allocations d’un paiement ne dépasse pas son montant ; la devise suit celle du compte de la source.
CREATE TRIGGER trg_allocation_plafond BEFORE INSERT ON allocation
WHEN COALESCE((SELECT SUM(a.montant_depense_mineur) FROM allocation a WHERE a.paiement_id = NEW.paiement_id), 0) + NEW.montant_depense_mineur
   > (SELECT montant_mineur FROM paiement WHERE id = NEW.paiement_id)
  OR NEW.devise_compte <> (SELECT devise_code FROM source_financement WHERE id = NEW.source_id)
BEGIN SELECT RAISE(ABORT, 'CI-06 : allocations superieures au paiement, ou devise incoherente avec la source'); END;

-- TRG: CI-07 : la somme des allocations d’une source ne dépasse pas son montant total.
CREATE TRIGGER trg_source_plafond BEFORE INSERT ON allocation
WHEN (SELECT montant_total_mineur FROM source_financement WHERE id = NEW.source_id) IS NOT NULL
 AND COALESCE((SELECT SUM(a.montant_compte_mineur) FROM allocation a WHERE a.source_id = NEW.source_id), 0) + NEW.montant_compte_mineur
   > (SELECT montant_total_mineur FROM source_financement WHERE id = NEW.source_id)
BEGIN SELECT RAISE(ABORT, 'CI-07 : allocations superieures au montant de la source'); END;

-- TRG: CI-08 : un remboursement ne dépasse jamais le restant de l’engagement ; l’engagement doit être en cours.
CREATE TRIGGER trg_remboursement_plafond BEFORE INSERT ON remboursement_engagement
WHEN NEW.montant_applique_mineur > (SELECT restant_mineur FROM v_restant_engagement WHERE engagement_id = NEW.engagement_id)
  OR (SELECT statut FROM engagement WHERE id = NEW.engagement_id) <> 'EN_COURS'
BEGIN SELECT RAISE(ABORT, 'CI-08 : remboursement superieur au restant, ou engagement non en cours'); END;

-- TRG: CI-08 : l’engagement passe à SOLDE quand le restant atteint zéro.
CREATE TRIGGER trg_engagement_solde AFTER INSERT ON remboursement_engagement
WHEN (SELECT restant_mineur FROM v_restant_engagement WHERE engagement_id = NEW.engagement_id) = 0
BEGIN UPDATE engagement SET statut = 'SOLDE' WHERE id = NEW.engagement_id; END;

-- TRG: CI-08 : l’annulation d’un remboursement rouvre l’engagement soldé.
CREATE TRIGGER trg_engagement_reouverture AFTER UPDATE OF statut ON operation
WHEN NEW.statut = 'ANNULEE' AND NEW.type_operation = 'REMBOURSEMENT_ENGAGEMENT'
BEGIN UPDATE engagement SET statut = 'EN_COURS'
WHERE id = (SELECT engagement_id FROM remboursement_engagement WHERE operation_id = NEW.id) AND statut = 'SOLDE'; END;

-- TRG: D-08 : un compte de type EPARGNE est marqué compte d’épargne dès sa création.
CREATE TRIGGER trg_compte_type_epargne AFTER INSERT ON compte
WHEN NEW.type_compte = 'EPARGNE' AND NEW.est_epargne = 0
BEGIN UPDATE compte SET est_epargne = 1 WHERE id = NEW.id; END;

-- TRG: D-08 : le compte désigné par un objectif devient compte d’épargne.
CREATE TRIGGER trg_objectif_compte_epargne AFTER INSERT ON objectif_epargne
BEGIN UPDATE compte SET est_epargne = 1 WHERE id = NEW.compte_epargne_id; END;

-- TRG: CI-14 : les versions d’un budget ne se chevauchent pas.
CREATE TRIGGER trg_budget_version_chevauchement BEFORE INSERT ON budget_version
WHEN EXISTS (SELECT 1 FROM budget_version v WHERE v.budget_id = NEW.budget_id
  AND (v.valide_au IS NULL OR v.valide_au >= NEW.valide_du)
  AND (NEW.valide_au IS NULL OR v.valide_du <= NEW.valide_au))
BEGIN SELECT RAISE(ABORT, 'CI-14 : chevauchement de versions de budget'); END;

-- TRG: Le paramètre modifié conserve sa date de dernière modification.
CREATE TRIGGER trg_parametre_modifie AFTER UPDATE OF valeur ON parametre
BEGIN UPDATE parametre SET modifie_le = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE cle = NEW.cle; END;

-- =====================================================================
-- DONNÉES INITIALES (propositions modifiables)
-- =====================================================================
INSERT INTO devise (code, nom, symbole, decimales) VALUES ('USD', 'Dollar américain', '$', 2), ('CDF', 'Franc congolais', 'FC', 0);

INSERT INTO categorie (nom, sens, personnalisee) VALUES
 ('Alimentation', 'DEPENSE', 0), ('Transport', 'DEPENSE', 0), ('Logement', 'DEPENSE', 0), ('Santé', 'DEPENSE', 0),
 ('Éducation', 'DEPENSE', 0), ('Communication', 'DEPENSE', 0), ('Loisirs', 'DEPENSE', 0), ('Technologie', 'DEPENSE', 0), ('Vêtements', 'DEPENSE', 0),
 ('Dons et aide familiale', 'DEPENSE', 0), ('Autres dépenses', 'DEPENSE', 0),
 ('Salaire', 'REVENU', 0), ('Activité indépendante', 'REVENU', 0), ('Cadeau ou don', 'REVENU', 0), ('Autres revenus', 'REVENU', 0);

INSERT INTO parametre (cle, valeur, description) VALUES
 ('devise_reference', 'USD', 'Devise de référence des totaux convertis'),
 ('periode_defaut', 'MOIS_COURANT', 'Période par défaut du tableau de bord'),
 ('tolerance_doublon_jours', '1', 'Écart de dates toléré pour la détection de doublons'),
 ('seuil_alerte_budget_pct', '80', 'Seuil d’alerte budgétaire par défaut (valeur provisoire)'),
 ('inactivite_minutes', '15', 'Durée d’inactivité avant fermeture de session (valeur provisoire)'),
 ('sauvegarde_auto_frequence', 'QUOTIDIENNE', 'Fréquence de la sauvegarde automatique (valeur provisoire)'),
 ('seuil_petite_depense', '5.00', 'Seuil des petites dépenses en devise de référence (ANA-02, décision D-AN-2)'),
 ('jours_non_ouvres', '6,7', 'Jours de la semaine non ouvrés pour les récurrences (1=lundi, 7=dimanche), séparés par des virgules');
