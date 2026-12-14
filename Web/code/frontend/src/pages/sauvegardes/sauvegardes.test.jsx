import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageSauvegardes from './PageSauvegardes.jsx'

afterEach(() => vi.unstubAllGlobals())

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:simule')
  URL.revokeObjectURL = vi.fn()
})

const FICHE = {
  id: 1,
  nom_fichier: 'fintrack-20261210T120000-manuelle.db',
  cree_le: '2026-12-10T12:00:00Z',
  type_sauvegarde: 'MANUELLE',
  empreinte: 'a'.repeat(64),
  version_schema: 7,
  taille_octets: 204800,
}

const JOURNAL = {
  elements: [
    {
      id: 5, sauvegarde_id: 1, sauvegarde_securite_id: 2,
      date_heure: '2026-12-10T10:00:00Z', resultat: 'REUSSIE',
    },
  ],
  curseur_suivant: null,
}

function simuler({ restaurerCorps } = {}) {
  return simulerApi({
    'GET /sauvegardes': () => [200, { elements: [FICHE], curseur_suivant: null }],
    'GET /restaurations': () => [200, JOURNAL],
    'GET /comptes': () => [200, { elements: [{ id: 1, nom: 'Portefeuille' }], curseur_suivant: null }],
    'GET /categories': () => [200, [{ id: 1, nom: 'Alimentation', sens: 'DEPENSE' }]],
    'POST /sauvegardes': () => [201, { ...FICHE, id: 2, nom_fichier: 'fintrack-20261213T120000-manuelle.db' }],
    'POST /restaurations': (corps) => {
      if (restaurerCorps) restaurerCorps.valeur = corps
      return [201, { id: 6, sauvegarde_id: 1, sauvegarde_securite_id: 3, date_heure: '2026-12-13T12:00:00Z', resultat: 'REUSSIE' }]
    },
    'GET /sauvegardes/1/fichier': () => [200, {}],
    'GET /export/transactions.csv': () => [200, {}],
    'GET /export/rapport': () => [200, {}],
  })
}

describe('Sauvegardes (SAV-01 à SAV-06, EXP-01)', () => {
  it('liste les sauvegardes et le journal des restaurations', async () => {
    simuler()
    rendreAvecFournisseurs(<PageSauvegardes />)

    expect(await screen.findByRole('heading', { name: 'Sauvegardes' })).toBeInTheDocument()
    expect(await screen.findByText(FICHE.nom_fichier)).toBeInTheDocument()
    expect(screen.getByText('Manuelle')).toBeInTheDocument()
    expect(await screen.findByText('Réussie')).toBeInTheDocument()
    expect(screen.getByText('Exporter les transactions (CSV, Excel, PDF)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Excel (XLSX)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'PDF' })).toBeInTheDocument()
  })

  it('crée une sauvegarde manuelle puis signale le fichier', async () => {
    const espion = simuler()
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSauvegardes />)
    await screen.findByText(FICHE.nom_fichier)

    await utilisateur.click(screen.getByRole('button', { name: 'Créer une sauvegarde' }))
    expect(await screen.findByText(/Sauvegarde créée : fintrack-20261213T120000-manuelle\.db/)).toBeInTheDocument()
    expect(espion.mock.calls.some(([url]) => String(url).includes('/sauvegardes'))).toBe(true)
  })

  it('restaure uniquement après confirmation explicite', async () => {
    const capture = {}
    simuler({ restaurerCorps: capture })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSauvegardes />)
    await screen.findByText(FICHE.nom_fichier)

    await utilisateur.click(screen.getAllByRole('button', { name: 'Restaurer' })[0])
    expect(await screen.findByText('Restaurer cette sauvegarde ?')).toBeInTheDocument()
    expect(capture.valeur).toBeUndefined()

    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer la restauration' }))
    expect(await screen.findByText(/Restauration terminée/)).toBeInTheDocument()
    expect(capture.valeur).toEqual({ sauvegarde_id: 1, confirmation: true })
  })

  it('télécharge une sauvegarde et exporte le CSV des transactions', async () => {
    const espion = simuler()
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSauvegardes />)
    await screen.findByText(FICHE.nom_fichier)

    await utilisateur.click(screen.getByRole('button', { name: 'Télécharger' }))
    await utilisateur.click(screen.getByRole('button', { name: 'Télécharger le CSV' }))
    const urls = espion.mock.calls.map(([url]) => String(url))
    expect(urls.some((u) => u.includes('/sauvegardes/1/fichier'))).toBe(true)
    expect(urls.some((u) => u.includes('/export/transactions.csv'))).toBe(true)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('affiche l’erreur de chargement des sauvegardes', async () => {
    simulerApi({
      'GET /sauvegardes': () => [500, { code: 'VALIDATION', message: 'Panne simulée.' }],
      'GET /restaurations': () => [200, JOURNAL],
      'GET /comptes': () => [200, { elements: [], curseur_suivant: null }],
      'GET /categories': () => [200, []],
    })
    rendreAvecFournisseurs(<PageSauvegardes />)

    expect(await screen.findByText('Panne simulée.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})
