// Alertes (ALE-01 à ALE-03).
import { appelerApi } from './api.js'

export const CLES_ALERTES = {
  racine: ['alertes'],
  liste: (statut, niveau) => ['alertes', statut, niveau],
  evolution: (id) => ['alertes', 'evolution', id],
}

export const listerAlertes = ({ statut, niveau, limite = 200, curseur } = {}) =>
  appelerApi('/alertes', { parametres: { statut, niveau, limite, curseur } })
export const lireEvolutionAlerte = (id) => appelerApi(`/alertes/${id}/evolution`)
export const evaluerAlertes = () =>
  appelerApi('/alertes/evaluation', { methode: 'POST' })
