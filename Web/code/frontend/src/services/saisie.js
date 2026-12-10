// Saisie des revenus, dépenses et transferts (OPE-01 à OPE-04).
import { appelerApi } from './api.js'

export const creerRevenu = (corps, cleIdempotence) =>
  appelerApi('/revenus', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const creerDepense = (corps, cleIdempotence) =>
  appelerApi('/depenses', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const simulerDepense = (corps) =>
  appelerApi('/depenses/simulation', { methode: 'POST', corps })
export const creerTransfert = (corps, cleIdempotence) =>
  appelerApi('/transferts', { methode: 'POST', corps, idempotent: true, cleIdempotence })

// Saisie avancée (OPE-06, OPE-08/09, OPE-11/12).
export const CLES_SAISIE_AVANCEE = {
  paiements: (depenseId) => ['depenses', depenseId, 'paiements'],
  aQualifier: () => ['operations', 'a-qualifier'],
  doublons: () => ['doublons-potentiels'],
}

export const listerPaiements = (depenseId) =>
  appelerApi(`/depenses/${depenseId}/paiements`)
export const creerPaiement = (depenseId, corps, cleIdempotence) =>
  appelerApi(`/depenses/${depenseId}/paiements`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const creerRemboursementDepense = (depenseId, corps, cleIdempotence) =>
  appelerApi(`/depenses/${depenseId}/remboursements`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const qualifierOperation = (operationId, corps) =>
  appelerApi(`/operations/${operationId}/qualification`, { methode: 'POST', corps })
export const creerAQualifier = (corps, cleIdempotence) =>
  appelerApi('/operations/a-qualifier', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const listerAQualifier = (parametres = {}) =>
  appelerApi('/operations/a-qualifier', { parametres })
export const listerDoublons = () =>
  appelerApi('/doublons-potentiels')
export const deciderDoublon = (corps) =>
  appelerApi('/doublons-potentiels/decision', { methode: 'POST', corps })
