import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Routage } from '../../App.jsx'
import { rendreAvecFournisseurs, SESSION_OUVERTE, simulerApi } from '../../test/outils.jsx'
import GardeSession from './GardeSession.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Déconnexion (AUT-03) dans l’application complète', () => {
  it.each(['/', '/plus'])('revient à l’écran de connexion depuis %s', async (route) => {
    simulerApi({
      'GET /auth/session': () => [200, SESSION_OUVERTE],
      'POST /auth/deconnexion': () => [204, null],
      'GET /tableau-de-bord': () => [200, {
        periode: { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' },
        patrimoine: { par_devise: [] }, revenus: { montant: '0', devise: 'USD' },
        depenses_nettes: { montant: '0', devise: 'USD' }, solde_periode: { montant: '0', devise: 'USD' },
        epargne: { montant: '0', devise: 'USD' }, dettes_restantes: { montant: '0', devise: 'USD' },
        creances_restantes: { montant: '0', devise: 'USD' }, a_qualifier: 0, alertes_actives: [], budgets: [],
      }],
      'GET /tableau-de-bord/repartition': () => [200, { periode: {}, lignes: [], total: { montant: '0', devise: 'USD' } }],
      'GET /tableau-de-bord/evolution': () => [200, { periode: {}, lignes: [], total: { montant: '0', devise: 'USD' } }],
    })
    const { client } = rendreAvecFournisseurs(<GardeSession><Routage /></GardeSession>, { route })
    client.setQueryData(['comptes'], [{ id: 1, nom: 'Caisse' }])
    const zone = route === '/plus'
      ? within((await screen.findByRole('heading', { name: 'Plus', level: 1 })).closest('main'))
      : screen
    await userEvent.click(await zone.findByRole('button', { name: 'Se déconnecter' }))
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
    expect(client.getQueryData(['comptes'])).toBeUndefined()
    expect(client.getMutationCache().getAll()).toHaveLength(0)
  })

  it('revient à la connexion quand une requête signale une session terminée', async () => {
    simulerApi({
      'GET /auth/session': () => [200, SESSION_OUVERTE],
      'GET /parametres': () => [401, { code: 'NON_AUTHENTIFIE', message: 'Votre session est terminée.', details: {} }],
      'GET /notifications-externes': () => [401, { code: 'NON_AUTHENTIFIE', message: 'Votre session est terminée.', details: {} }],
      'POST /auth/mot-de-passe': () => [401, { code: 'NON_AUTHENTIFIE', message: 'x', details: {} }],
    })
    rendreAvecFournisseurs(<GardeSession><Routage /></GardeSession>, { route: '/parametres' })
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
  })
})
