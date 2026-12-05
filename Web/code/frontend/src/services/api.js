// Client de l'API FinTrack (architecture §7) : un seul point d'appel au serveur.
// Les erreurs arrivent au format { code, message, details } et deviennent des ErreurApi.

import { MESSAGES_CHAMP, MESSAGES_ERREUR } from '../utils/libelles.js'

export const PREFIXE_API = '/api/v1'

export class ErreurApi extends Error {
  constructor({ code, message, details }, statut) {
    super(message)
    this.name = 'ErreurApi'
    this.code = code
    this.details = details ?? {}
    this.statut = statut
  }

  /**
   * Erreurs à afficher près des champs : { champ: texte }.
   * Deux formes possibles : une liste details.champs (validation du corps)
   * ou un seul details.champ, dont le message de l'erreur est alors le texte.
   */
  get champs() {
    if (Array.isArray(this.details.champs)) {
      return Object.fromEntries(this.details.champs.map((c) => [c.champ, MESSAGES_CHAMP[c.type] ?? MESSAGES_CHAMP.defaut]))
    }
    return this.details.champ ? { [this.details.champ]: this.message } : {}
  }
}

export function nouvelleCleIdempotence() {
  return crypto.randomUUID()
}

/**
 * Appelle l'API. Options : methode, corps (objet JSON), parametres (requête), idempotent.
 * Une création « idempotente » envoie un Idempotency-Key ; le passer explicitement
 * permet de réutiliser la même clé lors d'une relance.
 */
export async function appelerApi(chemin, { methode = 'GET', corps, parametres, idempotent = false, cleIdempotence } = {}) {
  const url = new URL(PREFIXE_API + chemin, window.location.origin)
  for (const [cle, valeur] of Object.entries(parametres ?? {})) {
    if (valeur !== undefined && valeur !== null && valeur !== '') url.searchParams.set(cle, valeur)
  }
  const entetes = { Accept: 'application/json' }
  if (corps !== undefined) entetes['Content-Type'] = 'application/json'
  if (idempotent) entetes['Idempotency-Key'] = cleIdempotence ?? nouvelleCleIdempotence()

  let reponse
  try {
    reponse = await fetch(url, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : JSON.stringify(corps),
      credentials: 'same-origin',
    })
  } catch {
    throw new ErreurApi({ code: 'RESEAU', message: MESSAGES_ERREUR.RESEAU }, 0)
  }

  if (reponse.status === 204) return null
  const contenu = await reponse.json().catch(() => undefined)
  if (!reponse.ok) {
    const erreur = contenu && contenu.code ? contenu : { code: 'INTERNE', message: MESSAGES_ERREUR.INTERNE }
    throw new ErreurApi(erreur, reponse.status)
  }
  // Un succès sans JSON lisible (page HTML de repli, proxy mal réglé) n'est pas une réponse de l'API.
  if (contenu === undefined || contenu === null) {
    throw new ErreurApi({ code: 'INTERNE', message: MESSAGES_ERREUR.INTERNE }, reponse.status)
  }
  return contenu
}
