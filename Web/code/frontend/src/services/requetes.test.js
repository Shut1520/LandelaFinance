import { describe, expect, it } from 'vitest'
import { ErreurApi } from './api.js'
import { CLE_SESSION } from './auth.js'
import { creerClientRequetes } from './requetes.js'

describe('Client de requêtes', () => {
  it('ramène à la connexion quand une requête signale une session terminée', async () => {
    const client = creerClientRequetes()
    client.setQueryData(CLE_SESSION, { connecte: true, acces_existant: true })
    await client.fetchQuery({
      queryKey: ['comptes'],
      queryFn: () => Promise.reject(new ErreurApi({ code: 'NON_AUTHENTIFIE', message: 'x' }, 401)),
    }).catch(() => {})
    expect(client.getQueryData(CLE_SESSION)).toEqual({ connecte: false, acces_existant: true })
  })

  it('fait de même pour une mutation, et oublie les autres données', async () => {
    const client = creerClientRequetes()
    client.setQueryData(CLE_SESSION, { connecte: true, acces_existant: true })
    client.setQueryData(['comptes'], [{ id: 1 }])
    const mutation = client.getMutationCache().build(client, {
      mutationFn: () => Promise.reject(new ErreurApi({ code: 'NON_AUTHENTIFIE', message: 'x' }, 401)),
    })
    await mutation.execute().catch(() => {})
    expect(client.getQueryData(CLE_SESSION).connecte).toBe(false)
    expect(client.getQueryData(['comptes'])).toBeUndefined()
  })

  it('ne touche pas la session pour une autre erreur', async () => {
    const client = creerClientRequetes()
    client.setQueryData(CLE_SESSION, { connecte: true, acces_existant: true })
    await client.fetchQuery({
      queryKey: ['comptes'],
      queryFn: () => Promise.reject(new ErreurApi({ code: 'VALIDATION', message: 'x' }, 422)),
    }).catch(() => {})
    expect(client.getQueryData(CLE_SESSION).connecte).toBe(true)
  })
})
