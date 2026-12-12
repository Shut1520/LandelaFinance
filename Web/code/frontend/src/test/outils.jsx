// Outils de test : fournisseurs de l'application et serveur d'API simulé.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { creerClientRequetes } from '../services/requetes.js'

export function rendreAvecFournisseurs(ui, { route = '/' } = {}) {
  const client = creerClientRequetes()
  const rendu = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...rendu, client }
}

/**
 * Remplace fetch par un serveur simulé. `routes` associe « MÉTHODE /chemin » à une
 * fonction (corps) => [statut, json]. Renvoie l'espion pour inspecter les appels.
 */
const routesInconnues = []

/** Routes appelées sans être simulées ; le fichier setup fait échouer le test s'il y en a. */
export function extraireRoutesInconnues() {
  return routesInconnues.splice(0)
}

export function simulerApi(routes) {
  const espion = vi.fn(async (url, options = {}) => {
    const { pathname } = new URL(url)
    const cle = `${options.method ?? 'GET'} ${pathname.replace('/api/v1', '')}`
    const gestionnaire = routes[cle]
    if (!gestionnaire) {
      // appelerApi transformerait l'exception en panne réseau : on la note pour faire échouer le test.
      routesInconnues.push(cle)
      throw new Error(`Route non simulée : ${cle}`)
    }
    const corps = options.body ? JSON.parse(options.body) : undefined
    const [statut, json] = gestionnaire(corps)
    return {
      ok: statut < 400,
      status: statut,
      json: async () => json,
      blob: async () => new Blob([JSON.stringify(json ?? {})]),
    }
  })
  vi.stubGlobal('fetch', espion)
  return espion
}

export const SESSION_OUVERTE = { connecte: true, acces_existant: true, nom_utilisateur: 'emmanuel', expire_apres_minutes: 15 }
export const SESSION_FERMEE = { connecte: false, acces_existant: true }
