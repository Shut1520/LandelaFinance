// Objectifs et synthèse d’épargne (EPA-01 à EPA-08).
import { appelerApi } from './api.js'

export const CLES_EPARGNE = {
  racine: ['epargne'],
  objectifs: (statut) => ['epargne', 'objectifs', statut],
  synthese: ['epargne', 'synthese'],
}

export const listerObjectifs = ({ statut, limite = 200, curseur } = {}) =>
  appelerApi('/objectifs-epargne', { parametres: { statut, limite, curseur } })
export const lireSyntheseEpargne = () => appelerApi('/epargne/synthese')

export const creerObjectif = (corps, cleIdempotence) =>
  appelerApi('/objectifs-epargne', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const modifierObjectif = (id, corps) =>
  appelerApi(`/objectifs-epargne/${id}`, { methode: 'PATCH', corps })
export const abandonnerObjectif = (id, corps) =>
  appelerApi(`/objectifs-epargne/${id}/abandon`, { methode: 'POST', corps })
export const contribuerObjectif = (id, corps, cleIdempotence) =>
  appelerApi(`/objectifs-epargne/${id}/contributions`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const retirerEpargne = (id, corps, cleIdempotence) =>
  appelerApi(`/objectifs-epargne/${id}/retraits`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
