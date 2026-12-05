import { useDeconnexion } from '../hooks/useSession.js'
import { MESSAGES_ERREUR } from '../utils/libelles.js'

/** Fermer la session (AUT-03) ; utilisé dans la navigation et dans le menu « Plus » du téléphone. */
export default function BoutonDeconnexion({ className }) {
  const deconnexion = useDeconnexion()
  const erreur = deconnexion.error
  return (
    <>
      <button type="button" className={className} onClick={() => deconnexion.mutate()} disabled={deconnexion.isPending}>
        Se déconnecter
      </button>
      {erreur && <p className="legende message-erreur" role="alert">{MESSAGES_ERREUR[erreur.code] ?? erreur.message}</p>}
    </>
  )
}
