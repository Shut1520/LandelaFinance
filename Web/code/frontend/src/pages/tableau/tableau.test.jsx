import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageTableauDeBord from './PageTableauDeBord.jsx'

afterEach(() => vi.unstubAllGlobals())

const SYNTHESE = {
  periode: { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' },
  patrimoine: {
    par_devise: [{ montant: '315.00', devise: 'USD' }],
    total_reference: { montant: '315.00', devise: 'USD' },
  },
  fonds_disponibles: [{ montant: '215.00', devise: 'USD' }],
  soldes_epargne: [{ montant: '100.00', devise: 'USD' }],
  revenus: { montant: '250.00', devise: 'USD' },
  depenses_nettes: { montant: '35.00', devise: 'USD' },
  solde_periode: { montant: '215.00', devise: 'USD' },
  epargne: { montant: '0', devise: 'USD' },
  dettes_restantes: { montant: '0', devise: 'USD' },
  creances_restantes: { montant: '0', devise: 'USD' },
  a_qualifier: 0,
  alertes_actives: [],
  budgets: [],
}

describe('Tableau de bord (TDB-01 à TDB-03)', () => {
  it('affiche la synthèse, la répartition et l’évolution', async () => {
    simulerApi({
      'GET /tableau-de-bord': () => [200, SYNTHESE],
      'GET /tableau-de-bord/repartition': () => [200, {
        periode: SYNTHESE.periode,
        lignes: [{ categorie_id: 1, categorie: 'Alimentation', montant: { montant: '35.00', devise: 'USD' } }],
        total: { montant: '35.00', devise: 'USD' },
      }],
      'GET /tableau-de-bord/evolution': () => [200, {
        periode: SYNTHESE.periode,
        lignes: [{ periode: '2026-12', revenus: { montant: '250.00', devise: 'USD' }, depenses: { montant: '35.00', devise: 'USD' }, montant: { montant: '215.00', devise: 'USD' } }],
        total: { montant: '215.00', devise: 'USD' },
      }],
    })
    rendreAvecFournisseurs(<PageTableauDeBord />)
    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeInTheDocument()
    expect(await screen.findByText('Dépenses nettes')).toBeInTheDocument()
    expect(await screen.findByText('Épargne nette de la période')).toBeInTheDocument()
    expect(await screen.findByText('Fonds disponibles')).toBeInTheDocument()
    expect(await screen.findByText('Épargne actuelle')).toBeInTheDocument()
    expect(await screen.findByText('Alimentation')).toBeInTheDocument()
    expect(screen.getByText('Évolution')).toBeInTheDocument()
  })

  it('demande les dates avant de charger une période personnalisée', async () => {
    simulerApi({
      'GET /tableau-de-bord': () => [200, SYNTHESE],
      'GET /tableau-de-bord/repartition': () => [200, { periode: SYNTHESE.periode, lignes: [], total: { montant: '0', devise: 'USD' } }],
      'GET /tableau-de-bord/evolution': () => [200, { periode: SYNTHESE.periode, lignes: [], total: { montant: '0', devise: 'USD' } }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTableauDeBord />)
    await utilisateur.selectOptions(await screen.findByLabelText('Période'), 'PERSONNALISEE')
    expect(screen.getByText('Choisissez les deux dates de la période.')).toBeInTheDocument()
  })

  it('signale les conversions indisponibles sans afficher de faux zéro', async () => {
    simulerApi({
      'GET /tableau-de-bord': () => [200, {
        ...SYNTHESE,
        patrimoine: { par_devise: [{ montant: '100', devise: 'CDF' }], total_reference: null },
        revenus: null,
        depenses_nettes: null,
        solde_periode: null,
      }],
      'GET /tableau-de-bord/repartition': () => [200, {
        periode: SYNTHESE.periode,
        lignes: [],
        total: null,
      }],
      'GET /tableau-de-bord/evolution': () => [200, {
        periode: SYNTHESE.periode,
        lignes: [{ periode: '2026-12', revenus: null, depenses: null, montant: null }],
        total: null,
      }],
    })
    rendreAvecFournisseurs(<PageTableauDeBord />)

    expect(await screen.findByText(
      'Certains totaux sont indisponibles : un taux de change USD/CDF est requis.',
    )).toHaveAttribute('role', 'status')
    expect(screen.getAllByText('Taux manquant')).toHaveLength(5)
  })
})
