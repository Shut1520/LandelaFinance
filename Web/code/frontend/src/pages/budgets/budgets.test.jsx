import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageBudgets from './PageBudgets.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Budgets (BUD-01 à BUD-06)', () => {
  it('affiche le suivi et annonce une seule fois une erreur de clôture', async () => {
    const utilisateur = userEvent.setup()
    simulerApi({
      'POST /budgets/1/cloture': () => [409, { code: 'CLOTURE_REFUSEE', message: 'Clôture impossible.' }],
      'GET /comptes': () => [200, { elements: [] }],
      'GET /categories': () => [200, [{
        id: 1, nom: 'Alimentation', sens: 'DEPENSE', personnalisee: false, active: true,
      }]],
      'GET /budgets': () => [200, { elements: [{
        id: 1,
        libelle: 'Mois de décembre',
        portee: 'GLOBAL',
        devise: 'USD',
        periode_debut: '2026-12-01',
        periode_fin: '2026-12-31',
        seuil_alerte_pct: 80,
        statut: 'ACTIF',
        version: {
          numero: 1,
          montant_global: { montant: '400.00', devise: 'USD' },
          limites: [],
        },
        versions: [],
      }] }],
      'GET /budgets/1/suivi': () => [200, {
        budget_id: 1,
        depense: { montant: '350.00', devise: 'USD' },
        limite: { montant: '400.00', devise: 'USD' },
        reste: { montant: '50.00', devise: 'USD' },
        consommation_pct: '87.50',
        par_categorie: [],
        projection_fin_periode: { montant: '1080.00', devise: 'USD' },
      }],
    })
    rendreAvecFournisseurs(<PageBudgets />)

    expect(await screen.findByRole('heading', { name: 'Budgets' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Mois de décembre' })).toBeInTheDocument()
    const legende = await screen.findByText('87.50% consommé')
    expect(legende).toHaveClass('legende')
    expect(legende.closest('.lf-carte')).toBeInTheDocument()

    await utilisateur.click(screen.getByRole('button', { name: 'Clôturer' }))
    const alerte = await screen.findByRole('alert')
    expect(screen.getAllByText('Clôture impossible.')).toHaveLength(1)
    expect(alerte).toHaveTextContent('Clôture impossible.')
    expect(alerte).toHaveClass('lf-alerte')
    expect(alerte).toHaveAttribute('data-ton', 'danger')
  })
})
