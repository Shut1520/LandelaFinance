// Analyses (ANA-01).
import { appelerApi } from './api.js'

export const CLES_ANALYSES = {
  depenses: (filtres) => ['analyses', 'depenses', filtres],
}

export const lireAnalyseDepenses = (filtres = {}) =>
  appelerApi('/analyses/depenses', { parametres: filtres })
