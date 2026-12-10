-- Migration 004 : remboursement de dépense multi-devises (OPE-07, INC-22).
-- montant_applique_mineur = part imputée à la dépense nette, en devise de la
-- dépense (convertie si le remboursement est reçu dans une autre devise) ;
-- conversion_id référence la conversion appliquée, comme pour
-- remboursement_engagement. v_depense_nette somme montant_applique au lieu
-- du montant de l'opération de remboursement (sans conversion auparavant).
ALTER TABLE remboursement_depense ADD COLUMN montant_applique_mineur INTEGER;
ALTER TABLE remboursement_depense ADD COLUMN conversion_id INTEGER REFERENCES conversion (id) ON DELETE RESTRICT;

UPDATE remboursement_depense
SET montant_applique_mineur = (
  SELECT montant_mineur FROM operation o WHERE o.id = remboursement_depense.operation_id
)
WHERE montant_applique_mineur IS NULL;

DROP VIEW IF EXISTS v_depense_nette;

CREATE VIEW v_depense_nette AS
SELECT d.operation_id AS depense_id, o.devise_code, o.montant_mineur AS brut_mineur,
       o.montant_mineur - COALESCE((
         SELECT SUM(rd.montant_applique_mineur) FROM remboursement_depense rd
         JOIN operation ro ON ro.id = rd.operation_id
         WHERE rd.depense_id = d.operation_id AND ro.statut = 'ACTIVE'), 0) AS net_mineur
FROM depense d JOIN operation o ON o.id = d.operation_id;
