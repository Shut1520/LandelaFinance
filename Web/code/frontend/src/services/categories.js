// Catégories (CAT-01 à CAT-05).
import { appelerApi } from './api.js'

export const CLES_CATEGORIES = ['categories']

export const listerCategories = ({ sens, active } = {}) =>
  appelerApi('/categories', { parametres: { sens, active } })
export const creerCategorie = (corps) =>
  appelerApi('/categories', { methode: 'POST', corps })
export const modifierCategorie = (id, nom) =>
  appelerApi(`/categories/${id}`, { methode: 'PATCH', corps: { nom } })
export const desactiverCategorie = (id) =>
  appelerApi(`/categories/${id}/desactivation`, { methode: 'POST' })
export const reactiverCategorie = (id) =>
  appelerApi(`/categories/${id}/reactivation`, { methode: 'POST' })
