import userEvent from '@testing-library/user-event'
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageBudgets from './PageBudgets.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Budgets (BUD-01 à BUD-06)', () => {
  it('affiche le suivi et annonce une seule fois une erreur de clôture', async () => {
    const utilisateur = userEvent.setup()
    const cloturer = vi.fn(() => [409, { code: 'CLOTURE_REFUSEE', message: 'Clôture impossible.' }])
    simulerApi({
      'POST /budgets/1/cloture': cloturer,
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
    const legende = await screen.findByText('87,50 % consommé')
    expect(legende).toHaveClass('legende')
    expect(legende.closest('.lf-carte')).toBeInTheDocument()

    await utilisateur.click(screen.getByRole('button', { name: 'Clôturer' }))
    expect(cloturer).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Clôturer « Mois de décembre » ?')
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer la clôture' }))
    const alerte = await screen.findByRole('alert')
    expect(screen.getAllByText('Clôture impossible.')).toHaveLength(1)
    expect(alerte).toHaveTextContent('Clôture impossible.')
    expect(alerte).toHaveClass('lf-alerte')
    expect(alerte).toHaveAttribute('data-ton', 'danger')
  })

  it('bloque une période inversée et accepte une période d’une seule journée', async () => {
    const utilisateur = userEvent.setup()
    const creer = vi.fn(() => [201, {}])
    simulerApi({
      'GET /categories': () => [200, []],
      'GET /budgets': () => [200, { elements: [] }],
      'POST /budgets': creer,
    })
    rendreAvecFournisseurs(<PageBudgets />)

    await utilisateur.type(screen.getByLabelText('Libellé'), 'Courses')
    await utilisateur.type(screen.getByLabelText('Montant global'), '140.00')
    fireEvent.change(screen.getByLabelText('Début de période'), { target: { value: '2026-12-01' } })
    const fin = screen.getByLabelText('Fin de période')
    fireEvent.change(fin, { target: { value: '2026-11-30' } })
    const bouton = screen.getByRole('button', { name: 'Créer le budget' })
    expect(fin).toHaveAttribute('aria-invalid', 'true')
    expect(bouton).toBeDisabled()
    fireEvent.submit(bouton.closest('form'))
    expect(creer).not.toHaveBeenCalled()

    fireEvent.change(fin, { target: { value: '2026-12-01' } })
    await utilisateur.click(bouton)
    expect(creer).toHaveBeenCalledWith({
      libelle: 'Courses', portee: 'GLOBAL', devise: 'USD', montant_global: '140.00',
      periode_debut: '2026-12-01', periode_fin: '2026-12-01',
    })
    expect(await screen.findByText('Budget créé.')).toBeVisible()
  })

  it('charge les versions à l’ouverture et les actualise après modification', async () => {
    const utilisateur = userEvent.setup()
    const v1 = {
      numero: 1, montant_global: { montant: '400.00', devise: 'USD' },
      limites: [], valide_du: '2026-12-01',
    }
    const budget = {
      id: 2, libelle: 'Charges courantes', portee: 'GLOBAL', devise: 'USD', statut: 'ACTIF',
      periode_debut: '2026-12-01', periode_fin: '2026-12-31', version: v1, versions: [],
    }
    const versions = [v1]
    const detail = vi.fn(() => [200, { ...budget, versions }])
    const modifier = vi.fn(corps => {
      versions[0] = { ...v1, valide_au: '2026-12-14' }
      const suivante = {
        ...v1, numero: 2, valide_du: '2026-12-15', motif: corps.motif,
        montant_global: { montant: corps.montant_global, devise: 'USD' },
      }
      versions.push(suivante)
      budget.version = suivante
      return [200, budget]
    })
    simulerApi({
      'GET /categories': () => [200, []],
      'GET /budgets': () => [200, { elements: [budget] }],
      'GET /budgets/2': detail,
      'GET /budgets/2/suivi': () => [200, {
        depense: { montant: '0.00', devise: 'USD' }, limite: budget.version.montant_global,
        reste: budget.version.montant_global, consommation_pct: '0.00', par_categorie: [],
      }],
      'POST /budgets/2/versions': modifier,
    })
    rendreAvecFournisseurs(<PageBudgets />)

    await screen.findByRole('heading', { name: 'Charges courantes' })
    expect(detail).not.toHaveBeenCalled()
    await utilisateur.click(screen.getByText('Historique des versions', { selector: 'summary' }))
    expect(await screen.findByRole('heading', { name: 'Version 1' })).toBeVisible()

    await utilisateur.click(screen.getByText('Modifier', { selector: 'summary' }))
    const limite = screen.getByLabelText('Nouveau montant global')
    await utilisateur.clear(limite)
    await utilisateur.type(limite, '475.00')
    await utilisateur.type(screen.getByLabelText('Motif'), 'Nouveau plafond')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer la nouvelle version' }))
    expect(modifier).toHaveBeenCalledWith({ montant_global: '475.00', motif: 'Nouveau plafond' })
    expect(await screen.findByRole('heading', { name: 'Version 2' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Version 1' })).toBeVisible()
    expect(screen.getByText('Nouveau plafond')).toBeVisible()
  })
})
