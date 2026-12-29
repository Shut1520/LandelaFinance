import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageDoublons from './PageDoublons.jsx'

afterEach(() => vi.unstubAllGlobals())

const OPERATION_A = {
  id: 1,
  type_operation: 'DEPENSE',
  date_operation: '2026-12-01T00:00:00Z',
  description: 'Courses',
  montant: { montant: '10.00', devise: 'USD' },
  statut: 'ACTIVE',
  compte_id: 1,
  cree_le: '2026-12-01T00:00:00Z',
}
const OPERATION_B = {
  ...OPERATION_A,
  id: 2,
  date_operation: '2026-12-02T00:00:00Z',
  cree_le: '2026-12-02T00:00:00Z',
}

describe('Doublons potentiels (OPE-11, OPE-12)', () => {
  it('affiche une paire et permet de la déclarer légitime', async () => {
    let corpsDecision
    let liste = [{ operation_a: OPERATION_A, operation_b: OPERATION_B }]
    simulerApi({
      'GET /doublons-potentiels': () => [200, liste],
      'POST /doublons-potentiels/decision': (corps) => {
        corpsDecision = corps
        liste = []
        return [200, { operation_a: OPERATION_A, operation_b: OPERATION_B, decision: corps.decision }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageDoublons />)

    expect(await screen.findByRole('heading', { name: 'Doublons potentiels' })).toBeInTheDocument()
    expect(await screen.findByText('Opération conservée')).toBeInTheDocument()
    expect(screen.getByText('Opération comparée')).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'C’est légitime' }))
    await vi.waitFor(() => expect(corpsDecision).toEqual({
      operation_a_id: 1, operation_b_id: 2, decision: 'LEGITIME',
    }))
    expect(await screen.findByText('Aucun doublon potentiel en attente.')).toBeInTheDocument()
  })

  it('demande confirmation avant la fusion', async () => {
    let corpsDecision
    simulerApi({
      'GET /doublons-potentiels': () => [200, [{ operation_a: OPERATION_A, operation_b: OPERATION_B }]],
      'POST /doublons-potentiels/decision': (corps) => {
        corpsDecision = corps
        return [200, { operation_a: OPERATION_A, operation_b: { ...OPERATION_B, statut: 'ANNULEE' }, decision: corps.decision }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageDoublons />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Fusionner' }))
    const boite = await screen.findByRole('dialog')
    expect(within(boite).getByText(/sera annulée/)).toBeInTheDocument()
    await utilisateur.click(within(boite).getByRole('button', { name: 'Fusionner' }))
    await vi.waitFor(() => expect(corpsDecision).toEqual({
      operation_a_id: 1, operation_b_id: 2, decision: 'FUSIONNEE',
    }))
  })

  it('affiche un état vide sans doublon en attente', async () => {
    simulerApi({
      'GET /doublons-potentiels': () => [200, []],
    })
    rendreAvecFournisseurs(<PageDoublons />)
    expect(await screen.findByText('Aucun doublon potentiel en attente.')).toBeInTheDocument()
  })

  it('fusionne en reportant les champs choisis (OPE-12)', async () => {
    let corpsDecision
    const operationB = { ...OPERATION_B, note: 'Facture 123', nature: 'UTILE', categorie: { id: 2, nom: 'Transport' } }
    simulerApi({
      'GET /doublons-potentiels': () => [200, [{ operation_a: OPERATION_A, operation_b: operationB, description_similaire: true }]],
      'POST /doublons-potentiels/decision': (corps) => {
        corpsDecision = corps
        return [200, { operation_a: OPERATION_A, operation_b: { ...operationB, statut: 'ANNULEE' }, decision: corps.decision, description_similaire: true }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageDoublons />)
    expect(await screen.findByText('Description similaire')).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Fusionner' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.click(within(boite).getByLabelText(/Note/))
    await utilisateur.click(within(boite).getByLabelText(/Nature/))
    expect(within(boite).getByRole('region', { name: 'Valeurs après fusion' })).toHaveTextContent('Facture 123')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Fusionner' }))
    await vi.waitFor(() => expect(corpsDecision).toEqual({
      operation_a_id: 1, operation_b_id: 2, decision: 'FUSIONNEE',
      champs_a_reporter: ['NOTE', 'NATURE'],
    }))
  })

  it('permet de fermer le dialogue sans envoyer de décision et sans proposer une note absente', async () => {
    const envoyer = vi.fn(() => [200, {}])
    simulerApi({
      'GET /doublons-potentiels': () => [200, [{ operation_a: OPERATION_A, operation_b: { ...OPERATION_B, note: ' ' } }]],
      'POST /doublons-potentiels/decision': envoyer,
    })
    rendreAvecFournisseurs(<PageDoublons />)
    const bouton = await screen.findByRole('button', { name: 'Fusionner' })
    await userEvent.click(bouton)
    const boite = within(screen.getByRole('dialog'))
    expect(boite.queryByRole('checkbox', { name: 'Note' })).not.toBeInTheDocument()
    await userEvent.click(boite.getByRole('button', { name: 'Retour à la comparaison' }))
    expect(envoyer).not.toHaveBeenCalled()
    expect(bouton).toHaveFocus()
  })

  it('conserve les choix et la paire si la fusion est refusée', async () => {
    simulerApi({
      'GET /doublons-potentiels': () => [200, [{
        operation_a: OPERATION_A, operation_b: { ...OPERATION_B, note: 'Facture 456' },
      }]],
      'POST /doublons-potentiels/decision': () => [422, { code: 'VALIDATION', message: 'La fusion a été refusée.' }],
    })
    rendreAvecFournisseurs(<PageDoublons />)
    await userEvent.click(await screen.findByRole('button', { name: 'Fusionner' }))
    const boite = within(screen.getByRole('dialog'))
    await userEvent.click(boite.getByRole('checkbox', { name: 'Note' }))
    await userEvent.click(boite.getByRole('button', { name: 'Fusionner' }))
    expect(await boite.findByRole('alert')).toBeInTheDocument()
    expect(boite.getByRole('checkbox', { name: 'Note' })).toBeChecked()
    expect(boite.getByRole('region', { name: 'Valeurs après fusion' })).toHaveTextContent('Facture 456')
    expect(screen.getByText('Opération comparée')).toBeInTheDocument()
  })
})
