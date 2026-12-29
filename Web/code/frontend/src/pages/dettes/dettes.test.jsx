import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageDettes from './PageDettes.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Dettes et créances (ENG-01 à ENG-08)', () => {
  it('affiche les dettes et permet la saisie', async () => {
    simulerApi({
      'GET /tiers': () => [200, { elements: [{ id: 1, nom: 'Marie', type_tiers: 'PERSONNE', actif: true }] }],
      'GET /comptes': () => [200, { elements: [{
        id: 1, nom: 'Caisse', type_compte: 'ESPECES', est_epargne: false, actif: true,
        devises: [{ devise: 'USD', solde: { montant: '100.00', devise: 'USD' } }],
      }] }],
      'GET /dettes': () => [200, { elements: [{
        id: 1, sens: 'DETTE',
        tiers: { id: 1, nom: 'Marie', type_tiers: 'PERSONNE', actif: true },
        initial: { montant: '50.00', devise: 'USD' },
        restant: { montant: '30.00', devise: 'USD' },
        date_engagement: '2026-12-01',
        echeance: '2027-01-01',
        statut: 'EN_COURS',
        operation_initiale_id: 10,
      }] }],
      'GET /creances': () => [200, { elements: [] }],
    })
    rendreAvecFournisseurs(<PageDettes />)

    expect(await screen.findByRole('heading', { name: 'Dettes et créances' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Marie' })).toBeInTheDocument()
    expect(screen.getByText('Nouvelle dette')).toBeInTheDocument()
  })
  it('renouvelle la clé entre deux remboursements et conserve la dette soldée dans le registre', async () => {
    const montant = valeur => ({ montant: valeur, devise: 'USD' })
    const tiers = { id: 1, nom: 'Marie', type_tiers: 'PERSONNE', actif: true }
    const compte = { id: 1, nom: 'Caisse', actif: true, devises: [{ devise: 'USD' }] }
    let restant = '30.00'
    let operation = 10
    const api = simulerApi({
      'GET /tiers': () => [200, { elements: [tiers] }],
      'GET /comptes': () => [200, { elements: [compte] }],
      'GET /dettes': () => [200, { elements: [{
        id: 2, sens: 'DETTE', tiers, initial: montant('50.00'), restant: montant(restant),
        statut: restant === '0.00' ? 'SOLDE' : 'EN_COURS', date_engagement: '2026-12-01', operation_initiale_id: 10,
      }] }],
      'POST /dettes/2/remboursements': corps => {
        restant = corps.montant === '10.00' ? '20.00' : '0.00'
        return [201, { operation: { id: ++operation } }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageDettes />)
    const carte = await screen.findByRole('article', { name: 'Marie' })
    await utilisateur.click(within(carte).getByText('Rembourser la dette', { selector: 'summary' }))
    await utilisateur.selectOptions(within(carte).getByRole('combobox', { name: 'Compte à débiter' }), '1')
    const saisie = within(carte).getByRole('textbox', { name: 'Montant du remboursement' })
    await utilisateur.type(saisie, '10.00')
    await utilisateur.click(within(carte).getByRole('button', { name: 'Enregistrer le remboursement' }))
    expect(await screen.findByRole('link', { name: 'Voir le remboursement' })).toHaveAttribute('href', '/transactions/11')
    expect(saisie).toHaveValue('')
    await utilisateur.type(saisie, '20.00')
    await utilisateur.click(within(carte).getByRole('button', { name: 'Enregistrer le remboursement' }))
    expect(await within(carte).findByText('Soldée', { selector: '.lf-badge' })).toBeInTheDocument()
    expect(within(carte).queryByText('Rembourser la dette', { selector: 'summary' })).not.toBeInTheDocument()
    expect(within(carte).getByRole('link', { name: 'Voir l’opération d’origine' })).toHaveAttribute('href', '/transactions/10')
    const requetes = api.mock.calls.filter(([url, options]) =>
      options.method === 'POST' && String(url).endsWith('/dettes/2/remboursements'))
    expect(requetes.map(([, options]) => JSON.parse(options.body))).toEqual([
      { compte_id: 1, montant: '10.00', devise: 'USD' },
      { compte_id: 1, montant: '20.00', devise: 'USD' },
    ])
    const cles = requetes.map(([, options]) => options.headers['Idempotency-Key'])
    expect(cles.every(Boolean)).toBe(true)
    expect(new Set(cles).size).toBe(2)
  })

  it('sélectionne le tiers renvoyé par le serveur sans recharger la page', async () => {
    const api = simulerApi({
      'GET /tiers': () => [200, { elements: [] }],
      'GET /comptes': () => [200, { elements: [{ id: 4, nom: 'Caisse CDF', actif: true, devises: [{ devise: 'CDF' }] }] }],
      'GET /dettes': () => [200, { elements: [] }],
      'POST /tiers': corps => [201, { ...corps, id: 7, actif: true }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageDettes />)
    await utilisateur.click(await screen.findByText('Ajouter un tiers', { selector: 'summary' }))
    await utilisateur.type(screen.getByRole('textbox', { name: 'Nom du tiers' }), 'Adèle')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer le tiers' }))
    expect(await screen.findByRole('option', { name: 'Adèle' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Tier / personne' })).toHaveValue('7')
    const post = api.mock.calls.find(([url, options]) =>
      options.method === 'POST' && String(url).endsWith('/tiers'))
    expect(JSON.parse(post[1].body)).toEqual({ nom: 'Adèle', type_tiers: 'PERSONNE' })
  })
})
