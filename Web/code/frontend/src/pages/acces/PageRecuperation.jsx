import { recupererAcces } from '../../services/auth.js'
import RecuperationAcces from './RecuperationAcces.jsx'

/** Le nouveau code est confié à la garde de session avant tout retour à la connexion. */
export default function PageRecuperation({ onCodeRecu, onRetour }) {
  async function recuperer(identifiants) {
    const reponse = await recupererAcces(identifiants)
    onCodeRecu(reponse.nouveau_code_recuperation)
  }

  return <RecuperationAcces surRecuperer={recuperer} surRetour={onRetour} />
}
