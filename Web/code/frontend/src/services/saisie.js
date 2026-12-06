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
