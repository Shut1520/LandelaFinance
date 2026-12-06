// Tableau de bord (TDB-01 à TDB-03).
import { appelerApi } from './api.js'

export const CLES_TABLEAU = {
  synthese: (filtres) => ['tableau-de-bord', filtres],
  repartition: (filtres) => ['tableau-de-bord', 'repartition', filtres],
  evolution: (filtres) => ['tableau-de-bord', 'evolution', filtres],
}

export const lireTableau = (filtres = {}) =>
  appelerApi('/tableau-de-bord', { parametres: filtres })
export const lireRepartition = (filtres = {}) =>
  appelerApi('/tableau-de-bord/repartition', { parametres: filtres })
export const lireEvolution = (filtres = {}) =>
  appelerApi('/tableau-de-bord/evolution', { parametres: filtres })
