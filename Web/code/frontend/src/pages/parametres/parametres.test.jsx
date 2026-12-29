import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import { useSession } from '../../hooks/useSession.js'
import Theme from '../../styles/themes/Theme.jsx'
import PageParametres from './PageParametres.jsx'

function PageAvecSession() {
  useSession()
  return <PageParametres />
}

afterEach(() => vi.unstubAllGlobals())

const PARAMETRES = [
  { cle: 'seuil_alerte_budget_pct', valeur: '80', description: 'Seuil', modifie_le: '2026-12-01T10:00:00Z' },
  { cle: 'devise_reference', valeur: 'USD', description: 'Devise', modifie_le: '2026-12-01T10:00:00Z' },
  { cle: 'inactivite_minutes', valeur: '15', description: 'Inactivité', modifie_le: '2026-12-01T10:00:00Z' },
  { cle: 'periode_defaut', valeur: 'MOIS_COURANT', description: 'Période', modifie_le: '2026-12-01T10:00:00Z' },
]

const NOTIFS_DEFAUT = {
  canal: null, actif: false, destination: null, envoi_actif: false, dernieres_notifications: [],
}

/** Toutes les simulations de cette page incluent la lecture des notifications externes (ALE-04). */
function simulerAvecNotifications(routes = {}) {
  return simulerApi({ 'GET /notifications-externes': () => [200, NOTIFS_DEFAUT], ...routes })
}

describe('Paramètres (PAR-01, PAR-02)', () => {
  it('liste les paramètres dans l’ordre prévu, avec des libellés lisibles', async () => {
    simulerAvecNotifications({ 'GET /parametres': () => [200, PARAMETRES] })
    rendreAvecFournisseurs(<PageParametres />)
    const devise = await screen.findByLabelText('Devise de référence')
    expect(devise).toHaveValue('USD')
    expect(screen.getByLabelText('Période du tableau de bord')).toHaveDisplayValue('Mois en cours')
    const libelles = screen.getAllByText(/Devise de référence|Fermeture de session|Seuil d’alerte/, { selector: 'label' })
    expect(libelles.map((l) => l.textContent)).toEqual([
      'Devise de référence', 'Fermeture de session après inactivité (minutes)', 'Seuil d’alerte des budgets (%)',
    ])
    expect(document.title).toBe('Paramètres · LandelaFinance')
  })

  it('enregistre une modification et l’annonce', async () => {
    const api = simulerAvecNotifications({
      'GET /parametres': () => [200, PARAMETRES],
      'PUT /parametres/inactivite_minutes': (corps) => [200, { ...PARAMETRES[2], valeur: corps.valeur }],
      'GET /auth/session': () => [200, { connecte: true, acces_existant: true }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageAvecSession />)
    const champ = await screen.findByLabelText('Fermeture de session après inactivité (minutes)')
    const bouton = within(champ.closest('form')).getByRole('button', { name: 'Enregistrer' })
    expect(bouton).toBeDisabled()
    await utilisateur.clear(champ)
    await utilisateur.type(champ, '30')
    await utilisateur.click(bouton)
    expect(await screen.findByText('Enregistré.')).toBeInTheDocument()
    const envoi = api.mock.calls.find(([, o]) => o?.method === 'PUT')
    expect(JSON.parse(envoi[1].body)).toEqual({ valeur: '30' })
    expect(champ).toHaveValue(30)
    expect(bouton).toBeDisabled()
    // La durée d'inactivité change l'échéance de la session : elle est relue (2e appel).
    const appelsSession = () => api.mock.calls.filter(([u]) => String(u).endsWith('/auth/session')).length
    await vi.waitFor(() => expect(appelsSession()).toBe(2))
  })

  it('reprend une valeur changée ailleurs sur le serveur', async () => {
    simulerAvecNotifications({ 'GET /parametres': () => [200, PARAMETRES] })
    const { client } = rendreAvecFournisseurs(<PageParametres />)
    const champ = await screen.findByLabelText('Seuil d’alerte des budgets (%)')
    client.setQueryData(['parametres'], PARAMETRES.map((p) => (p.cle === 'seuil_alerte_budget_pct' ? { ...p, valeur: '90' } : p)))
    await vi.waitFor(() => expect(champ).toHaveValue(90))
    expect(within(champ.closest('form')).getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })

  it('rejette une valeur hors borne sans appeler le serveur', async () => {
    const api = simulerAvecNotifications({ 'GET /parametres': () => [200, PARAMETRES] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageParametres />)
    const champ = await screen.findByLabelText('Seuil d’alerte des budgets (%)')
    await utilisateur.clear(champ)
    await utilisateur.type(champ, '150')
    await utilisateur.click(within(champ.closest('form')).getByRole('button', { name: 'Enregistrer' }))
    expect(champ).toHaveAttribute('aria-invalid', 'true')
    expect(api.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false)
  })

  it('mémorise le thème dans le navigateur sans enregistrement métier', async () => {
    const cleTheme = 'landelafinance.theme'
    const themeAvant = localStorage.getItem(cleTheme)
    const attributAvant = document.documentElement.getAttribute('data-theme')
    try {
      localStorage.removeItem(cleTheme)
      const api = simulerAvecNotifications({ 'GET /parametres': () => [200, PARAMETRES] })
      const utilisateur = userEvent.setup()
      const premier = rendreAvecFournisseurs(<Theme><PageParametres /></Theme>)
      await utilisateur.selectOptions(screen.getByLabelText('Thème de l’interface'), 'dark')
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
      expect(api.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false)
      premier.unmount()
      rendreAvecFournisseurs(<Theme><PageParametres /></Theme>)
      expect(screen.getByLabelText('Thème de l’interface')).toHaveValue('dark')
    } finally {
      if (themeAvant === null) localStorage.removeItem(cleTheme)
      else localStorage.setItem(cleTheme, themeAvant)
      if (attributAvant === null) document.documentElement.removeAttribute('data-theme')
      else document.documentElement.setAttribute('data-theme', attributAvant)
    }
  })

  it('montre le refus du serveur sous le champ', async () => {
    simulerAvecNotifications({
      'GET /parametres': () => [200, PARAMETRES],
      'PUT /parametres/seuil_alerte_budget_pct': () => [422, { code: 'VALIDATION', message: 'Valeur attendue : un entier entre 1 et 100.', details: { champ: 'valeur' } }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageParametres />)
    const champ = await screen.findByLabelText('Seuil d’alerte des budgets (%)')
    await utilisateur.clear(champ)
    await utilisateur.type(champ, '90')
    await utilisateur.click(within(champ.closest('form')).getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Valeur attendue : un entier entre 1 et 100.')).toHaveClass('champ__erreur')
    expect(champ).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Mot de passe (AUT-05)', () => {
  async function changer(reponse) {
    simulerAvecNotifications({ 'GET /parametres': () => [200, []], 'POST /auth/mot-de-passe': reponse })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageParametres />)
    await utilisateur.type(screen.getByLabelText('Mot de passe actuel'), 'ancien-secret-1')
    await utilisateur.type(screen.getByLabelText('Nouveau mot de passe'), 'nouveau-secret-1')
    await utilisateur.type(screen.getByLabelText('Confirmer le nouveau mot de passe'), 'nouveau-secret-1')
    await utilisateur.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))
  }

  it('confirme le changement et vide le formulaire', async () => {
    await changer(() => [204, null])
    expect(await screen.findByText(/Les autres sessions ont été fermées/)).toBeInTheDocument()
    expect(screen.getByLabelText('Mot de passe actuel')).toHaveValue('')
  })

  it('signale un mot de passe actuel incorrect sous ce champ', async () => {
    await changer(() => [401, { code: 'IDENTIFIANTS_INVALIDES', message: 'Identifiants incorrects.', details: {} }])
    expect(await screen.findByText('Mot de passe actuel incorrect.')).toHaveClass('champ__erreur')
  })
})

describe('Notifications externes (ALE-04, ALE-05)', () => {
  it('affiche l’état désactivé par défaut et le journal des tentatives', async () => {
    simulerAvecNotifications({
      'GET /parametres': () => [200, []],
      'GET /notifications-externes': () => [200, {
        canal: 'EMAIL', actif: true, destination: 'emma@exemple.test', envoi_actif: false,
        dernieres_notifications: [{
          id: 3, alerte_id: 7, canal: 'EMAIL', destination: 'emma@exemple.test',
          statut: 'NON_ENVOYEE', raison: 'Envoi externe non configuré dans cette installation.',
          cree_le: '2026-12-08T12:00:00Z',
        }],
      }],
    })
    rendreAvecFournisseurs(<PageParametres />)

    expect(await screen.findByRole('heading', { name: 'Notifications externes' })).toBeInTheDocument()
    expect(await screen.findByRole('checkbox')).toBeChecked()
    expect(screen.getByLabelText('Destination')).toHaveValue('emma@exemple.test')
    expect(await screen.findByText(/Non envoyée/)).toBeInTheDocument()
  })

  it('enregistre une configuration active et l’annonce', async () => {
    let corpsEnvoye
    simulerAvecNotifications({
      'GET /parametres': () => [200, []],
      'PUT /notifications-externes': (corps) => {
        corpsEnvoye = corps
        return [200, { canal: corps.canal, actif: corps.actif, destination: corps.destination, envoi_actif: false, dernieres_notifications: [] }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageParametres />)
    await screen.findByRole('heading', { name: 'Notifications externes' })

    await utilisateur.click(await screen.findByRole('checkbox'))
    await utilisateur.selectOptions(screen.getByLabelText('Canal'), 'EMAIL')
    await utilisateur.type(screen.getByLabelText('Destination'), 'emma@exemple.test')
    const forme = screen.getByLabelText('Destination').closest('form')
    await utilisateur.click(within(forme).getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Configuration enregistrée.')).toBeInTheDocument()
    expect(corpsEnvoye).toEqual({ actif: true, canal: 'EMAIL', destination: 'emma@exemple.test' })
  })

  it('bloque la soumission et indique la destination requise sous le champ', async () => {
    const api = simulerAvecNotifications({ 'GET /parametres': () => [200, []] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageParametres />)
    await screen.findByRole('heading', { name: 'Notifications externes' })

    await utilisateur.click(await screen.findByRole('checkbox'))
    await utilisateur.selectOptions(screen.getByLabelText('Canal'), 'EMAIL')
    const forme = screen.getByLabelText('Destination').closest('form')
    await utilisateur.click(within(forme).getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/La destination est requise/)).toHaveClass('champ__erreur')
    expect(screen.getByLabelText('Destination')).toHaveAttribute('aria-invalid', 'true')
    expect(api.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false)
  })
})
