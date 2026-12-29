import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import { bornesDuMois, periodeEquivalentePrecedente } from '../../utils/periodes.js'
import PageHabitudes from './PageHabitudes.jsx'

afterEach(() => vi.unstubAllGlobals())

const PERIODE = { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' }
const M = (montant) => ({ montant, devise: 'USD' })

const HABITUDES = {
  periode: PERIODE,
  seuil_utilise: M('5.00'),
  regle_significativite: 'Cumul significatif : au moins 3 petites dépenses et au moins 5 % des dépenses nettes de la période.',
  total_depenses: M('1000.00'),
  nombre_petites_depenses: 40,
  total_petites_depenses: M('72.00'),
  cumul_significatif: true,
  petites_depenses: [
    {
      categorie_id: 1, categorie: 'Alimentation', nombre: 40,
      montant_total: M('72.00'), pourcentage_total: '7.20', significatif: true,
    },
  ],
  depenses_repetitives: [
    {
      categorie_id: 1, categorie: 'Alimentation', description: 'cafe du matin', nombre: 4,
      montant_total: M('8.00'), montant_moyen: M('2.00'), ecart_moyen_jours: '7.0',
      premiere_date: '2026-12-02', derniere_date: '2026-12-23',
    },
  ],
  non_converties: 0,
  constats: [
    {
      code: 'PETITES_DEPENSES', libelle: 'Petites dépenses',
      justification: '40 dépenses d’au plus 5.00 USD totalisent 72.00 USD (7.20 % des dépenses nettes de la période).',
      montant: M('72.00'), pourcentage: '7.20',
    },
  ],
}

const LIGNE_ALIMENTATION = {
  categorie_id: 1, libelle: 'Alimentation',
  montant_a: M('100.00'), montant_b: M('150.00'),
  variation: M('50.00'), variation_pct: '50.00',
  classe: 'HAUSSE', classement: 1, plus_forte_hausse: true,
  depassement: {
    budget_id: 1, budget_libelle: 'Budget alimentation', categorie_id: 1, categorie: 'Alimentation',
    limite: M('120.00'), depense: M('150.00'), depassement: M('30.00'), recurrent: true,
  },
}

const COMPARAISON = {
  periode_a: { periode: 'PERSONNALISEE', debut: '2026-11-01', fin: '2026-11-30' },
  periode_b: { periode: 'PERSONNALISEE', debut: '2026-12-01', fin: '2026-12-31' },
  groupe: 'CATEGORIE',
  lignes: [LIGNE_ALIMENTATION],
  total_a: M('150.00'), total_b: M('190.00'), variation: M('40.00'), variation_pct: '26.67',
  plus_forte_hausse: LIGNE_ALIMENTATION,
  nombre_en_hausse: 1,
  ventilation: {
    depenses_reelles: M('190.00'), depenses_planifiees: M('140.00'),
    depenses_non_planifiees: M('25.00'), depenses_previsionnelles: M('420.00'),
    indicateur_non_planifiees_calcule: true,
    justification: 'Une dépense est planifiée si elle est liée à une prévision ou budgétée.',
  },
  depassements: [LIGNE_ALIMENTATION.depassement],
  constats: [
    {
      code: 'PLUS_FORTE_HAUSSE', libelle: 'Plus forte hausse — Alimentation',
      justification: 'Alimentation passe de 100.00 USD à 150.00 USD, soit 50.00 USD de plus (50.00 %).',
      montant: M('50.00'), pourcentage: '50.00',
    },
  ],
}

function simuler(habitudes = HABITUDES, comparaison = COMPARAISON) {
  return simulerApi({
    'GET /analyses/habitudes': () => [200, habitudes],
    'GET /analyses/comparaison': () => [200, comparaison],
  })
}

describe('Habitudes et comparaison (ANA-02, ANA-03)', () => {
  it('affiche le cumul significatif, les répétitives et les constats', async () => {
    simuler()
    rendreAvecFournisseurs(<PageHabitudes />)

    expect(await screen.findByRole('heading', { name: 'Petites dépenses et dépenses répétitives' })).toBeInTheDocument()
    expect(await screen.findByText('Cumul des petites dépenses')).toBeInTheDocument()
    expect(screen.getAllByText('Cumul significatif').length).toBeGreaterThan(0)
    expect(screen.getByText('cafe du matin')).toBeInTheDocument()
    expect(screen.getByText('7,20 %')).toBeInTheDocument()
    expect(screen.getByText(/40 dépenses d’au plus/)).toBeInTheDocument()
  })

  it('signale un seuil invalide sans interroger le serveur', async () => {
    simuler()
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageHabitudes />)
    await screen.findByText('Cumul des petites dépenses')

    await utilisateur.type(screen.getByLabelText(/Seuil d’une petite dépense/), 'abc')
    expect(screen.getByText('Indiquez un montant décimal positif, par exemple 5.00.')).toBeInTheDocument()
  })

  it('affiche la ventilation, les dépassements et la plus forte hausse', async () => {
    simuler()
    rendreAvecFournisseurs(<PageHabitudes />)

    expect(await screen.findByRole('heading', { name: 'Comparer deux périodes' })).toBeInTheDocument()
    expect(await screen.findByText('Réelles, planifiées, non planifiées, prévisionnelles')).toBeInTheDocument()
    expect(screen.getByText('Dont non planifiées')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Dépassements de budget sur la période' })).toBeInTheDocument()
    expect(screen.getAllByText(/Plus forte hausse/).length).toBeGreaterThan(0)
    expect(screen.getByText('Budget alimentation')).toBeInTheDocument()
  })

  it('propose la période équivalente modifiable (EF-AN-006)', async () => {
    const espion = simuler()
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageHabitudes />)
    await screen.findByRole('table', { name: 'Comparaison des périodes' })

    await utilisateur.click(screen.getByRole('button', { name: 'Proposer la période équivalente' }))
    const courante = bornesDuMois('')
    const equivalente = periodeEquivalentePrecedente(courante.debut, courante.fin)
    const dernierAppel = String(espion.mock.calls.at(-1)[0])
    expect(dernierAppel).toContain(`debut_a=${equivalente.debut}`)
    expect(dernierAppel).toContain(`fin_a=${equivalente.fin}`)
  })

  it('signale les dépenses non converties et les erreurs avec réessai', async () => {
    simuler({ ...HABITUDES, non_converties: 2, cumul_significatif: null, total_depenses: null, petites_depenses: [] })
    rendreAvecFournisseurs(<PageHabitudes />)

    expect(await screen.findByText(/2 dépenses non converties/)).toBeInTheDocument()
    expect(screen.getByText('Aucune petite dépense identifiée parmi les dépenses converties.')).toBeInTheDocument()
  })

  it('affiche l’erreur de chargement des habitudes', async () => {
    simulerApi({
      'GET /analyses/habitudes': () => [500, { code: 'INTERNE', message: 'Panne simulée.' }],
      'GET /analyses/comparaison': () => [200, COMPARAISON],
    })
    rendreAvecFournisseurs(<PageHabitudes />)

    expect(await screen.findByText('Une erreur inattendue est survenue. Réessayez.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })

  it('applique le seuil avec une virgule uniquement à la validation des filtres', async () => {
    const espion = simuler()
    rendreAvecFournisseurs(<PageHabitudes />)
    await screen.findByText('Seuil appliqué')
    const appelsHabitudes = () => espion.mock.calls.map(([url]) => new URL(url))
      .filter(url => url.pathname.endsWith('/analyses/habitudes'))
    expect(appelsHabitudes()).toHaveLength(1)

    fireEvent.change(screen.getByLabelText('Seuil d’une petite dépense'), { target: { value: '7,25' } })
    expect(appelsHabitudes()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer les filtres' }))
    await waitFor(() => expect(appelsHabitudes()).toHaveLength(2))
    expect(appelsHabitudes().at(-1).searchParams.get('seuil_petite_depense')).toBe('7.25')
  })

  it('bloque une période inversée sans masquer les habitudes', async () => {
    const espion = simuler()
    rendreAvecFournisseurs(<PageHabitudes />)
    await screen.findByRole('table', { name: 'Comparaison des périodes' })
    await screen.findByText('Seuil appliqué')
    const appelsComparaison = () => espion.mock.calls.map(([url]) => new URL(url))
      .filter(url => url.pathname.endsWith('/analyses/comparaison'))
    const avant = appelsComparaison().length
    const fin = screen.getByLabelText('Référence — fin')
    fireEvent.change(fin, { target: { value: '2000-01-01' } })

    expect(fin).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByRole('table', { name: 'Comparaison des périodes' })).not.toBeInTheDocument()
    expect(screen.getByText('Seuil appliqué')).toBeVisible()
    expect(appelsComparaison()).toHaveLength(avant)

    const debut = screen.getByLabelText('Référence — début').value
    fireEvent.change(fin, { target: { value: debut } })
    await waitFor(() => expect(appelsComparaison()).toHaveLength(avant + 1))
    expect(appelsComparaison().at(-1).searchParams.get('fin_a')).toBe(debut)
  })
})
