// Taux USD/CDF et simulation de conversion (contrat d'API : FXR-01 à FXR-04).
import { appelerApi } from './api.js'

export const AUTRE_DEVISE = { USD: 'CDF', CDF: 'USD' }

export const CLES_TAUX = {
  tous: ['taux'],
  courant: ['taux', 'courant'],
  historique: (filtres) => ['taux', 'historique', filtres],
}

export const lireTauxCourant = () => appelerApi('/taux-change/courant')
export const fixerTaux = (corps, cleIdempotence) =>
  appelerApi('/taux-change', { methode: 'POST', corps, idempotent: true, cleIdempotence })
export const lireHistoriqueTaux = ({ periode, debut, fin, curseur } = {}) =>
  appelerApi('/taux-change', { parametres: { periode, debut, fin, curseur } })
export const simulerConversion = (corps) => appelerApi('/conversions/simulation', { methode: 'POST', corps })
