// Budgets (BUD-01 à BUD-06).
import { appelerApi } from './api.js'

export const CLES_BUDGETS = {
  racine: ['budgets'],
  liste: (statut) => ['budgets', 'liste', statut],
  detail: (id) => ['budgets', 'detail', id],
  suivi: (id) => ['budgets', 'suivi', id],
}

export const listerBudgets = ({ statut, limite = 200, curseur } = {}) =>
  appelerApi('/budgets', { parametres: { statut, limite, curseur } })
export const lireBudget = (id) => appelerApi(`/budgets/${id}`)
export const creerBudget = (corps, cleIdempotence) =>
  appelerApi('/budgets', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const modifierBudget = (id, corps) =>
  appelerApi(`/budgets/${id}/versions`, { methode: 'POST', corps })
export const lireSuiviBudget = (id) => appelerApi(`/budgets/${id}/suivi`)
export const cloturerBudget = (id) =>
  appelerApi(`/budgets/${id}/cloture`, { methode: 'POST' })
