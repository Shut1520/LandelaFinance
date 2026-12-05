import { afterEach, describe, expect, it, vi } from 'vitest'
import { appelerApi, ErreurApi } from './api.js'

function reponse(statut, corps) {
  return Promise.resolve({ ok: statut < 400, status: statut, json: () => Promise.resolve(corps) })
}

afterEach(() => vi.unstubAllGlobals())

describe('appelerApi', () => {
  it('envoie le JSON, le cookie et les paramètres', async () => {
    const fetch = vi.fn(() => reponse(201, { id: 1 }))
    vi.stubGlobal('fetch', fetch)
    const r = await appelerApi('/comptes', { methode: 'POST', corps: { nom: 'Cash' }, parametres: { limite: 50, vide: '' } })
    expect(r).toEqual({ id: 1 })
    const [url, options] = fetch.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/v1\/comptes\?limite=50$/)
    expect(options.credentials).toBe('same-origin')
    expect(options.body).toBe('{"nom":"Cash"}')
    expect(options.headers['Idempotency-Key']).toBeUndefined()
  })

  it('ajoute une clé d\u2019idempotence sur une création idempotente', async () => {
    const fetch = vi.fn(() => reponse(201, {}))
    vi.stubGlobal('fetch', fetch)
    await appelerApi('/depenses', { methode: 'POST', corps: {}, idempotent: true, cleIdempotence: 'cle-1' })
    expect(fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('cle-1')
  })

  it('transforme une erreur métier en ErreurApi', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reponse(422, { code: 'VALIDATION', message: 'Invalide', details: { champs: [{ champ: 'montant', type: 'x' }] } })))
    const erreur = await appelerApi('/depenses', { methode: 'POST', corps: {} }).catch((e) => e)
    expect(erreur).toBeInstanceOf(ErreurApi)
    expect(erreur.code).toBe('VALIDATION')
    expect(erreur.statut).toBe(422)
    expect(erreur.champs).toEqual({ montant: 'Valeur invalide.' })
  })

  it('traduit les types de validation connus et lit aussi details.champ', () => {
    const liste = new ErreurApi({ code: 'VALIDATION', message: 'Invalide', details: { champs: [{ champ: 'nom', type: 'missing' }] } }, 422)
    expect(liste.champs).toEqual({ nom: 'Champ obligatoire.' })
    const unique = new ErreurApi({ code: 'VALIDATION', message: 'Devise inconnue ou inactive.', details: { champ: 'valeur' } }, 422)
    expect(unique.champs).toEqual({ valeur: 'Devise inconnue ou inactive.' })
    const sansDetails = new ErreurApi({ code: 'INTERNE', message: 'x', details: null }, 500)
    expect(sansDetails.details).toEqual({})
    expect(sansDetails.champs).toEqual({})
  })

  it('refuse un succès dont le corps n’est pas du JSON (page de repli)', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('<!doctype')) })))
    const erreur = await appelerApi('/auth/session').catch((e) => e)
    expect(erreur).toBeInstanceOf(ErreurApi)
    expect(erreur.code).toBe('INTERNE')
  })

  it('remplace une réponse d’erreur illisible par une erreur interne', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new SyntaxError('x')) })))
    const erreur = await appelerApi('/comptes').catch((e) => e)
    expect(erreur.code).toBe('INTERNE')
    expect(erreur.statut).toBe(502)
  })

  it('signale un serveur injoignable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    const erreur = await appelerApi('/comptes').catch((e) => e)
    expect(erreur.code).toBe('RESEAU')
  })
})
