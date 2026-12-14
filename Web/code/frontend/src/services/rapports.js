// Rapports (RAP-01, RAP-02) et leur export Excel/PDF (EXP-02).
import { appelerApi } from './api.js'
import { telechargerRapport } from './sauvegardes.js'

export const CLES_RAPPORTS = {
  mensuel: (mois) => ['rapports', 'mensuel', mois],
  annuel: (annee) => ['rapports', 'annuel', annee],
}

export const lireRapportMensuel = (mois) =>
  appelerApi('/rapports/mensuel', { parametres: { mois } })

export const lireSyntheseAnnuelle = (annee) =>
  appelerApi('/rapports/annuel', { parametres: { annee } })

export const telechargerRapportMensuel = (mois, format) =>
  telechargerRapport(
    { rapport: 'MENSUEL', format, mois },
    `rapport-mensuel-${mois}.${format.toLowerCase()}`,
  )

export const telechargerSyntheseAnnuelle = (annee, format) =>
  telechargerRapport(
    { rapport: 'ANNUEL', format, annee },
    `rapport-annuel-${annee}.${format.toLowerCase()}`,
  )
