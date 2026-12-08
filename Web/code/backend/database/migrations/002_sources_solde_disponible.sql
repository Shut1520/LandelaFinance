INSERT INTO source_financement
  (compte_id, operation_origine_id, nature_source, montant_total_mineur, devise_code, description)
SELECT v.compte_id, NULL, 'AUTRE', v.solde_mineur - COALESCE((
  SELECT SUM(sf.montant_total_mineur - COALESCE((
    SELECT SUM(a.montant_compte_mineur)
    FROM allocation a
    JOIN paiement p ON p.id = a.paiement_id
    JOIN operation o ON o.id = p.depense_id AND o.statut = 'ACTIVE'
    WHERE a.source_id = sf.id
  ), 0))
  FROM source_financement sf
  WHERE sf.compte_id = v.compte_id
    AND sf.devise_code = v.devise_code
    AND sf.montant_total_mineur IS NOT NULL
), 0), v.devise_code, 'Solde disponible'
FROM v_solde_compte v
WHERE v.solde_mineur > COALESCE((
  SELECT SUM(sf.montant_total_mineur - COALESCE((
    SELECT SUM(a.montant_compte_mineur)
    FROM allocation a
    JOIN paiement p ON p.id = a.paiement_id
    JOIN operation o ON o.id = p.depense_id AND o.statut = 'ACTIVE'
    WHERE a.source_id = sf.id
  ), 0))
  FROM source_financement sf
  WHERE sf.compte_id = v.compte_id
    AND sf.devise_code = v.devise_code
    AND sf.montant_total_mineur IS NOT NULL
), 0);
