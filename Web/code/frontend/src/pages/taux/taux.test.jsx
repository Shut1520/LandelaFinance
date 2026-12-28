import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageTaux from './PageTaux.jsx'

afterEach(() => vi.unstubAllGlobals())

const COURANT = {
  id: 3, devise_base: 'USD', devise_cible: 'CDF', taux: '2800.0000', ancien_taux: '2750.0000',
  fixe_le: '2026-10-12T08:00:00Z', motif: 'taux du marché de la semaine',
}
const HISTORIQUE = {
  elements: [
    COURANT,
    { id: 1, devise_base: 'USD', devise_cible: 'CDF', taux: '2700.0000', fixe_le: '2026-09-01T08:00:00Z' },
  ],
}
const NON_INITIALISE = [409, { code: 'TAUX_NON_INITIALISE', message: 'Aucun taux.', details: {} }]
const appels = (espion, methode, fin) => espion.mock.calls.map(([u, o]) => [new URL(u), o])
  .filter(([u, o]) => (o?.method ?? 'GET') === methode && u.pathname.endsWith(fin))

describe('Taux de change (FXR-01 à FXR-04)', () => {
  it('affiche le taux courant et l’historique de l’année', async () => {
    const api = simulerApi({ 'GET /taux-change/courant': () => [200, COURANT], 'GET /taux-change': () => [200, HISTORIQUE] })
    rendreAvecFournisseurs(<PageTaux />)
    expect((await screen.findByText(/^1 USD =/)).textContent).toBe('1 USD = 2\u00A0800 CDF')
    expect(screen.getByText(/Fixé par vous le 12\/10\/2026, motif : « taux du marché de la semaine »/)).toBeInTheDocument()
    const lignes = within(await screen.findByRole('list')).getAllByRole('listitem')
    expect(lignes.map((l) => l.textContent)).toEqual([
      '12/10/20262\u00A0750 → 2\u00A0800taux du marché de la semaine',
      '01/09/2026Départ à 2\u00A0700Initialisation',
    ])
    expect(appels(api, 'GET', '/taux-change')[0][0].searchParams.get('periode')).toBe('ANNEE')
    expect(document.title).toBe('Taux de change · LandelaFinance')
  })

  it('sans taux : invite à fixer le taux de départ, sans motif ni confirmation', async () => {
    let fixe = false
    const api = simulerApi({
      'GET /taux-change/courant': () => (fixe ? [200, { ...COURANT, ancien_taux: undefined, motif: undefined }] : NON_INITIALISE),
      'GET /taux-change': () => [200, { elements: [] }],
      'POST /taux-change': () => { fixe = true; return [201, COURANT] },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    expect(await screen.findByText(/Aucun taux n’est encore fixé/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Montant')).toBeDisabled()
    await utilisateur.type(screen.getByLabelText('Nouveau taux (CDF pour 1 USD)'), '2700,5')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le taux' }))
    expect(await screen.findByText(/^1 USD =/)).toBeInTheDocument()
    const [[, envoi]] = appels(api, 'POST', '/taux-change')
    expect(JSON.parse(envoi.body)).toEqual({ taux: '2700.5' })
    expect(envoi.headers['Idempotency-Key']).toBeTruthy()
  })

  it('exige le motif puis demande confirmation en montrant l’ancien et le nouveau taux', async () => {
    const api = simulerApi({
      'GET /taux-change/courant': () => [200, COURANT],
      'GET /taux-change': () => [200, HISTORIQUE],
      'POST /taux-change': (c) => [201, { ...COURANT, id: 4, taux: '2850.0000', ancien_taux: '2800.0000', motif: c.motif }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.type(await screen.findByLabelText('Nouveau taux (CDF pour 1 USD)'), '2850')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le taux' }))
    expect(await screen.findByText(/Le motif est obligatoire/)).toHaveClass('champ__erreur')
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull()
    expect(screen.getByLabelText('Motif du changement')).toHaveFocus()
    await utilisateur.type(screen.getByLabelText('Motif du changement'), 'Hausse du marché')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le taux' }))
    const boite = await screen.findByRole('dialog', { hidden: true })
    expect(boite.textContent).toContain('1 USD = 2\u00A0800 CDF → 2\u00A0850 CDF')
    expect(boite).toHaveTextContent('Motif du changement · Hausse du marché')
    expect(appels(api, 'POST', '/taux-change')).toHaveLength(0)
    await utilisateur.click(within(boite).getByRole('button', { name: 'Remplacer le taux', hidden: true }))
    expect(await screen.findByText('Taux enregistré.')).toBeInTheDocument()
    expect(JSON.parse(appels(api, 'POST', '/taux-change')[0][1].body)).toEqual({ taux: '2850', motif: 'Hausse du marché' })
    expect(screen.getByLabelText('Nouveau taux (CDF pour 1 USD)')).toHaveValue('')
    // Le message ne survit pas à une nouvelle saisie.
    await utilisateur.type(screen.getByLabelText('Nouveau taux (CDF pour 1 USD)'), '2')
    expect(screen.queryByText('Taux enregistré.')).toBeNull()
  })

  it('place le refus MOTIF_REQUIS du serveur sous le motif', async () => {
    simulerApi({
      'GET /taux-change/courant': () => [200, COURANT],
      'GET /taux-change': () => [200, HISTORIQUE],
      'POST /taux-change': () => [422, { code: 'MOTIF_REQUIS', message: 'Motif requis.', details: { champ: 'motif' } }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.type(await screen.findByLabelText('Nouveau taux (CDF pour 1 USD)'), '2850')
    await utilisateur.type(screen.getByLabelText('Motif du changement'), 'x')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le taux' }))
    await utilisateur.click(within(await screen.findByRole('dialog', { hidden: true })).getByRole('button', { name: 'Remplacer le taux', hidden: true }))
    expect(await screen.findByText(/Le motif est obligatoire/)).toHaveClass('champ__erreur')
  })

  it('simule une conversion au taux courant, sans rien enregistrer', async () => {
    const api = simulerApi({
      'GET /taux-change/courant': () => [200, COURANT],
      'GET /taux-change': () => [200, HISTORIQUE],
      'POST /conversions/simulation': (c) => [200, {
        source: { montant: c.montant, devise: c.devise_source },
        cible: c.devise_cible === 'CDF' ? { montant: '280000', devise: 'CDF' } : { montant: '0.50', devise: 'USD' },
        taux: '2800.0000', origine_taux: 'COURANT', taux_change_id: 3,
      }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.type(await screen.findByLabelText('Montant'), '100,00')
    expect(await screen.findByText('280\u00A0000', { normalizer: (s) => s })).toBeInTheDocument()
    expect(screen.getByText(/Au taux de 2\u00A0800, arrondi à l’unité\. Simple calcul : rien n’est enregistré\./, { normalizer: (s) => s })).toBeInTheDocument()
    expect(JSON.parse(appels(api, 'POST', '/simulation').at(-1)[1].body)).toEqual({ montant: '100.00', devise_source: 'USD', devise_cible: 'CDF' })
    await utilisateur.selectOptions(screen.getByLabelText('Vers'), 'USD')
    expect(screen.getByLabelText('De')).toHaveValue('CDF')
    expect(screen.getByLabelText('Montant')).toHaveValue('')
    // Le résultat de l'ancien montant disparaît, et rien n'est recalculé avec lui dans l'autre sens.
    expect(screen.queryByText(/Simple calcul/)).toBeNull()
    expect(appels(api, 'POST', '/simulation').map(([, o]) => JSON.parse(o.body).devise_source)).not.toContain('CDF')
    await utilisateur.type(screen.getByLabelText('Montant'), '1400')
    expect(await screen.findByText(/arrondi au centime/)).toBeInTheDocument()
  })
})

describe('Revue : saisie et historique', () => {
  it('place le focus sur le taux manquant', async () => {
    simulerApi({ 'GET /taux-change/courant': () => [200, COURANT], 'GET /taux-change': () => [200, HISTORIQUE] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.type(await screen.findByLabelText('Motif du changement'), 'Marché')
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le taux' }))
    expect(await screen.findByText('Indiquez un taux strictement positif.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nouveau taux (CDF pour 1 USD)')).toHaveFocus()
  })

  it('ne lance qu’un calcul quand la saisie se pose', async () => {
    const api = simulerApi({
      'GET /taux-change/courant': () => [200, COURANT],
      'GET /taux-change': () => [200, HISTORIQUE],
      'POST /conversions/simulation': (c) => [200, { source: { montant: c.montant, devise: 'USD' }, cible: { montant: '2800', devise: 'CDF' }, taux: '2800.0000', origine_taux: 'COURANT', taux_change_id: 3 }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.type(await screen.findByLabelText('Montant'), '1234')
    expect(await screen.findByText(/Simple calcul/)).toBeInTheDocument()
    expect(appels(api, 'POST', '/simulation').map(([, o]) => JSON.parse(o.body).montant)).toEqual(['1234'])
    fireEvent.change(screen.getByLabelText('Montant'), { target: { value: '12345' } })
    expect(screen.queryByText(/Simple calcul/)).toBeNull()
    expect(screen.getByText('Calcul de l’estimation…')).toBeInTheDocument()
  })

  it('demande les deux dates d’une période choisie', async () => {
    simulerApi({ 'GET /taux-change/courant': () => [200, COURANT], 'GET /taux-change': () => [200, HISTORIQUE] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageTaux />)
    await utilisateur.selectOptions(await screen.findByLabelText('Période'), 'PERSONNALISEE')
    expect(screen.getByText('Choisissez les deux dates de la période.')).toBeInTheDocument()
  })
})
