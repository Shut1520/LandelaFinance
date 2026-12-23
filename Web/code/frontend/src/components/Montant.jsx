import { formaterMontant } from '../utils/montants.js'
import './Montant.css'

/** Affiche le texte décimal du serveur avec sa devise, sans calcul ni arrondi. */
export default function Montant({ montant, devise, signe = false, taille = 'normale' }) {
  return (
    <span className={`montant montant--${taille}`}>
      <span className="montant__valeur">{formaterMontant(montant, { signe })}</span>
      {'\u00A0'}
      <span className="montant__devise">{devise}</span>
    </span>
  )
}

/** La valeur absente garde son motif. Un montant à zéro reste un montant. */
export function MontantOuNull({ montant, indisponible = 'Taux manquant' }) {
  return montant == null
    ? <span className="montant-indisponible">{indisponible}</span>
    : <Montant {...montant} />
}
