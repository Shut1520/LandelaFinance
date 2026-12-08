// Tiers et dettes/créances (TIE-01 à TIE-03, ENG-01 à ENG-08).
import { appelerApi } from './api.js'

export const CLES_DETTES = {
  tiers: ['tiers'],
  dettes: (statut) => ['dettes', statut],
  creances: (statut) => ['creances', statut],
}

export const listerTiers = ({ texte, limite = 200, curseur } = {}) =>
  appelerApi('/tiers', { parametres: { texte, limite, curseur } })
export const creerTier = (corps) =>
  appelerApi('/tiers', { methode: 'POST', corps })
export const modifierTier = (id, corps) =>
  appelerApi(`/tiers/${id}`, { methode: 'PATCH', corps })
export const listerDettes = ({ statut, tiers_id, limite = 200, curseur } = {}) =>
  appelerApi('/dettes', { parametres: { statut, tiers_id, limite, curseur } })
export const listerCreances = ({ statut, tiers_id, limite = 200, curseur } = {}) =>
  appelerApi('/creances', { parametres: { statut, tiers_id, limite, curseur } })
export const creerDette = (corps, cleIdempotence) =>
  appelerApi('/dettes', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const creerCreance = (corps, cleIdempotence) =>
  appelerApi('/creances', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const lireDette = (id) => appelerApi(`/dettes/${id}`)
export const lireCreance = (id) => appelerApi(`/creances/${id}`)
export const rembourserDette = (id, corps, cleIdempotence) =>
  appelerApi(`/dettes/${id}/remboursements`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const rembourserCreance = (id, corps, cleIdempotence) =>
  appelerApi(`/creances/${id}/remboursements`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
