import { DEVISES } from '../../utils/libelles.js'
import { normaliserSaisie } from '../../utils/montants.js'

export function montantSaisi(valeur, devise) {
  const normalise = normaliserSaisie(valeur, DEVISES[devise]?.decimales ?? 0)
  return normalise?.length <= 24 ? normalise : null
}

export function erreurMontant(valeur, montant, devise, positif = false) {
  if (!valeur.trim()) return undefined
  if (montant === null) return devise === 'CDF' ? 'Saisis un montant entier en CDF.' : 'Saisis un montant en USD avec deux décimales au plus.'
  if (positif && !/[1-9]/.test(montant)) return 'Le montant doit être supérieur à zéro.'
  return undefined
}

export function erreursRecurrence(saisie, active, dateParDefaut = '') {
  const debut = saisie.debut || dateParDefaut
  const jour = Number(saisie.jour)
  return {
    erreurFin: active && debut && saisie.fin && saisie.fin < debut ? 'La fin doit être égale ou postérieure au début.' : undefined,
    erreurJour: active && saisie.frequence === 'MENSUELLE' && saisie.jour && (!Number.isInteger(jour) || jour < 1 || jour > 31)
      ? 'Saisis un jour de 1 à 31.'
      : undefined,
  }
}

export function corpsRecurrence(saisie) {
  return {
    frequence: saisie.frequence,
    ...(saisie.frequence === 'MENSUELLE' && saisie.jour ? { jour_du_mois: Number(saisie.jour) } : {}),
    ...(saisie.frequence !== 'HEBDOMADAIRE' ? { regle_jour_absent: saisie.absence } : {}),
    regle_jour_non_ouvre: saisie.nonOuvre,
    ...(saisie.debut ? { date_debut: saisie.debut } : {}),
    ...(saisie.fin ? { date_fin: saisie.fin } : {}),
  }
}
