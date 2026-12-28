// Prévisions et récurrences (PRV-01 à PRV-11).
import { appelerApi } from './api.js'

export const CLES_PREVISIONS = {
  racine: ['previsions'],
  listes: ['previsions', 'liste'],
  liste: (etat, du, au) => ['previsions', 'liste', etat, du, au],
  detail: (id) => ['previsions', 'detail', id],
  occurrences: (du, au) => ['previsions', 'occurrences', du, au],
}

export const listerPrevisions = ({ etat, du, au, limite = 200, curseur } = {}) =>
  appelerApi('/previsions', { parametres: { etat, du, au, limite, curseur } })
export const lirePrevision = (id) => appelerApi(`/previsions/${id}`)
export const creerPrevision = (corps, cleIdempotence) =>
  appelerApi('/previsions', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const modifierPrevision = (id, corps) =>
  appelerApi(`/previsions/${id}`, { methode: 'PATCH', corps })
export const reporterPrevision = (id, corps) =>
  appelerApi(`/previsions/${id}/report`, { methode: 'POST', corps })
export const suspendrePrevision = (id) =>
  appelerApi(`/previsions/${id}/suspension`, { methode: 'POST' })
export const reprendrePrevision = (id) =>
  appelerApi(`/previsions/${id}/reprise`, { methode: 'POST' })
export const annulerPrevision = (id, corps) =>
  appelerApi(`/previsions/${id}/annulation`, { methode: 'POST', corps })
export const realiserPrevision = (id, corps, cleIdempotence) =>
  appelerApi(`/previsions/${id}/realisation`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const occurrencesPrevisions = (du, au) =>
  appelerApi('/previsions/occurrences', { parametres: { du, au } })
export const mettreAJourEtatsPrevisions = () =>
  appelerApi('/previsions/mise-a-jour-etats', { methode: 'POST' })
