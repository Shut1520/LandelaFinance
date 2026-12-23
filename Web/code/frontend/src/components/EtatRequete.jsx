import { Inbox, LoaderCircle } from 'lucide-react'
import { messageErreur } from '../utils/libelles.js'
import Alerte from './Alerte.jsx'
import Bouton from './Bouton.jsx'
import './EtatRequete.css'

export function EtatVide({ children }) {
  return (
    <div className="lf-etat-vide" role="status">
      <Inbox className="lf-icon" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

/** Conserve les données déjà affichées si une actualisation échoue. */
export default function EtatRequete({ requete, chargement = 'Chargement…' }) {
  if (requete.isPending) {
    if (!chargement) return null
    return (
      <div className="lf-chargement" role="status">
        <LoaderCircle className="lf-icon" aria-hidden="true" />
        <span>{chargement}</span>
      </div>
    )
  }
  if (requete.isError && requete.data === undefined) {
    return (
      <div className="lf-erreur-requete">
        <Alerte ton="danger">{messageErreur(requete.error)}</Alerte>
        <Bouton variante="secondaire" onClick={() => requete.refetch()}>Réessayer</Bouton>
      </div>
    )
  }
  return null
}
