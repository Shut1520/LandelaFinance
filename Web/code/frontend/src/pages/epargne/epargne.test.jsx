import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageEpargne from './PageEpargne.jsx'

afterEach(() => vi.unstubAllGlobals())

const objectif = {
  id: 1,
  nom: 'Voyage',
  cible: { montant: '100.00', devise: 'USD' },
  epargne: { montant: '30.00', devise: 'USD' },
  progression_pct: '30.00',
  date_limite: '2027-06-01',
  description: 'Tour en famille',
  compte_epargne_id: 2,
  statut: 'EN_COURS',
  projection: {
    montant_mensuel_requis: { montant: '10.00', devise: 'USD' },
    date_atteinte_estimee: '2027-03-01',
  },
  historique: [],
}

const comptes = [
  {
    id: 1, nom: 'Disponible', type_compte: 'ESPECES', est_epargne: false, actif: true,
    devises: [{ devise: 'USD', solde: { montant: '100.00', devise: 'USD' }, solde_initial: { montant: '100.00', devise: 'USD' } }],
  },
  {
    id: 2, nom: 'Coffre', type_compte: 'EPARGNE', est_epargne: true, actif: true,
    devises: [{ devise: 'USD', solde: { montant: '30.00', devise: 'USD' }, solde_initial: { montant: '0.00', devise: 'USD' } }],
  },
]

describe('Épargne (EPA-01 à EPA-08)', () => {
  it('affiche la synthèse, les objectifs et permet une contribution', async () => {
    const api = simulerApi({
      'GET /epargne/synthese': () => [200, {
        fonds_disponibles: [{ montant: '100.00', devise: 'USD' }],
        par_devise: [{ montant: '30.00', devise: 'USD' }],
        par_objectif: [{ objectif_id: 1, nom: 'Voyage', montant: { montant: '30.00', devise: 'USD' }, statut: 'EN_COURS' }],
        epargne_libre: [{ montant: '0.00', devise: 'USD' }],
      }],
      'GET /comptes': () => [200, { elements: comptes }],
      'GET /objectifs-epargne': () => [200, { elements: [objectif], curseur_suivant: null }],
      'POST /objectifs-epargne/1/contributions': () => [201, { operation: { type_operation: 'TRANSFERT' } }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageEpargne />)

    expect(await screen.findByRole('heading', { name: 'Épargne' })).toBeInTheDocument()
    expect(await screen.findByText('Voyage')).toBeInTheDocument()
    expect(screen.getByText('Fonds disponibles')).toBeInTheDocument()
    expect(screen.getByText('Épargne totale')).toBeInTheDocument()

    const carte = (await screen.findByText('Voyage')).closest('article')
    const resumeContribution = within(carte).getByText('Contribuer', { selector: 'summary' })
    await utilisateur.click(resumeContribution)
    const action = resumeContribution.closest('details')
    await utilisateur.type(within(action).getByLabelText('Montant de la contribution'), '10.00')
    await utilisateur.click(within(carte).getByRole('button', { name: 'Contribuer' }))
    expect(await screen.findByText('Contribution enregistrée.')).toBeInTheDocument()
    expect(api.mock.calls.some(([url, options]) =>
      options?.method === 'POST' && String(url).includes('/contributions'))).toBe(true)
  })
  it('charge les comptes paginés et garde la progression exacte d’un objectif dépassé', async () => {
    let pages = 0
    const api = simulerApi({
      'GET /epargne/synthese': () => [200, { fonds_disponibles: [], par_devise: [], epargne_libre: [] }],
      'GET /comptes': () => ++pages === 1
        ? [200, { elements: [comptes[0]], curseur_suivant: 'apres-courant' }]
        : [200, { elements: [comptes[1]] }],
      'GET /objectifs-epargne': () => [200, { elements: [{
        ...objectif, statut: 'ATTEINT', epargne: { montant: '125.00', devise: 'USD' }, progression_pct: '125.00',
      }] }],
    })
    rendreAvecFournisseurs(<PageEpargne />)

    expect(await screen.findByRole('option', { name: 'Coffre' })).toBeInTheDocument()
    const consultations = api.mock.calls.map(([url]) => new URL(url)).filter(url => url.pathname.endsWith('/comptes'))
    expect(consultations.map(url => url.searchParams.get('curseur'))).toEqual([null, 'apres-courant'])

    const carte = await screen.findByRole('article', { name: 'Voyage' })
    expect(within(carte).getByRole('progressbar')).toHaveAttribute('value', '100')
    expect(within(carte).getByText('125,00 % de la cible · Objectif dépassé')).toBeInTheDocument()
    expect(within(carte).queryByText('Modifier', { selector: 'summary' })).not.toBeInTheDocument()
    expect(within(carte).getByText('Retirer', { selector: 'summary' })).toBeInTheDocument()
  })
})
