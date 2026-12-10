import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageTransactions from './PageTransactions.jsx'
import PageDetailOperation from './PageDetailOperation.jsx'

afterEach(() => vi.unstubAllGlobals())

const OPERATION = {
  id: 1,
  type_operation: 'REVENU',
  date_operation: '2026-12-01T00:00:00Z',
  description: 'Salaire',
  montant: { montant: '50.00', devise: 'USD' },
  statut: 'ACTIVE',
  cree_le: '2026-12-01T00:00:00Z',
}

const DEPENSE = { ...OPERATION, type_operation: 'DEPENSE', compte_id: 1, nature: 'NECESSAIRE' }

describe('Historique et corrections (HIS-01 à HIS-08)', () => {
  it('liste, recherche et annule une opération', async () => {
    simulerApi({
      'GET /operations': () => [200, { elements: [OPERATION] }],
      'GET /operations/1/dependances': () => [200, { operation_id: 1, annulable: true, operations_dependantes: [], effets: ['Les soldes seront recalculés.'] }],
      'POST /operations/1/annulation': () => [200, { operation: { ...OPERATION, statut: 'ANNULEE' }, mouvements: [] }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTransactions />)
    expect(await screen.findByText('Salaire')).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler Salaire' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.type(within(boite).getByLabelText('Motif'), 'Saisie erronée')
    await utilisateur.click(within(boite).getByRole('checkbox'))
    await utilisateur.click(within(boite).getByRole('button', { name: 'Annuler définitivement' }))
    expect(await screen.findByRole('link', { name: 'Détail' })).toBeInTheDocument()
  })

  it('affiche le détail et permet la modification avec motif', async () => {
    simulerApi({
      'GET /operations/1': () => [200, { operation: OPERATION, mouvements: [] }],
      'GET /operations/1/dependances': () => [200, { operation_id: 1, annulable: true, operations_dependantes: [], effets: [] }],
      'PATCH /operations/1': () => [200, { operation: { ...OPERATION, description: 'Prime' }, mouvements: [] }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    expect(await screen.findByRole('heading', { name: 'Détail de l’opération' })).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Modifier' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.clear(within(boite).getByLabelText('Description'))
    await utilisateur.type(within(boite).getByLabelText('Description'), 'Prime')
    await utilisateur.type(within(boite).getByLabelText('Motif de modification'), 'Correction')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Modifier' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('réaffecte les sources d’une dépense avec un motif', async () => {
    const detailInitial = {
      operation: DEPENSE,
      mouvements: [],
      paiements: [{ id: 9, depense_id: 1, date_paiement: '2026-12-01T00:00:00Z', montant: DEPENSE.montant }],
      allocations: [{
        paiement_id: 9, source_id: 1,
        montant_depense: DEPENSE.montant, montant_compte: DEPENSE.montant,
      }],
    }
    let corpsReaffectation
    simulerApi({
      'GET /operations/1': () => [200, detailInitial],
      'GET /operations/1/dependances': () => [200, { operation_id: 1, annulable: true, operations_dependantes: [], effets: [] }],
      'GET /comptes/1/sources': () => [200, [
        { id: 1, compte_id: 1, nature_source: 'AUTRE', description: 'Solde initial', restant: DEPENSE.montant },
        { id: 2, compte_id: 1, nature_source: 'REVENU', description: 'Salaire', restant: DEPENSE.montant },
      ]],
      'POST /operations/1/reaffectation-sources': (corps) => {
        corpsReaffectation = corps
        return [200, { ...detailInitial, allocations: [{ ...detailInitial.allocations[0], source_id: 2 }] }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    expect(await screen.findByRole('heading', { name: 'Détail de l’opération' })).toBeInTheDocument()
    const titrePaiements = await screen.findByRole('heading', { name: 'Paiements' })
    const sectionPaiements = titrePaiements.closest('section')
    expect(within(sectionPaiements).getByText(/Déjà réglé/)).toBeInTheDocument()
    expect(within(sectionPaiements).getByText(/Restant à payer/)).toBeInTheDocument()
    await utilisateur.click(await screen.findByRole('button', { name: 'Réaffecter les sources' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.selectOptions(within(boite).getByLabelText('Source de l’allocation 1'), '2')
    await utilisateur.type(within(boite).getByLabelText('Motif de réaffectation'), 'Source corrigée')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Enregistrer la réaffectation' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(corpsReaffectation).toEqual({
      allocations: [{ paiement_id: 9, source_id: 2, montant: '50.00' }],
      motif: 'Source corrigée',
    })
  })

  it('ajoute un paiement partiel à une dépense (OPE-05)', async () => {
    const montantDepense = { montant: '100.00', devise: 'USD' }
    let detail = {
      operation: { ...DEPENSE, montant: montantDepense },
      mouvements: [],
      paiements: [{
        id: 9, depense_id: 1, date_paiement: '2026-12-01T00:00:00Z',
        montant: { montant: '60.00', devise: 'USD' },
        montant_paye: { montant: '60.00', devise: 'USD' },
      }],
      allocations: [],
      restant_a_payer: { montant: '40.00', devise: 'USD' },
      depense_nette: montantDepense,
      remboursements: [],
    }
    let corpsPaiement
    simulerApi({
      'GET /operations/1': () => [200, detail],
      'GET /operations/1/dependances': () => [200, { operation_id: 1, annulable: true, operations_dependantes: [], effets: [] }],
      'GET /comptes/1/sources': () => [200, []],
      'POST /depenses/1/paiements': (corps) => {
        corpsPaiement = corps
        detail = {
          ...detail,
          paiements: [...detail.paiements, {
            id: 10, depense_id: 1, date_paiement: '2026-12-02T00:00:00Z',
            montant: { montant: '40.00', devise: 'USD' },
          }],
          restant_a_payer: { montant: '0.00', devise: 'USD' },
        }
        return [201, { id: 10, depense_id: 1, date_paiement: '2026-12-02T00:00:00Z', montant: { montant: '40.00', devise: 'USD' } }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    expect(await screen.findByText(/Restant à payer/)).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Ajouter un paiement' }))
    await utilisateur.type(screen.getByLabelText('Montant du paiement'), '40.00')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le paiement' }))
    await vi.waitFor(() => expect(corpsPaiement).toEqual({ montant: '40.00', devise: 'USD' }))
  })
})
