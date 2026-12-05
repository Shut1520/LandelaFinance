import { messageErreur } from '../utils/libelles.js'
import Bouton from './Bouton.jsx'

/** Chargement ou erreur d'une lecture (useQuery), avec relance ; rien une fois les données là. */
export default function EtatRequete({ requete, chargement = 'Chargement…' }) {
  if (requete.isPending) return chargement ? <p className="legende" role="status">{chargement}</p> : null
  if (requete.isError && requete.data === undefined) {
    return (
      <div role="alert">
        <p className="bandeau-erreur">{messageErreur(requete.error)}</p>
        <Bouton variante="secondaire" onClick={() => requete.refetch()}>Réessayer</Bouton>
      </div>
    )
  }
  return null
}
