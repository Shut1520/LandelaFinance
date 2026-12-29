import { fireEvent, screen, within } from '@testing-library/react'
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

function simuler({ restaurerCorps, restaurationRefusee } = {}) {
  return simulerApi({
    'GET /sauvegardes': () => [200, { elements: [FICHE], curseur_suivant: null }],
    'GET /restaurations': () => [200, JOURNAL],
    'GET /comptes': () => [200, { elements: [{ id: 1, nom: 'Portefeuille' }], curseur_suivant: null }],
    'GET /categories': () => [200, [{ id: 1, nom: 'Alimentation', sens: 'DEPENSE' }]],
    'POST /sauvegardes': () => [201, { ...FICHE, id: 2, nom_fichier: 'fintrack-20261213T120000-manuelle.db' }],
    'POST /restaurations': (corps) => {
      if (restaurerCorps) restaurerCorps.valeur = corps
      if (restaurationRefusee) return [422, { code: 'VALIDATION', message: 'Restauration refusée.' }]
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
    expect(screen.getByRole('dialog')).toHaveTextContent(FICHE.nom_fichier)
    expect(capture.valeur).toBeUndefined()

    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer la restauration' }))
    expect(await screen.findByText(/Restauration terminée/)).toBeInTheDocument()
    expect(capture.valeur).toEqual({ sauvegarde_id: 1, confirmation: true })
  })

  it('annule sans requête et garde la cible visible en cas de refus', async () => {
    const capture = {}
    simuler({ restaurerCorps: capture, restaurationRefusee: true })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSauvegardes />)
    const declencheur = await screen.findByRole('button', { name: 'Restaurer', exact: true })

    await utilisateur.click(declencheur)
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(capture.valeur).toBeUndefined()
    expect(declencheur).toHaveFocus()

    await utilisateur.click(declencheur)
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer la restauration' }))
    const dialogue = screen.getByRole('dialog')
    expect(await within(dialogue).findByRole('alert')).toHaveTextContent('Restauration refusée.')
    expect(dialogue).toHaveTextContent(FICHE.nom_fichier)
    expect(screen.queryByText(/Restauration terminée/)).not.toBeInTheDocument()
  })

  it('bloque les trois formats si la période est inversée', async () => {
    const espion = simuler()
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageSauvegardes />)
    await screen.findByText(FICHE.nom_fichier)

    await utilisateur.selectOptions(screen.getByLabelText('Période'), 'PERSONNALISEE')
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-12-22' } })
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-12-21' } })
    expect(screen.getByLabelText('Au')).toHaveAttribute('aria-invalid', 'true')
    for (const format of ['Télécharger le CSV', 'Excel (XLSX)', 'PDF']) {
      const bouton = screen.getByRole('button', { name: format })
      expect(bouton).toBeDisabled()
      await utilisateur.click(bouton)
    }
    expect(espion.mock.calls.some(([url]) => String(url).includes('/export/'))).toBe(false)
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
