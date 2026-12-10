import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageAQualifier from './PageAQualifier.jsx'

afterEach(() => vi.unstubAllGlobals())

const COMPTE = {
  id: 1,
  nom: 'Portefeuille',
  type_compte: 'ESPECES',
  est_epargne: false,
  actif: true,
  cree_le: '2026-12-01T00:00:00Z',
  devises: [{ devise: 'USD', solde: { montant: '100.00', devise: 'USD' }, solde_initial: { montant: '100.00', devise: 'USD' } }],
}

const OPERATION_EN_ATTENTE = {
  id: 5,
  type_operation: 'A_QUALIFIER',
  date_operation: '2026-12-01T00:00:00Z',
  description: 'Virement reçu à identifier',
  montant: { montant: '25.00', devise: 'USD' },
  statut: 'ACTIVE',
  compte_id: 1,
  sens: 'ENTREE',
  cree_le: '2026-12-01T00:00:00Z',
}

describe('Opérations « À qualifier » (OPE-09)', () => {
  it('liste les opérations en attente avec compte et sens', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /operations/a-qualifier': () => [200, { elements: [OPERATION_EN_ATTENTE], curseur_suivant: null }],
    })
    rendreAvecFournisseurs(<PageAQualifier />)
    expect(await screen.findByText('Virement reçu à identifier')).toBeInTheDocument()
    expect(screen.getByText(/Portefeuille/)).toBeInTheDocument()
    expect(screen.getByText(/Entrée/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Détail' })).toHaveAttribute('href', '/transactions/5')
  })

  it('affiche un état vide sans opération en attente', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /operations/a-qualifier': () => [200, { elements: [], curseur_suivant: null }],
    })
    rendreAvecFournisseurs(<PageAQualifier />)
    expect(await screen.findByText('Aucune opération en attente de qualification.')).toBeInTheDocument()
  })

  it('qualifie une opération en revenu (OPE-10)', async () => {
    let corpsQualification
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /operations/a-qualifier': () => [200, { elements: [OPERATION_EN_ATTENTE], curseur_suivant: null }],
      'GET /categories': () => [200, [{ id: 3, nom: 'Salaire' }]],
      'POST /operations/5/qualification': (corps) => {
        corpsQualification = corps
        return [200, {
          operation: { ...OPERATION_EN_ATTENTE, type_operation: 'REVENU' },
          mouvements: [], paiements: [], allocations: [], liens: [],
        }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageAQualifier />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Qualifier' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.selectOptions(screen.getByLabelText('Catégorie'), '3')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Qualifier' }))
    await vi.waitFor(() => expect(corpsQualification).toEqual({
      type_operation: 'REVENU', categorie_id: 3, nature: 'REGULIER',
    }))
  })
})
