import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Routage } from '../../App.jsx'
import { rendreAvecFournisseurs, SESSION_OUVERTE, simulerApi } from '../../test/outils.jsx'
import GardeSession from './GardeSession.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Déconnexion (AUT-03) dans l’application complète', () => {
  it('revient à l’écran de connexion', async () => {
    simulerApi({ 'GET /auth/session': () => [200, SESSION_OUVERTE], 'POST /auth/deconnexion': () => [204, null] })
    const { client } = rendreAvecFournisseurs(<GardeSession><Routage /></GardeSession>)
    client.setQueryData(['comptes'], [{ id: 1, nom: 'Caisse' }])
    await userEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }))
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
    expect(client.getQueryData(['comptes'])).toBeUndefined()
    expect(client.getMutationCache().getAll()).toHaveLength(0)
  })

  it('revient à la connexion quand une requête signale une session terminée', async () => {
    simulerApi({
      'GET /auth/session': () => [200, SESSION_OUVERTE],
      'GET /parametres': () => [401, { code: 'NON_AUTHENTIFIE', message: 'Votre session est terminée.', details: {} }],
      'POST /auth/mot-de-passe': () => [401, { code: 'NON_AUTHENTIFIE', message: 'x', details: {} }],
    })
    rendreAvecFournisseurs(<GardeSession><Routage /></GardeSession>, { route: '/parametres' })
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
  })
})
