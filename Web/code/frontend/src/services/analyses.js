// Analyses (ANA-01 à ANA-03).
import { appelerApi } from './api.js'

export const CLES_ANALYSES = {
  depenses: (filtres) => ['analyses', 'depenses', filtres],
  habitudes: (filtres) => ['analyses', 'habitudes', filtres],
  comparaison: (filtres) => ['analyses', 'comparaison', filtres],
}

export const lireAnalyseDepenses = (filtres = {}) =>
  appelerApi('/analyses/depenses', { parametres: filtres })

export const lireAnalyseHabitudes = (filtres = {}) =>
  appelerApi('/analyses/habitudes', { parametres: filtres })

export const lireComparaison = (filtres = {}) =>
  appelerApi('/analyses/comparaison', { parametres: filtres })
