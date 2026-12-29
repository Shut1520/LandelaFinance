import { useDefinirSession } from '../../hooks/useSession.js'
import { connecter } from '../../services/auth.js'
import Connexion from './Connexion.jsx'

/** La garde affiche l’application dès que le serveur confirme la session. */
export default function PageConnexion({ onMotDePasseOublie, focusTitre }) {
  const definirSession = useDefinirSession()

  async function ouvrirSession(identifiants) {
    definirSession(await connecter(identifiants))
  }

  return <Connexion surConnecter={ouvrirSession} onMotDePasseOublie={onMotDePasseOublie} focusTitre={focusTitre} />
}
