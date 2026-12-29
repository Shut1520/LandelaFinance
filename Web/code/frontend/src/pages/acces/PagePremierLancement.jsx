import { useQueryClient } from '@tanstack/react-query'
import { CLE_SESSION, creerAcces } from '../../services/auth.js'
import PremierLancement from './PremierLancement.jsx'

export default function PagePremierLancement({ acces, onCree, onTerminer }) {
  const client = useQueryClient()

  async function creer(identifiants) {
    try {
      onCree(await creerAcces(identifiants))
    } catch (erreur) {
      // Un autre onglet ou une réponse perdue peut avoir créé l’accès.
      if (erreur.code === 'ACCES_EXISTANT') void client.invalidateQueries({ queryKey: CLE_SESSION })
      throw erreur
    }
  }

  return <PremierLancement code={acces?.code_recuperation} surCreer={creer} surTerminer={onTerminer} />
}
