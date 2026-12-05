import { formaterMontant } from '../utils/montants.js'
import './Montant.css'

/** Affiche un montant { montant: "1500.00", devise: "USD" } en Graphite, signe et code compris. */
export default function Montant({ montant, devise, signe = false, taille = 'normale' }) {
  return (
    <span className={`montant montant--${taille}`}>
      <span className="montant__valeur">{formaterMontant(montant, { signe })}</span>
      {'\u00A0'}
      <span className="montant__devise">{devise}</span>
    </span>
  )
}
