import { useState } from 'react'
import { normaliserSaisie } from '../utils/montants.js'

const SAISIE_RE = /^\d*(?:[.,](\d*))?$/

/**
 * Saisie d'un montant (architecture §7.2) : accepte la virgule ou le point,
 * bloque les décimales en trop selon la devise, transmet un texte ("12.50") ou null.
 * La valeur initiale n'est lue qu'au montage : quand la devise ou la valeur de départ
 * change, le parent donne une nouvelle `key` pour repartir d'une saisie propre.
 */
export default function MontantInput({ decimales, onChange, valeurInitiale = '', ...props }) {
  const [saisie, setSaisie] = useState(valeurInitiale)
  function changer(e) {
    const brute = e.target.value.replace(/\s/g, '')
    const m = SAISIE_RE.exec(brute)
    if (!m) return
    const separateur = /[.,]/.test(brute)
    if ((separateur && decimales === 0) || (m[1] ?? '').length > decimales) return
    setSaisie(brute)
    // Tant qu'aucun chiffre entier n'est tapé (« , » seul), il n'y a pas de montant.
    onChange?.(/^\d/.test(brute) ? normaliserSaisie(brute, decimales) : null)
  }
  return (
    <input
      {...props}
      inputMode={decimales === 0 ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={saisie}
      onChange={changer}
    />
  )
}
