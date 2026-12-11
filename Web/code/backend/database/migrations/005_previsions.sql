-- Migration 005 : prévisions et récurrences (L3-PV, PRV-01 à PRV-11).
-- compte_suggere_id : compte proposé à la réalisation, jamais débité avant confirmation (EF-PV-005).
-- date_theorique / date_ajustee : date calculée par la règle puis ajustée du jour non ouvré (EF-PV-009).
-- frais_prevu.devise_code : devise des montants prévu et réel du frais, comme pour les autres montants.
-- prevision_reglement : un règlement = un paiement d'une dépense liée à une prévision ;
-- montant_applique_mineur est dans la devise de la prévision (conversion_id si conversion).
ALTER TABLE prevision ADD COLUMN compte_suggere_id INTEGER REFERENCES compte (id) ON DELETE RESTRICT;
ALTER TABLE prevision ADD COLUMN date_theorique TEXT;
ALTER TABLE prevision ADD COLUMN date_ajustee TEXT;

UPDATE prevision SET date_theorique = date_echeance, date_ajustee = date_echeance
WHERE date_theorique IS NULL;

-- Une occurrence matérialisée par récurrence et date théorique : PRV-10 est idempotent.
CREATE UNIQUE INDEX uq_prevision_occurrence ON prevision (recurrence_id, date_theorique)
WHERE recurrence_id IS NOT NULL AND date_theorique IS NOT NULL;

ALTER TABLE frais_prevu ADD COLUMN devise_code TEXT REFERENCES devise (code) ON DELETE RESTRICT;

UPDATE frais_prevu SET devise_code = (
  SELECT devise_code FROM prevision p WHERE p.id = frais_prevu.prevision_id
)
WHERE devise_code IS NULL;

CREATE TABLE prevision_reglement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prevision_id INTEGER NOT NULL REFERENCES prevision (id) ON DELETE RESTRICT,
  paiement_id INTEGER NOT NULL UNIQUE REFERENCES paiement (id) ON DELETE RESTRICT,
  depense_id INTEGER NOT NULL REFERENCES depense (operation_id) ON DELETE RESTRICT,
  montant_applique_mineur INTEGER NOT NULL CHECK (montant_applique_mineur > 0),
  conversion_id INTEGER REFERENCES conversion (id) ON DELETE RESTRICT,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX idx_prevision_reglement_prevision ON prevision_reglement (prevision_id);
CREATE INDEX idx_prevision_reglement_depense ON prevision_reglement (depense_id);

-- CI-03 : aucune suppression physique des prévisions, récurrences, frais prévus et règlements.
CREATE TRIGGER trg_prevision_no_delete BEFORE DELETE ON prevision BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur prevision'); END;
CREATE TRIGGER trg_recurrence_no_delete BEFORE DELETE ON recurrence BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur recurrence'); END;
CREATE TRIGGER trg_frais_prevu_no_delete BEFORE DELETE ON frais_prevu BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur frais_prevu'); END;
CREATE TRIGGER trg_prevision_reglement_no_delete BEFORE DELETE ON prevision_reglement BEGIN SELECT RAISE(ABORT, 'CI-03 : suppression physique interdite sur prevision_reglement'); END;
CREATE TRIGGER trg_prevision_reglement_no_update BEFORE UPDATE ON prevision_reglement BEGIN SELECT RAISE(ABORT, 'CI-03 : prevision_reglement est ecrite seulement'); END;

-- Jours non ouvrés des récurrences (1 = lundi … 7 = dimanche) ; défaut samedi et dimanche.
INSERT OR IGNORE INTO parametre (cle, valeur, description)
VALUES ('jours_non_ouvres', '6,7', 'Jours de la semaine non ouvres pour les recurrences (1=lundi, 7=dimanche), separes par des virgules');

-- Règlements des dépenses déjà liées à une prévision avant L3-PV (même devise uniquement :
-- les montants imputés sont alors déjà dans la devise de la prévision).
INSERT INTO prevision_reglement (prevision_id, paiement_id, depense_id, montant_applique_mineur)
SELECT d.prevision_id, p.id, p.depense_id, p.montant_mineur
FROM paiement p
JOIN depense d ON d.operation_id = p.depense_id
JOIN prevision pv ON pv.id = d.prevision_id
JOIN operation o ON o.id = p.depense_id
WHERE d.prevision_id IS NOT NULL AND o.devise_code = pv.devise_code;
