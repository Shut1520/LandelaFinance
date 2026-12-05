import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { CLE_SESSION } from './auth.js'

// AR-17 : le serveur est la seule source de vérité ; le cache de requêtes suffit.
// Les mutations ne restent pas en mémoire après usage (gcTime 0) : leurs variables
// contiennent des mots de passe et leurs réponses des codes de récupération.
export function creerClientRequetes() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: true, staleTime: 0 },
      mutations: { gcTime: 0 },
    },
    queryCache: new QueryCache({ onError: (e) => signalerSessionTerminee(client, e) }),
    mutationCache: new MutationCache({ onError: (e) => signalerSessionTerminee(client, e) }),
  })
  return client
}

/**
 * Oublie tout ce qui vient du serveur, sauf la requête de session : elle reste
 * observée par la garde de session, qui doit recevoir le nouvel état.
 */
export function oublierDonnees(client, session) {
  client.cancelQueries({ predicate: (q) => q.queryKey[0] !== CLE_SESSION[0] })
  client.removeQueries({ predicate: (q) => q.queryKey[0] !== CLE_SESSION[0] })
  client.getMutationCache().clear()
  client.setQueryData(CLE_SESSION, session)
}

// Une session expirée (NON_AUTHENTIFIE) ramène à l'écran de connexion sans recharger la page.
function signalerSessionTerminee(client, erreur) {
  if (erreur?.code !== 'NON_AUTHENTIFIE') return
  const session = client.getQueryData(CLE_SESSION)
  if (session) oublierDonnees(client, { ...session, connecte: false })
}
