import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CLE_SESSION, deconnecter, lireSession } from '../services/auth.js'
import { oublierDonnees } from '../services/requetes.js'

/** État de la session (AUT-04) : création d'accès, connexion ou application. */
export function useSession() {
  return useQuery({ queryKey: CLE_SESSION, queryFn: lireSession })
}

/** Remplace l'état de session connu sans relire le serveur (après connexion, création). */
export function useDefinirSession() {
  const client = useQueryClient()
  return (session) => client.setQueryData(CLE_SESSION, session)
}

/** Déconnexion (AUT-03) : on oublie les données en cache et on revient à la connexion. */
export function useDeconnexion() {
  const client = useQueryClient()
  const revenirALaConnexion = () => oublierDonnees(client, { connecte: false, acces_existant: true })
  return useMutation({
    mutationFn: deconnecter,
    onSuccess: revenirALaConnexion,
    onError: (erreur) => { if (erreur.code === 'NON_AUTHENTIFIE') revenirALaConnexion() },
  })
}
