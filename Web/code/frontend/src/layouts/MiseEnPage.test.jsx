import { StrictMode } from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Routage } from '../App.jsx'
import { CLE_SESSION } from '../services/auth.js'
import { rendreAvecFournisseurs, SESSION_OUVERTE, simulerApi } from '../test/outils.jsx'
import MiseEnPage from './MiseEnPage.jsx'

afterEach(() => vi.unstubAllGlobals())

const TABLEAU_VIDE = {
  periode: { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' },
  patrimoine: { par_devise: [] },
  revenus: { montant: '0', devise: 'USD' },
  depenses_nettes: { montant: '0', devise: 'USD' },
  solde_periode: { montant: '0', devise: 'USD' },
  epargne: { montant: '0', devise: 'USD' },
  dettes_restantes: { montant: '0', devise: 'USD' },
  creances_restantes: { montant: '0', devise: 'USD' },
  a_qualifier: 0,
  alertes_actives: [],
  budgets: [],
}

function simulerTableau(routes = {}) {
  return simulerApi({
    'GET /tableau-de-bord': () => [200, TABLEAU_VIDE],
    'GET /tableau-de-bord/repartition': () => [200, { periode: TABLEAU_VIDE.periode, lignes: [], total: { montant: '0', devise: 'USD' } }],
    'GET /tableau-de-bord/evolution': () => [200, { periode: TABLEAU_VIDE.periode, lignes: [], total: { montant: '0', devise: 'USD' } }],
    ...routes,
  })
}

describe('Mise en page', () => {
  it('regroupe les destinations et indique la page active', () => {
    rendreAvecFournisseurs(<Routage />, { route: '/comptes' })
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(nav.querySelector('.nav__lien--actif')).toHaveTextContent('Comptes')
    expect(screen.getByRole('link', { name: 'Sauvegardes' })).toBeInTheDocument()
    const menu = within(nav)
    expect(menu.getAllByRole('list').map(liste => liste.getAttribute('aria-label'))).toEqual([
      'Vue générale', 'Opérations', 'Ressources', 'Planification', 'Pilotage', 'Système',
    ])
    const liens = menu.getAllByRole('link')
    expect(new Set(liens.map(lien => lien.pathname)).size).toBe(liens.length)
    expect(menu.getByRole('link', { name: 'Tutoriel' })).toHaveAttribute('href', '/tutoriel')
    expect(menu.getByRole('link', { current: 'page' })).toHaveTextContent('Comptes')
    expect(screen.getByRole('heading', { level: 1, name: 'Comptes' })).toBeInTheDocument()
    expect(screen.getAllByText('LandelaFinance')).toHaveLength(2)
    expect(document.title).toBe('Comptes · LandelaFinance')
  })

  it('renvoie une adresse inconnue vers le tableau de bord', () => {
    simulerTableau()
    rendreAvecFournisseurs(<Routage />, { route: '/inconnue' })
    expect(screen.getByRole('heading', { level: 1, name: 'Tableau de bord' })).toBeInTheDocument()
  })

  it('propose les actions globales sans dupliquer la saisie du tableau de bord', () => {
    simulerTableau()
    rendreAvecFournisseurs(<Routage />)
    const entete = within(screen.getByRole('banner'))
    expect(entete.getByRole('link', { name: 'Centre des alertes' })).toHaveAttribute('href', '/alertes')
    expect(screen.getByRole('link', { name: 'Nouvelle opération' })).toHaveAttribute('href', '/operations/nouvelle')
  })

  it('propose un lien d’évitement vers le contenu', () => {
    simulerTableau()
    rendreAvecFournisseurs(<Routage />)
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#contenu')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenu')
  })

  it('après une navigation, met le focus sur le titre de la nouvelle page', async () => {
    rendreAvecFournisseurs(<StrictMode><Routage /></StrictMode>, { route: '/comptes' })
    expect(document.activeElement).toBe(document.body)
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    await userEvent.click(within(nav).getByRole('link', { name: 'Catégories' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Catégories' })).toHaveFocus()
  })

  it('déconnecte et oublie la session (AUT-03)', async () => {
    const api = simulerTableau({ 'POST /auth/deconnexion': () => [204, null] })
    const { client } = rendreAvecFournisseurs(<Routage />)
    client.setQueryData(CLE_SESSION, SESSION_OUVERTE)
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    await vi.waitFor(() => expect(client.getQueryData(CLE_SESSION)).toEqual({ connecte: false, acces_existant: true }))
    expect(api.mock.calls.some(([url, options]) =>
      String(url).endsWith('/auth/deconnexion') && options?.method === 'POST')).toBe(true)
  })

  it('garde la navigation quand une page plante', () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => {})
    function PageEnPanne() {
      throw new Error('panne')
    }
    rendreAvecFournisseurs(
      <Routes><Route element={<MiseEnPage />}><Route index element={<PageEnPanne />} /></Route></Routes>,
    )
    expect(screen.getByRole('heading', { name: 'Cette page n’a pas pu s’afficher' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    silence.mockRestore()
  })
})
