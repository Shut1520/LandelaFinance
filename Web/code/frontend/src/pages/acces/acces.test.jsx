import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, SESSION_FERMEE, SESSION_OUVERTE, simulerApi } from '../../test/outils.jsx'
import GardeSession from './GardeSession.jsx'

afterEach(() => vi.unstubAllGlobals())

const APPLICATION = <p>Application ouverte</p>
const rendre = () => rendreAvecFournisseurs(<GardeSession>{APPLICATION}</GardeSession>)

describe('Garde de session', () => {
  it('affiche l’application quand la session est ouverte', async () => {
    simulerApi({ 'GET /auth/session': () => [200, SESSION_OUVERTE] })
    rendre()
    expect(await screen.findByText('Application ouverte')).toBeInTheDocument()
  })

  it('signale un serveur injoignable et permet de réessayer', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    rendre()
    expect(await screen.findByRole('alert')).toHaveTextContent('ne répond pas')
    expect(screen.getByRole('heading', { name: 'Vérification de la session impossible' })).toHaveFocus()
    expect(screen.queryByText('Application ouverte')).not.toBeInTheDocument()
    simulerApi({ 'GET /auth/session': () => [200, SESSION_OUVERTE] })
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Application ouverte')).toBeInTheDocument()
  })
})

describe('Premier lancement (AUT-01)', () => {
  it('crée l’accès, montre le code une fois et n’entre qu’après « J’ai noté ce code »', async () => {
    const api = simulerApi({
      'GET /auth/session': () => [200, { connecte: false, acces_existant: false }],
      'POST /auth/acces': () => [201, { ...SESSION_OUVERTE, code_recuperation: 'K7QD-92LM-X4RT-B8WE' }],
    })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'emmanuel')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'motdepasse-solide')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse-solide')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer l’accès' }))

    expect(await screen.findByText('K7QD-92LM-X4RT-B8WE')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Votre code de récupération' })).toHaveFocus()
    expect(screen.queryByLabelText('Nom d’utilisateur')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Mot de passe', { exact: true })).not.toBeInTheDocument()
    expect(screen.queryByText('Application ouverte')).not.toBeInTheDocument()
    const envoi = api.mock.calls.find(([, o]) => o?.method === 'POST')
    expect(JSON.parse(envoi[1].body)).toEqual({ nom_utilisateur: 'emmanuel', mot_de_passe: 'motdepasse-solide' })
    const continuer = screen.getByRole('button', { name: 'Continuer vers LandelaFinance' })
    expect(continuer).toBeDisabled()
    await utilisateur.click(screen.getByLabelText('J’ai noté ce code'))
    await utilisateur.click(continuer)
    expect(await screen.findByText('Application ouverte')).toBeInTheDocument()
    expect(screen.queryByText('K7QD-92LM-X4RT-B8WE')).not.toBeInTheDocument()
  })

  it('refuse un mot de passe trop court ou une confirmation différente sans appeler le serveur', async () => {
    const api = simulerApi({ 'GET /auth/session': () => [200, { connecte: false, acces_existant: false }] })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'emmanuel')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'court')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'autre')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer l’accès' }))
    expect(await screen.findByText('10 caractères minimum.', { selector: '.champ__erreur' })).toBeInTheDocument()
    expect(screen.getByText('Les deux mots de passe diffèrent.')).toBeInTheDocument()
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true')
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('revalide la confirmation quand le mot de passe change', async () => {
    simulerApi({ 'GET /auth/session': () => [200, { connecte: false, acces_existant: false }] })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'emmanuel')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'motdepasse-solid')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse-solide')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer l’accès' }))
    expect(await screen.findByText('Les deux mots de passe diffèrent.')).toBeInTheDocument()
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'e')
    await vi.waitFor(() => expect(screen.queryByText('Les deux mots de passe diffèrent.')).not.toBeInTheDocument())
  })

  it('passe à la connexion si l’accès existe déjà', async () => {
    let existe = false
    simulerApi({
      'GET /auth/session': () => [200, { connecte: false, acces_existant: existe }],
      'POST /auth/acces': () => { existe = true; return [409, { code: 'ACCES_EXISTANT', message: 'Un accès existe déjà.', details: {} }] },
    })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'emmanuel')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'motdepasse-solide')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse-solide')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer l’accès' }))
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
  })

  it('affiche sous le champ l’erreur de validation du serveur', async () => {
    simulerApi({
      'GET /auth/session': () => [200, { connecte: false, acces_existant: false }],
      'POST /auth/acces': () => [422, { code: 'VALIDATION', message: 'Le nom d’utilisateur est obligatoire (100 caractères au plus).', details: { champ: 'nom_utilisateur' } }],
    })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'x')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'motdepasse-solide')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse-solide')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer l’accès' }))
    expect(await screen.findByText(/nom d’utilisateur est obligatoire/)).toHaveClass('champ__erreur')
  })
})

describe('Connexion (AUT-02)', () => {
  async function seConnecter(reponse) {
    const api = simulerApi({ 'GET /auth/session': () => [200, SESSION_FERMEE], 'POST /auth/connexion': reponse })
    const utilisateur = userEvent.setup()
    rendre()
    const nom = await screen.findByLabelText('Nom d’utilisateur')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(nom).toHaveAttribute('aria-required', 'true')
    await utilisateur.type(nom, 'emmanuel')
    await utilisateur.type(screen.getByLabelText('Mot de passe'), 'motdepasse-solide')
    await utilisateur.click(screen.getByRole('button', { name: 'Se connecter' }))
    return api
  }

  it('ouvre l’application après une connexion réussie', async () => {
    await seConnecter(() => [200, SESSION_OUVERTE])
    expect(await screen.findByText('Application ouverte')).toBeInTheDocument()
  })

  it('attend la réponse du serveur et ignore plusieurs soumissions au clavier', async () => {
    const utilisateur = userEvent.setup()
    const attente = Promise.withResolvers()
    const api = simulerApi({ 'GET /auth/session': () => [200, SESSION_FERMEE], 'POST /auth/connexion': () => [200, SESSION_OUVERTE] })
    vi.stubGlobal('fetch', (url, options) => {
      const reponse = api(url, options)
      return options?.method === 'POST' ? attente.promise.then(() => reponse) : reponse
    })
    rendre()
    await utilisateur.type(await screen.findByLabelText('Nom d’utilisateur'), 'emmanuel')
    const motDePasse = screen.getByLabelText('Mot de passe')
    await utilisateur.type(motDePasse, 'motdepasse-solide')
    try {
      await utilisateur.keyboard('{Enter}{Enter}')
      expect(await screen.findByText('Connexion en cours…')).toBeVisible()
      expect(screen.getByRole('button', { name: 'Se connecter' })).toHaveAttribute('aria-disabled', 'true')
      expect(motDePasse).toHaveFocus()
      expect(screen.queryByText('Application ouverte')).not.toBeInTheDocument()
      expect(api.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1)
    } finally {
      attente.resolve()
    }
    expect(await screen.findByText('Application ouverte')).toBeInTheDocument()
  })

  it('permet le retour depuis la récupération sans changer de route', async () => {
    simulerApi({ 'GET /auth/session': () => [200, SESSION_FERMEE] })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.click(await screen.findByRole('button', { name: 'Mot de passe oublié ?' }))
    expect(screen.getByRole('heading', { name: 'Retrouver l’accès' })).toHaveFocus()
    await utilisateur.click(screen.getByRole('button', { name: 'Retour à la connexion' }))
    expect(screen.getByRole('heading', { name: 'Connexion' })).toHaveFocus()
    expect(screen.getByLabelText('Mot de passe')).toHaveValue('')
  })

  it('n’affiche l’erreur qu’après un échec', async () => {
    await seConnecter(() => [401, { code: 'IDENTIFIANTS_INVALIDES', message: 'Identifiants incorrects.', details: {} }])
    expect(await screen.findByRole('alert')).toHaveTextContent('Identifiants incorrects.')
  })

  it('indique le délai imposé après des échecs répétés', async () => {
    await seConnecter(() => [429, { code: 'DELAI_IMPOSE', message: 'Trop d’essais.', details: { attente_secondes: 30 } }])
    expect(await screen.findByRole('alert')).toHaveTextContent('Réessayez dans 30 secondes.')
  })
})

describe('Récupération (AUT-06)', () => {
  it('change le mot de passe, montre le nouveau code puis revient à la connexion', async () => {
    const api = simulerApi({
      'GET /auth/session': () => [200, SESSION_FERMEE],
      'POST /auth/recuperation': () => [200, { nouveau_code_recuperation: 'NVCD-QX4R-TB8W-E7QD' }],
    })
    const utilisateur = userEvent.setup()
    rendre()
    await utilisateur.click(await screen.findByRole('button', { name: /Mot de passe oublié/ }))
    await utilisateur.type(screen.getByLabelText('Code de récupération'), 'k7qd 92lm x4rt b8we')
    await utilisateur.type(screen.getByLabelText('Nouveau mot de passe'), 'nouveau-secret-1')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'nouveau-secret-1')
    await utilisateur.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))

    expect(await screen.findByText('NVCD-QX4R-TB8W-E7QD')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Votre code de récupération' })).toHaveFocus()
    expect(screen.queryByLabelText('Code de récupération')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nouveau mot de passe')).not.toBeInTheDocument()
    expect(screen.queryByText('Application ouverte')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retour à la connexion' })).toBeDisabled()
    const envoi = api.mock.calls.find(([, o]) => o?.method === 'POST')
    expect(JSON.parse(envoi[1].body)).toEqual({ code_recuperation: 'k7qd 92lm x4rt b8we', nouveau_mot_de_passe: 'nouveau-secret-1' })
    await utilisateur.click(screen.getByLabelText('J’ai noté ce code'))
    await utilisateur.click(screen.getByRole('button', { name: 'Retour à la connexion' }))
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Se connecter' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Connexion' })).toHaveFocus()
    expect(screen.getByLabelText('Mot de passe')).toHaveValue('')
    expect(screen.queryByText('NVCD-QX4R-TB8W-E7QD')).not.toBeInTheDocument()
  })

  it('garde le nouveau code affiché malgré un rafraîchissement de session en échec', async () => {
    let serveurJoignable = true
    simulerApi({
      'GET /auth/session': () => (serveurJoignable ? [200, SESSION_FERMEE] : [500, { code: 'INTERNE', message: 'x', details: {} }]),
      'POST /auth/recuperation': () => [200, { nouveau_code_recuperation: 'NVCD-QX4R-TB8W-E7QD' }],
    })
    const utilisateur = userEvent.setup()
    const { client } = rendre()
    await utilisateur.click(await screen.findByRole('button', { name: /Mot de passe oublié/ }))
    await utilisateur.type(screen.getByLabelText('Code de récupération'), 'K7QD-92LM-X4RT-B8WE')
    await utilisateur.type(screen.getByLabelText('Nouveau mot de passe'), 'nouveau-secret-1')
    await utilisateur.type(screen.getByLabelText('Confirmer le mot de passe'), 'nouveau-secret-1')
    await utilisateur.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))
    await utilisateur.click(await screen.findByLabelText('J’ai noté ce code'))
    serveurJoignable = false
    await client.refetchQueries({ queryKey: ['session'] })
    await vi.waitFor(() => expect(client.getQueryState(['session']).status).toBe('error'))
    await expect(screen.findByRole('alert', {}, { timeout: 300 })).rejects.toThrow()
    expect(screen.getByText('NVCD-QX4R-TB8W-E7QD')).toBeInTheDocument()
    expect(screen.getByLabelText('J’ai noté ce code')).toBeChecked()
    expect(client.getMutationCache().getAll()).toHaveLength(0)
  })
})

describe('Rafraîchissement de session en échec dans l’application', () => {
  it('laisse l’application affichée', async () => {
    let serveurJoignable = true
    simulerApi({ 'GET /auth/session': () => (serveurJoignable ? [200, SESSION_OUVERTE] : [500, { code: 'INTERNE', message: 'x', details: {} }]) })
    const { client } = rendre()
    await screen.findByText('Application ouverte')
    serveurJoignable = false
    await client.refetchQueries({ queryKey: ['session'] })
    await vi.waitFor(() => expect(client.getQueryState(['session']).status).toBe('error'))
    await expect(screen.findByRole('alert', {}, { timeout: 300 })).rejects.toThrow()
    expect(screen.getByText('Application ouverte')).toBeInTheDocument()
  })
})
