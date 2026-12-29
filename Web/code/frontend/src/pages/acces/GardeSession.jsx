import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import { useDefinirSession, useSession } from '../../hooks/useSession.js'
import { MESSAGES_ERREUR } from '../../utils/libelles.js'
import CarteAcces from './CarteAcces.jsx'
import PageConnexion from './PageConnexion.jsx'
import PagePremierLancement from './PagePremierLancement.jsx'
import PageRecuperation from './PageRecuperation.jsx'
import RecuperationAcces from './RecuperationAcces.jsx'

/**
 * Au démarrage, l'état de session (AUT-04) décide de l'écran : création de l'accès,
 * connexion (ou récupération), ou l'application.
 * Un code de récupération reçu (AUT-01, AUT-06) est gardé ici et passe avant tout le
 * reste : ni un rafraîchissement de la session ni une erreur passagère ne l'effacent.
 */
export default function GardeSession({ children }) {
  const session = useSession()
  const definirSession = useDefinirSession()
  const [accesCree, setAccesCree] = useState(null)
  const [codeRecupere, setCodeRecupere] = useState(null)
  const [ecranAcces, setEcranAcces] = useState('connexion')

  function revenirConnexion() {
    setCodeRecupere(null)
    setEcranAcces('retour-connexion')
  }

  if (codeRecupere) {
    return <RecuperationAcces nouveauCode={codeRecupere} surRetour={revenirConnexion} />
  }
  if (accesCree) {
    const terminer = () => {
      const { code_recuperation: _code, ...etat } = accesCree
      definirSession(etat)
      setAccesCree(null)
    }
    return <PagePremierLancement acces={accesCree} onTerminer={terminer} />
  }
  if (session.isPending) {
    return <CarteAcces titreOnglet="Chargement"><p className="legende" role="status">Chargement…</p></CarteAcces>
  }
  // Une erreur de rafraîchissement n'interrompt pas l'écran en cours : seul un premier échec l'affiche.
  if (session.isError && session.data === undefined) {
    return (
      <CarteAcces titreOnglet="Serveur injoignable">
        <p className="bandeau-erreur" role="alert">{MESSAGES_ERREUR[session.error.code] ?? session.error.message}</p>
        <Bouton className="acces__envoyer" onClick={() => session.refetch()}>Réessayer</Bouton>
      </CarteAcces>
    )
  }
  if (!session.data.acces_existant) return <PagePremierLancement onCree={setAccesCree} />
  if (!session.data.connecte) {
    return ecranAcces === 'recuperation'
      ? <PageRecuperation onCodeRecu={setCodeRecupere} onRetour={revenirConnexion} />
      : <PageConnexion focusTitre={ecranAcces === 'retour-connexion'} onMotDePasseOublie={() => setEcranAcces('recuperation')} />
  }
  return children
}
