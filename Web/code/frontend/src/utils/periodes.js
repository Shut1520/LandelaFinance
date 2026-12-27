// Période de consultation choisie à l'écran → paramètres de l'API (contrat, « Périodes »).

/** '' : période par défaut des paramètres (periode_defaut). */
export const PERIODE_PAR_DEFAUT = { periode: '', debut: '', fin: '' }

/** Paramètres d'API de la période, ou null tant qu'une période choisie n'a pas ses deux dates. */
export function parametresPeriode({ periode, debut, fin }) {
  if (periode !== 'PERSONNALISEE') return { periode: periode || undefined }
  return debut && fin ? { periode, debut, fin } : null
}

export function verifierPeriode(periode) {
  if (!parametresPeriode(periode)) return 'Choisissez les deux dates de la période.'
  if (periode.periode === 'PERSONNALISEE' && periode.fin < periode.debut) {
    return 'La date de fin doit être égale ou postérieure à la date de début.'
  }
  return ''
}

function versDate(texte) {
  const [annee, mois, jour] = texte.split('-').map(Number)
  return new Date(Date.UTC(annee, mois - 1, jour))
}

function versTexte(date) {
  const annee = date.getUTCFullYear()
  const mois = String(date.getUTCMonth() + 1).padStart(2, '0')
  const jour = String(date.getUTCDate()).padStart(2, '0')
  return `${annee}-${mois}-${jour}`
}

/** Nécessaire pour proposer la période de référence équivalente (EF-AN-006). */
export function periodeEquivalentePrecedente(debut, fin) {
  if (!debut || !fin) return null
  const d = versDate(debut)
  const f = versDate(fin)
  if (Number.isNaN(d.getTime()) || Number.isNaN(f.getTime()) || f < d) return null
  const dureeJours = Math.round((f - d) / 86400000) + 1
  const finPrecedente = new Date(d.getTime() - 86400000)
  const debutPrecedent = new Date(finPrecedente.getTime() - (dureeJours - 1) * 86400000)
  return { debut: versTexte(debutPrecedent), fin: versTexte(finPrecedente) }
}

/** Bornes incluses du mois civil d'une date (AAAA-MM-JJ). */
export function bornesDuMois(texte) {
  const source = texte ? versDate(texte) : new Date()
  const debut = new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth(), 1))
  const fin = new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth() + 1, 0))
  return { debut: versTexte(debut), fin: versTexte(fin) }
}

/** Bornes du mois civil précédent celui d'une date. */
export function bornesDuMoisPrecedent(texte) {
  const source = texte ? versDate(texte) : new Date()
  const debut = new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth() - 1, 1))
  const fin = new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth(), 0))
  return { debut: versTexte(debut), fin: versTexte(fin) }
}

/** Mois courant au format AAAA-MM (sélecteur de mois des rapports). */
export function moisCourant() {
  const maintenant = new Date()
  const mois = String(maintenant.getMonth() + 1).padStart(2, '0')
  return `${maintenant.getFullYear()}-${mois}`
}
