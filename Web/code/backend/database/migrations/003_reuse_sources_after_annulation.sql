DROP TRIGGER trg_source_plafond;

CREATE TRIGGER trg_source_plafond BEFORE INSERT ON allocation
WHEN (SELECT montant_total_mineur FROM source_financement WHERE id = NEW.source_id) IS NOT NULL
 AND COALESCE((
   SELECT SUM(a.montant_compte_mineur)
   FROM allocation a
   JOIN paiement p ON p.id = a.paiement_id
   JOIN operation o ON o.id = p.depense_id
   WHERE a.source_id = NEW.source_id AND o.statut = 'ACTIVE'
 ), 0) + NEW.montant_compte_mineur
   > (SELECT montant_total_mineur FROM source_financement WHERE id = NEW.source_id)
BEGIN
  SELECT RAISE(ABORT, 'CI-07 : allocations superieures au montant disponible de la source');
END;
