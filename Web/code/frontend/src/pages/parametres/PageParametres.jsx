import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { changerMotDePasse, CLE_SESSION } from '../../services/auth.js'
import { configurerNotifications, lireNotifications, CLE_NOTIFICATIONS } from '../../services/notifications.js'
import { CLE_PARAMETRES, lireParametres, modifierParametre } from '../../services/parametres.js'
import Parametres from './Parametres.jsx'

export default function PageParametres() {
  useTitrePage('Paramètres')
  const client = useQueryClient()
  const parametres = useQuery({ queryKey: CLE_PARAMETRES, queryFn: lireParametres })
  const notifications = useQuery({ queryKey: CLE_NOTIFICATIONS, queryFn: lireNotifications })

  async function enregistrerParametre(cle, valeur) {
    await client.cancelQueries({ queryKey: CLE_PARAMETRES })
    const enregistre = await modifierParametre(cle, valeur)
    client.setQueryData(CLE_PARAMETRES, liste => liste?.map(p => p.cle === cle ? enregistre : p))
    if (cle === 'inactivite_minutes') void client.invalidateQueries({ queryKey: CLE_SESSION })
  }

  async function enregistrerNotifications(configuration) {
    await client.cancelQueries({ queryKey: CLE_NOTIFICATIONS })
    const enregistree = await configurerNotifications(configuration)
    client.setQueryData(CLE_NOTIFICATIONS, enregistree)
  }

  return (
    <Parametres parametres={parametres} notifications={notifications}
      surEnregistrerParametre={enregistrerParametre} surEnregistrerNotifications={enregistrerNotifications}
      surChangerMotDePasse={changerMotDePasse} />
  )
}
