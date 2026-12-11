// Rapports (RAP-01, RAP-02).
import { appelerApi } from './api.js'

export const CLES_RAPPORTS = {
  mensuel: (mois) => ['rapports', 'mensuel', mois],
  annuel: (annee) => ['rapports', 'annuel', annee],
}

export const lireRapportMensuel = (mois) =>
  appelerApi('/rapports/mensuel', { parametres: { mois } })

export const lireSyntheseAnnuelle = (annee) =>
  appelerApi('/rapports/annuel', { parametres: { annee } })
