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
    let operation = OPERATION
    simulerApi({
      'GET /operations': () => [200, { elements: [operation] }],
      'GET /operations/1/dependances': () => [200, { operation_id: 1, annulable: true, operations_dependantes: [], effets: ['Les soldes seront recalculés.'] }],
      'POST /operations/1/annulation': () => {
        operation = { ...OPERATION, statut: 'ANNULEE' }
        return [200, { operation, mouvements: [] }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTransactions />)
    expect(await screen.findByText('Salaire')).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler Salaire' }))
    const boite = await screen.findByRole('dialog')
    await utilisateur.type(within(boite).getByLabelText('Motif'), 'Saisie erronée')
    await utilisateur.click(within(boite).getByRole('checkbox'))
    await utilisateur.click(within(boite).getByRole('button', { name: 'Annuler définitivement' }))
    expect(await screen.findByText('Annulée')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Détail' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Annuler Salaire' })).not.toBeInTheDocument()
  })

  it('restaure la recherche après le détail et permet de l’effacer', async () => {
    const appels = simulerApi({
      'GET /operations': () => [200, { elements: [OPERATION] }],
      'GET /operations/1': () => [200, { operation: OPERATION, mouvements: [] }],
      'GET /operations/1/dependances': () => [200, { annulable: true, effets: [] }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes>
        <Route path="/transactions" element={<PageTransactions />} />
        <Route path="/transactions/:id" element={<PageDetailOperation />} />
      </Routes>,
      { route: '/transactions?recherche=Salaire' },
    )
    await utilisateur.click(await screen.findByRole('link', { name: 'Détail' }))
    await utilisateur.click(await screen.findByRole('link', { name: 'Retour aux transactions' }))
    expect(screen.getByRole('textbox', { name: 'Rechercher' })).toHaveValue('Salaire')
    await utilisateur.click(screen.getByRole('button', { name: 'Effacer' }))
    expect(screen.getByRole('textbox', { name: 'Rechercher' })).toHaveValue('')
    expect(appels.mock.calls.some(([url]) => new URL(url).searchParams.get('texte') === 'Salaire')).toBe(true)
  })

  it('ajoute la page suivante au registre et transmet le curseur', async () => {
    let appel = 0
    const appels = simulerApi({
      'GET /operations': () => [200, appel++ === 0
        ? { elements: [OPERATION], curseur_suivant: 'page-2' }
        : { elements: [{ ...OPERATION, id: 2, description: 'Second versement' }] }],
    })
    rendreAvecFournisseurs(<PageTransactions />)
    await userEvent.click(await screen.findByRole('button', { name: 'Afficher plus' }))
    expect(await screen.findByText('Second versement')).toBeInTheDocument()
    expect(screen.getByText('Salaire')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fin des résultats' })).toHaveAttribute('aria-disabled', 'true')
    expect(new URL(appels.mock.calls[1][0]).searchParams.get('curseur')).toBe('page-2')
  })

  it('conserve le motif et le dialogue si le serveur refuse l’annulation', async () => {
    simulerApi({
      'GET /operations': () => [200, { elements: [OPERATION] }],
      'GET /operations/1/dependances': () => [200, { annulable: true, effets: ['Les soldes seront recalculés.'] }],
      'POST /operations/1/annulation': () => [500, { code: 'INTERNE', message: 'Annulation refusée.' }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTransactions />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Annuler Salaire' }))
    const dialogue = within(await screen.findByRole('dialog'))
    const motif = dialogue.getByLabelText('Motif')
    await utilisateur.type(motif, 'Saisie erronée')
    await utilisateur.click(dialogue.getByRole('checkbox'))
    await utilisateur.click(dialogue.getByRole('button', { name: 'Annuler définitivement' }))
    expect(await dialogue.findByRole('alert')).toBeInTheDocument()
    expect(motif).toHaveValue('Saisie erronée')
    expect(dialogue.getByRole('checkbox')).toBeChecked()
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
    await utilisateur.click(await screen.findByRole('button', { name: 'Modifier' }))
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
    const montant = screen.getByLabelText('Montant du paiement')
    expect(montant).toHaveFocus()
    expect(screen.queryByLabelText(/Taux/)).not.toBeInTheDocument()
    await utilisateur.type(montant, '40.00')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le paiement' }))
    await vi.waitFor(() => expect(corpsPaiement).toEqual({ montant: '40.00', devise: 'USD' }))
  })

  it('affiche la trace d’annulation et masque les mutations', async () => {
    simulerApi({
      'GET /operations/1': () => [200, { operation: {
        ...OPERATION, statut: 'ANNULEE', annule_le: '2026-12-02', motif_annulation: 'Saisie en double',
      } }],
      'GET /operations/1/dependances': () => [200, { annulable: false, effets: [] }],
    })
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    expect(await screen.findByText('Saisie en double')).toBeInTheDocument()
    expect(screen.getByText('02/12/2026')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument()
  })

  it('permet une correction de description sans renvoyer le montant multidevise', async () => {
    const detail = {
      operation: DEPENSE,
      mouvements: [{ montant: DEPENSE.montant }, { montant: { montant: '15000', devise: 'CDF' } }],
    }
    const patch = vi.fn(() => [200, detail])
    simulerApi({
      'GET /operations/1': () => [200, detail],
      'GET /operations/1/dependances': () => [200, { annulable: false, effets: [] }],
      'GET /comptes/1/sources': () => [200, []],
      'PATCH /operations/1': patch,
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    await utilisateur.click(await screen.findByRole('button', { name: 'Modifier' }))
    const dialogue = within(screen.getByRole('dialog'))
    expect(dialogue.getByLabelText('Montant')).toHaveAttribute('readonly')
    const description = dialogue.getByLabelText('Description')
    await utilisateur.clear(description)
    await utilisateur.type(description, 'Achats du mois')
    await utilisateur.type(dialogue.getByLabelText('Motif de modification'), 'Libellé corrigé')
    await utilisateur.click(dialogue.getByRole('button', { name: 'Modifier' }))
    expect(patch).toHaveBeenCalledWith({ description: 'Achats du mois', motif_modification: 'Libellé corrigé' })
  })

  it('transmet la devise et le taux du remboursement reçu', async () => {
    const remboursement = vi.fn(() => [201, { id: 2 }])
    simulerApi({
      'GET /operations/1': () => [200, { operation: DEPENSE }],
      'GET /operations/1/dependances': () => [200, { annulable: true, effets: [] }],
      'GET /comptes/1/sources': () => [200, []],
      'GET /comptes': () => [200, { elements: [] }],
      'POST /depenses/1/remboursements': remboursement,
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <Routes><Route path="/transactions/:id" element={<PageDetailOperation />} /></Routes>,
      { route: '/transactions/1' },
    )
    await utilisateur.click(await screen.findByRole('button', { name: 'Enregistrer un remboursement reçu' }))
    await utilisateur.type(screen.getByLabelText('Montant reçu'), '28000')
    await utilisateur.selectOptions(screen.getByLabelText('Devise du remboursement'), 'CDF')
    await utilisateur.type(screen.getByLabelText(/Taux/), '2800')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le remboursement' }))
    await vi.waitFor(() => expect(remboursement).toHaveBeenCalledWith({
      compte_id: 1, montant: '28000', devise: 'CDF', taux: '2800', excedent: 'REFUSER',
    }))
    expect(await screen.findByRole('button', { name: 'Enregistrer un remboursement reçu' })).toHaveFocus()
  })
})
