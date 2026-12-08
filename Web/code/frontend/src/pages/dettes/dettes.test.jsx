import { screen } from '@testing-library/react'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageDettes from './PageDettes.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Dettes et créances (ENG-01 à ENG-08)', () => {
  it('affiche les dettes et permet la saisie', async () => {
    simulerApi({
      'GET /tiers': () => [200, { elements: [{ id: 1, nom: 'Marie', type_tiers: 'PERSONNE', actif: true }] }],
      'GET /comptes': () => [200, { elements: [{
        id: 1, nom: 'Caisse', type_compte: 'ESPECES', est_epargne: false, actif: true,
        devises: [{ devise: 'USD', solde: { montant: '100.00', devise: 'USD' } }],
      }] }],
      'GET /dettes': () => [200, { elements: [{
        id: 1, sens: 'DETTE',
        tiers: { id: 1, nom: 'Marie', type_tiers: 'PERSONNE', actif: true },
        initial: { montant: '50.00', devise: 'USD' },
        restant: { montant: '30.00', devise: 'USD' },
        date_engagement: '2026-12-01',
        echeance: '2027-01-01',
        statut: 'EN_COURS',
        operation_initiale_id: 10,
      }] }],
      'GET /creances': () => [200, { elements: [] }],
    })
    rendreAvecFournisseurs(<PageDettes />)

    expect(await screen.findByRole('heading', { name: 'Dettes et créances' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Marie' })).toBeInTheDocument()
    expect(screen.getByText('Nouvelle dette')).toBeInTheDocument()
  })
})
