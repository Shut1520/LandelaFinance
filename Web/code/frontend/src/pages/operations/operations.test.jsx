import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageNouvelleOperation from './PageNouvelleOperation.jsx'
import PageComptes from '../comptes/PageComptes.jsx'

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

describe('Saisie des opérations (OPE-01 à OPE-04)', () => {
  it('ouvre la saisie après avoir consulté le registre des comptes', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /devises': () => [200, [{ code: 'USD', nom: 'Dollar américain', symbole: '$', decimales: 2, active: true }]],
      'GET /patrimoine': () => [200, { par_devise: [] }],
      'GET /categories': () => [200, []],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(
      <>
        <Link to="/operations/nouvelle">Saisir</Link>
        <Routes>
          <Route path="/comptes" element={<PageComptes />} />
          <Route path="/operations/nouvelle" element={<PageNouvelleOperation />} />
        </Routes>
      </>,
      { route: '/comptes' },
    )

    await screen.findAllByText(COMPTE.nom)
    await utilisateur.click(screen.getByRole('link', { name: 'Saisir' }))
    expect(await screen.findByRole('option', { name: COMPTE.nom })).toBeInTheDocument()
  })

  it('affiche les onglets et permet une saisie de dépense', async () => {
    let depenseCreée = false
    let corpsDepense
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /devises': () => [200, [{ code: 'USD', nom: 'Dollar américain', symbole: '$', decimales: 2, active: true }]],
      'GET /comptes/1/sources': () => [200, [{
        id: 8, compte_id: 1, nature_source: 'AUTRE', description: 'Solde initial',
        total: { montant: '100.00', devise: 'USD' }, restant: { montant: '100.00', devise: 'USD' },
      }]],
      'GET /categories': () => [200, [{ id: 1, nom: 'Alimentation', sens: 'DEPENSE', personnalisee: false, active: true }]],
      'POST /depenses/simulation': () => [200, { suffisant: true, repartition: [], solde_apres: { montant: '75.00', devise: 'USD' } }],
      'POST /depenses': (corps) => {
        depenseCreée = true
        corpsDepense = corps
        return [201, { operation: { id: 1, type_operation: 'DEPENSE', date_operation: '2026-12-01', montant: { montant: '25.00', devise: 'USD' }, statut: 'ACTIVE', categorie: { id: 1 }, nature: 'NECESSAIRE', cree_le: '2026-12-01T00:00:00Z' }, mouvements: [] }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouvelleOperation />)

    expect(await screen.findByRole('heading', { name: 'Nouvelle opération' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dépense' })).toHaveAttribute('aria-pressed', 'true')
    await utilisateur.selectOptions(await screen.findByLabelText('Compte'), '1')
    await utilisateur.type(screen.getByLabelText('Montant'), '25.00')
    await utilisateur.selectOptions(screen.getByLabelText('Catégorie'), '1')
    await utilisateur.type(await screen.findByLabelText('Montant affecté à Solde initial'), '25.00')
    await utilisateur.click(screen.getByRole('button', { name: 'Simuler' }))
    expect(await screen.findByText('Fonds suffisants.')).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Dépense enregistrée.')).toBeInTheDocument()
    expect(depenseCreée).toBe(true)
    expect(corpsDepense.sources).toEqual([{ source_id: 8, montant: '25.00' }])
  })

  it('affiche les formulaires revenu et transfert', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /devises': () => [200, [{ code: 'USD', nom: 'Dollar américain', symbole: '$', decimales: 2, active: true }]],
      'GET /categories': () => [200, [{ id: 12, nom: 'Salaire', sens: 'REVENU', personnalisee: false, active: true }]],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouvelleOperation />)
    await utilisateur.type(await screen.findByLabelText('Montant'), '10.00')
    await utilisateur.click(await screen.findByRole('button', { name: 'Revenu' }))
    expect(screen.getByRole('heading', { name: 'Revenu' })).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Transfert' }))
    expect(screen.getByRole('heading', { name: 'Transfert' })).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Dépense' }))
    expect(screen.getByRole('textbox', { name: 'Montant', exact: true })).toHaveValue('10.00')
  })

  it('enregistre une opération « À qualifier »', async () => {
    let corpsEnvoye
    simulerApi({
      'GET /comptes': () => [200, { elements: [COMPTE] }],
      'GET /devises': () => [200, [{ code: 'USD', nom: 'Dollar américain', symbole: '$', decimales: 2, active: true }]],
      'GET /categories': () => [200, []],
      'POST /operations/a-qualifier': (corps) => {
        corpsEnvoye = corps
        return [201, { operation: { id: 3, type_operation: 'A_QUALIFIER', date_operation: '2026-12-01', montant: { montant: '15.00', devise: 'USD' }, statut: 'ACTIVE', cree_le: '2026-12-01T00:00:00Z' }, mouvements: [] }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouvelleOperation />)
    await utilisateur.click(await screen.findByRole('button', { name: 'À qualifier' }))
    expect(screen.getByRole('heading', { name: 'À qualifier' })).toBeInTheDocument()
    const formulaire = within(screen.getByRole('form', { name: 'À qualifier' }))
    await utilisateur.selectOptions(await formulaire.findByLabelText('Compte'), '1')
    await utilisateur.selectOptions(formulaire.getByLabelText('Sens'), 'SORTIE')
    await utilisateur.type(formulaire.getByLabelText('Montant'), '15.00')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Opération « À qualifier » enregistrée.')).toBeInTheDocument()
    expect(corpsEnvoye).toEqual({ compte_id: 1, sens: 'SORTIE', montant: '15.00', devise: 'USD' })
  })

  it('simule le premier paiement dans sa devise et bloque l’enregistrement si le solde est insuffisant', async () => {
    const compte = { ...COMPTE, devises: [...COMPTE.devises, { devise: 'CDF' }] }
    const simulation = vi.fn(() => [200, { suffisant: false, solde_apres: { montant: '-100', devise: 'CDF' } }])
    const enregistrer = vi.fn(() => [201, {}])
    simulerApi({
      'GET /comptes': () => [200, { elements: [compte] }],
      'GET /devises': () => [200, [{ code: 'USD', active: true }, { code: 'CDF', active: true }]],
      'GET /categories': () => [200, [{ id: 1, nom: 'Alimentation' }]],
      'GET /comptes/1/sources': () => [200, []],
      'POST /depenses/simulation': simulation,
      'POST /depenses': enregistrer,
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouvelleOperation />)
    await utilisateur.selectOptions(await screen.findByLabelText('Compte'), '1')
    await utilisateur.type(screen.getByLabelText('Montant', { exact: true }), '20.00')
    await utilisateur.selectOptions(screen.getByLabelText('Catégorie'), '1')
    await utilisateur.click(screen.getByRole('checkbox', { name: /Régler seulement/ }))
    await utilisateur.type(screen.getByLabelText('Montant réglé maintenant'), '200')
    expect(screen.queryByLabelText(/Taux/)).not.toBeInTheDocument()
    await utilisateur.selectOptions(screen.getByLabelText('Devise du premier paiement'), 'CDF')
    expect(screen.getByLabelText(/Taux/)).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Simuler' }))
    expect(await screen.findByText('Fonds insuffisants.')).toBeInTheDocument()
    expect(simulation).toHaveBeenCalledWith({ compte_id: 1, montant: '200', devise: 'CDF' })
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    expect(enregistrer).not.toHaveBeenCalled()
  })
})
