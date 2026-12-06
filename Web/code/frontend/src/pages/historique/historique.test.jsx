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
})
