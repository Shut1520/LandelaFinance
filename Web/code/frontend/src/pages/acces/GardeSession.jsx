import { useState } from 'react'
import { useDefinirSession, useSession } from '../../hooks/useSession.js'
import PageConnexion from './PageConnexion.jsx'
import PagePremierLancement from './PagePremierLancement.jsx'
import PageRecuperation from './PageRecuperation.jsx'
import RecuperationAcces from './RecuperationAcces.jsx'
import VerificationSession from './VerificationSession.jsx'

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
  // Une erreur de rafraîchissement conserve l’écran associé à la dernière session connue.
  if (session.isPending || (session.isError && session.data === undefined)) {
    return <VerificationSession requete={session} />
  }
  if (!session.data.acces_existant) return <PagePremierLancement onCree={setAccesCree} />
  if (!session.data.connecte) {
    return ecranAcces === 'recuperation'
      ? <PageRecuperation onCodeRecu={setCodeRecupere} onRetour={revenirConnexion} />
      : <PageConnexion focusTitre={ecranAcces === 'retour-connexion'} onMotDePasseOublie={() => setEcranAcces('recuperation')} />
  }
  return children
}
