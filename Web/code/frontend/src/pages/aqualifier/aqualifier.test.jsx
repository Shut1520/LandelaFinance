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
    let elements = [OPERATION_EN_ATTENTE]
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /operations/a-qualifier': () => [200, { elements, curseur_suivant: null }],
      'GET /categories': () => [200, [{ id: 3, nom: 'Salaire' }]],
      'POST /operations/5/qualification': (corps) => {
        corpsQualification = corps
        elements = []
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
    expect(await screen.findByText('Aucune opération en attente de qualification.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('transmet le curseur et conserve la première page', async () => {
    let page = 0
    const appels = simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /operations/a-qualifier': () => [200, page++ === 0
        ? { elements: [OPERATION_EN_ATTENTE], curseur_suivant: 'suivant' }
        : { elements: [{ ...OPERATION_EN_ATTENTE, id: 6, description: 'Second mouvement' }] }],
    })
    rendreAvecFournisseurs(<PageAQualifier />)
    await userEvent.click(await screen.findByRole('button', { name: 'Afficher plus' }))
    expect(await screen.findByText('Second mouvement')).toBeInTheDocument()
    expect(screen.getByText('Virement reçu à identifier')).toBeInTheDocument()
    expect(appels.mock.calls.some(([url]) => new URL(url).searchParams.get('curseur') === 'suivant')).toBe(true)
  })

  it('conserve la contrepartie et le taux après un refus du serveur', async () => {
    const contrepartie = { ...COMPTE, id: 2, nom: 'Compte courant', devises: [{ devise: 'CDF' }] }
    const qualifier = vi.fn(() => [422, { code: 'VALIDATION', message: 'Qualification refusée.' }])
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE, contrepartie] }],
      'GET /operations/a-qualifier': () => [200, { elements: [OPERATION_EN_ATTENTE] }],
      'GET /categories': () => [200, []],
      'POST /operations/5/qualification': qualifier,
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageAQualifier />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Qualifier' }))
    const boite = within(screen.getByRole('dialog'))
    expect(boite.getByRole('heading')).toHaveFocus()
    const type = boite.getByLabelText('Nature de l’opération')
    expect(within(type).queryByRole('option', { name: 'Dépense', exact: true })).not.toBeInTheDocument()
    await utilisateur.selectOptions(type, 'TRANSFERT')
    const action = boite.getByRole('button', { name: 'Qualifier' })
    expect(action).toBeDisabled()
    await utilisateur.selectOptions(boite.getByLabelText('Compte de contrepartie'), '2')
    expect(action).toBeDisabled()
    await utilisateur.selectOptions(boite.getByLabelText('Devise de contrepartie'), 'CDF')
    const taux = boite.getByLabelText('Taux de change')
    await utilisateur.type(taux, '2800')
    await utilisateur.click(action)
    expect(await boite.findByRole('alert')).toBeInTheDocument()
    expect(qualifier).toHaveBeenCalledWith({
      type_operation: 'TRANSFERT', compte_contrepartie_id: 2, devise_contrepartie: 'CDF', taux: '2800',
    })
    expect(taux).toHaveValue('2800')
    expect(boite.getByLabelText('Compte de contrepartie')).toHaveValue('2')
  })
})
