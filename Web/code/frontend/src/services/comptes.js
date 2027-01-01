// Comptes, devises et patrimoine (contrat d'API : CPT-01 à CPT-09, CPT-11, DEV-01).
import { appelerApi } from './api.js'

export const CLES = {
  comptes: ['comptes'],
  selectionPrevisions: ['comptes', 'selection-previsions'],
  liste: (filtre) => ['comptes', 'liste', filtre],
  listePaginee: (filtre) => ['comptes', 'liste-paginee', filtre],
  compte: (id) => ['comptes', 'detail', id],
  mouvements: (id, filtres) => ['comptes', 'mouvements', id, filtres],
  sources: (id, filtres) => ['sources', id, filtres],
  patrimoine: ['comptes', 'patrimoine'],
  devises: ['devises'],
}

/** Filtre d'état : 'actifs', 'desactives' ou 'tous' → paramètre actif de CPT-01. */
const PARAMETRE_ACTIF = { actifs: true, desactives: false, tous: undefined }

export const listerComptes = ({ etat = 'actifs', curseur } = {}) =>
  appelerApi('/comptes', { parametres: { actif: PARAMETRE_ACTIF[etat], limite: 200, curseur } })
export async function listerComptesPourPrevisions() {
  const comptes = []
  let curseur
  do {
    const page = await listerComptes({ etat: 'actifs', curseur })
    comptes.push(...page.elements)
    curseur = page.curseur_suivant
  } while (curseur)
  return comptes
}
export const lireCompte = (id) => appelerApi(`/comptes/${id}`)
export const creerCompte = (corps, cleIdempotence) =>
  appelerApi('/comptes', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const modifierCompte = (id, corps) => appelerApi(`/comptes/${id}`, { methode: 'PATCH', corps })
export const ajouterDevise = (id, corps, cleIdempotence) =>
  appelerApi(`/comptes/${id}/devises`, { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const lireSources = (id, { devise, avec_restant_seulement = false } = {}) =>
  appelerApi(`/comptes/${id}/sources`, { parametres: { devise, avec_restant_seulement } })
export const desactiverCompte = (id, motif) =>
  appelerApi(`/comptes/${id}/desactivation`, { methode: 'POST', corps: motif ? { motif } : {} })
export const reactiverCompte = (id) => appelerApi(`/comptes/${id}/reactivation`, { methode: 'POST' })
export const designerEpargne = (id, estEpargne) =>
  appelerApi(`/comptes/${id}/designation-epargne`, { methode: 'POST', corps: { est_epargne: estEpargne } })
export const lireMouvements = (id, { devise, periode, debut, fin, curseur } = {}) =>
  appelerApi(`/comptes/${id}/mouvements`, { parametres: { devise, periode, debut, fin, curseur } })
export const lirePatrimoine = () => appelerApi('/patrimoine')
export const lireDevises = () => appelerApi('/devises')
