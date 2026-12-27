// Historique et corrections (HIS-01 à HIS-08).
import { appelerApi } from './api.js'

export const CLES_HISTORIQUE = {
  liste: (filtres) => ['operations', 'liste', filtres],
  detail: (id) => ['operations', 'detail', id],
  evenements: (filtres) => ['evenements', filtres],
  refus: (filtres) => ['actions-refusees', filtres],
}

export const listerOperations = ({ periode, debut, fin, compte_id, categorie_id, type_operation, statut,
                                   nature, montant_min, montant_max, devise, texte, tri, limite, curseur } = {}) =>
  appelerApi('/operations', { parametres: { periode, debut, fin, compte_id, categorie_id, type_operation,
    statut, nature, montant_min, montant_max, devise, texte, tri, limite, curseur } })
export const lireOperation = (id) => appelerApi(`/operations/${id}`)
export const modifierOperation = (id, corps) =>
  appelerApi(`/operations/${id}`, { methode: 'PATCH', corps })
export const lireDependances = (id) => appelerApi(`/operations/${id}/dependances`)
export const annulerOperation = (id, corps) =>
  appelerApi(`/operations/${id}/annulation`, { methode: 'POST', corps })
export const reaffecterSources = (id, corps) =>
  appelerApi(`/operations/${id}/reaffectation-sources`, { methode: 'POST', corps })
export const lireEvenements = (filtres = {}) =>
  appelerApi('/evenements', { parametres: filtres })
export const lireActionsRefusees = (filtres = {}) =>
  appelerApi('/actions-refusees', { parametres: filtres })
