import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import { moisCourant } from '../../utils/periodes.js'
import PageRapportMensuel from './PageRapportMensuel.jsx'
import PageSyntheseAnnuelle from './PageSyntheseAnnuelle.jsx'

afterEach(() => vi.unstubAllGlobals())

const M = (montant) => ({ montant, devise: 'USD' })

const COMPARAISON_TOTAUX = {
  periode_a: { periode: 'PERSONNALISEE', debut: '2026-11-01', fin: '2026-11-30' },
  periode_b: { periode: 'PERSONNALISEE', debut: '2026-12-01', fin: '2026-12-31' },
  revenus_a: M('800.00'), revenus_b: M('1000.00'),
  variation_revenus: M('200.00'), variation_revenus_pct: '25.00',
  depenses_a: M('240.00'), depenses_b: M('300.00'),
  variation_depenses: M('60.00'), variation_depenses_pct: '25.00',
  epargne_a: M('0.00'), epargne_b: M('100.00'),
  variation_epargne: M('100.00'), variation_epargne_pct: null,
  lignes: [
    {
      categorie_id: 1, libelle: 'Alimentation',
      montant_a: M('240.00'), montant_b: M('200.00'),
      variation: M('-40.00'), variation_pct: '-16.67',
      classe: 'BAISSE', classement: 1, plus_forte_hausse: false, depassement: null,
    },
  ],
  constats: [],
}

const BILAN = {
  mois: '2026-12',
  periode: { periode: 'MOIS', debut: '2026-12-01', fin: '2026-12-31' },
  revenus: M('1000.00'), depenses: M('300.00'), epargne: M('100.00'), solde: M('700.00'),
  taux_epargne: '10.00',
  depenses_par_categorie: [
    { groupe: 'CATEGORIE', libelle: 'Alimentation', pourcentage: '66.67', categorie_id: 1, categorie: 'Alimentation', montant: M('200.00') },
    { groupe: 'CATEGORIE', libelle: 'Transport', pourcentage: '33.33', categorie_id: 2, categorie: 'Transport', montant: M('100.00') },
  ],
  depenses_par_nature: [
    { groupe: 'NATURE', libelle: 'NECESSAIRE', pourcentage: '100.00', categorie: 'NECESSAIRE', montant: M('300.00') },
  ],
  budgets: [
    {
      budget_id: 1, libelle: 'Alimentation mensuelle', portee: 'PAR_CATEGORIE', devise: 'USD',
      periode_debut: '2026-12-01', periode_fin: '2026-12-31',
      limite: M('200.00'), depense: M('250.00'), reste: M('0.00'),
      consommation_pct: '125.00', depassement: M('50.00'),
      par_categorie: [
        {
          categorie_id: 1, categorie: 'Alimentation',
          limite: M('200.00'), depense: M('250.00'), reste: M('0.00'),
          consommation_pct: '125.00', depassement: M('50.00'),
        },
      ],
    },
  ],
  depassements: [
    {
      budget_id: 1, budget_libelle: 'Alimentation mensuelle', categorie_id: 1, categorie: 'Alimentation',
      limite: M('200.00'), depense: M('250.00'), depassement: M('50.00'), recurrent: false,
    },
  ],
  comparaison: COMPARAISON_TOTAUX,
  constats: [
    {
      code: 'TAUX_EPARGNE', libelle: 'Taux d’épargne',
      justification: 'L’épargne nette de 100.00 USD représente 10.00 % des revenus du mois (1000.00 USD).',
      montant: null, pourcentage: '10.00',
    },
  ],
}

function moisSynthese(numero, revenus, depenses, epargne) {
  const solde = Number(revenus) - Number(depenses)
  return {
    mois: `2026-${String(numero).padStart(2, '0')}`,
    revenus: M(revenus), depenses: M(depenses), epargne: M(epargne),
    solde: M(solde.toFixed(2)),
    taux_epargne: Number(revenus) > 0 ? ((Number(epargne) / Number(revenus)) * 100).toFixed(2) : null,
  }
}

const SYNTHESE = {
  annee: 2026,
  periode: { periode: 'ANNEE', debut: '2026-01-01', fin: '2026-12-31' },
  mois: [
    moisSynthese(1, '600.00', '120.00', '60.00'),
    moisSynthese(2, '600.00', '180.00', '0.00'),
    ...Array.from({ length: 10 }, (_v, i) => moisSynthese(i + 3, '0.00', '0.00', '0.00')),
  ],
  totaux: {
    revenus: M('1200.00'), depenses: M('300.00'), epargne: M('60.00'),
    solde: M('900.00'), taux_epargne: '5.00',
  },
  depenses_par_categorie: [
    { groupe: 'CATEGORIE', libelle: 'Alimentation', pourcentage: '100.00', categorie_id: 1, categorie: 'Alimentation', montant: M('300.00') },
  ],
  depenses_par_nature: [
    { groupe: 'NATURE', libelle: 'NECESSAIRE', pourcentage: '100.00', categorie: 'NECESSAIRE', montant: M('300.00') },
  ],
  comparaison: {
    ...COMPARAISON_TOTAUX,
    periode_a: { periode: 'PERSONNALISEE', debut: '2025-01-01', fin: '2025-12-31' },
    periode_b: { periode: 'PERSONNALISEE', debut: '2026-01-01', fin: '2026-12-31' },
    revenus_a: M('0.00'),
    variation_revenus_pct: null,
  },
  constats: [],
}

describe('Bilan mensuel (RAP-01)', () => {
  it('affiche totaux, répartitions, budgets et comparaison', async () => {
    simulerApi({ 'GET /rapports/mensuel': () => [200, BILAN] })
    rendreAvecFournisseurs(<PageRapportMensuel />)

    expect(await screen.findByRole('heading', { name: 'Bilan mensuel' })).toBeInTheDocument()
    expect(await screen.findByText('66,67 %')).toBeInTheDocument()
    expect(screen.getByText('33,33 %')).toBeInTheDocument()
    expect(screen.getByText('Nécessaire')).toBeInTheDocument()
    expect(screen.getByText('Alimentation mensuelle')).toBeInTheDocument()
    expect(screen.getAllByText('Dépassements').length).toBeGreaterThan(0)
    expect(screen.getByText(/10\.00 % des revenus du mois/)).toBeInTheDocument()
    expect(screen.getByText('Comparaison avec le mois précédent')).toBeInTheDocument()
  })

  it('recharge le bilan pour le mois choisi', async () => {
    const espion = simulerApi({ 'GET /rapports/mensuel': () => [200, BILAN] })
    rendreAvecFournisseurs(<PageRapportMensuel />)
    await screen.findByText('66,67 %')

    fireEvent.change(screen.getByLabelText('Mois'), { target: { value: '2026-11' } })
    expect(String(espion.mock.calls.at(-1)[0])).toContain('mois=2026-11')
    expect(moisCourant()).toMatch(/^[0-9]{4}-[0-9]{2}$/)
  })

  it('affiche l’erreur avec réessai', async () => {
    simulerApi({ 'GET /rapports/mensuel': () => [500, { code: 'INTERNE', message: 'Panne simulée.' }] })
    rendreAvecFournisseurs(<PageRapportMensuel />)

    expect(await screen.findByText('Une erreur inattendue est survenue. Réessayez.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})

describe('Synthèse annuelle (RAP-02)', () => {
  it('affiche les douze mois, les totaux et la répartition annuelle', async () => {
    simulerApi({ 'GET /rapports/annuel': () => [200, SYNTHESE] })
    rendreAvecFournisseurs(<PageSyntheseAnnuelle />)
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '2026' } })

    expect(await screen.findByRole('heading', { name: 'Synthèse annuelle' })).toBeInTheDocument()
    expect(await screen.findByText('Janvier 2026')).toBeInTheDocument()
    expect(screen.getByText('Décembre 2026')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Résumé de l’année 2026' })).toBeInTheDocument()
    expect(screen.getAllByRole('rowheader', { name: / 2026$/ })).toHaveLength(12)
    expect(screen.getByRole('row', { name: /^Revenus.*Base nulle$/ })).toBeVisible()
    expect(screen.getByRole('table', { name: 'Dépenses annuelles par catégorie' })).toBeVisible()
    expect(screen.getByText('Comparaison avec l’année précédente')).toBeInTheDocument()
  })

  it('recharge la synthèse pour l’année choisie', async () => {
    const espion = simulerApi({ 'GET /rapports/annuel': () => [200, SYNTHESE] })
    rendreAvecFournisseurs(<PageSyntheseAnnuelle />)
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '2026' } })
    await screen.findByText('Janvier 2026')

    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '2025' } })
    expect(String(espion.mock.calls.at(-1)[0])).toContain('annee=2025')
    expect(screen.queryByText('Janvier 2026')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exporter en PDF' })).toBeDisabled()

    const nombreDeRequetes = espion.mock.calls.length
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '10000' } })
    expect(screen.getByLabelText('Année')).toHaveAttribute('aria-invalid', 'true')
    expect(espion).toHaveBeenCalledTimes(nombreDeRequetes)
  })
})

describe('Export Excel/PDF des rapports (EXP-02)', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:simule')
    URL.revokeObjectURL = vi.fn()
  })

  it('télécharge le bilan mensuel en PDF aux paramètres du bilan affiché', async () => {
    const espion = simulerApi({
      'GET /rapports/mensuel': () => [200, BILAN],
      'GET /export/rapport': () => [200, {}],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageRapportMensuel />)
    await screen.findByText('66,67 %')

    fireEvent.change(screen.getByLabelText('Mois'), { target: { value: BILAN.mois } })
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Exporter en PDF' })).toBeEnabled())
    await utilisateur.click(screen.getByRole('button', { name: 'Exporter en PDF' }))
    await vi.waitFor(() => {
      const urls = espion.mock.calls.map(([url]) => String(url))
      expect(urls.some((u) => u.includes('/export/rapport') && u.includes('rapport=MENSUEL') && u.includes('format=PDF') && u.includes('mois=2026-12'))).toBe(true)
    })
    expect(await screen.findByText('Export PDF transmis au navigateur.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('télécharge la synthèse annuelle en Excel', async () => {
    const espion = simulerApi({
      'GET /rapports/annuel': () => [200, SYNTHESE],
      'GET /export/rapport': () => [200, {}],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSyntheseAnnuelle />)
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '2026' } })
    await screen.findByText('Janvier 2026')

    await utilisateur.click(screen.getByRole('button', { name: 'Exporter en Excel (XLSX)' }))
    await vi.waitFor(() => {
      const urls = espion.mock.calls.map(([url]) => String(url))
      expect(urls.some((u) => u.includes('/export/rapport') && u.includes('rapport=ANNUEL') && u.includes('format=XLSX') && u.includes('annee=2026'))).toBe(true)
    })
    expect(await screen.findByText('Export XLSX transmis au navigateur.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
