// Période de consultation choisie à l'écran → paramètres de l'API (contrat, « Périodes »).

/** '' : période par défaut des paramètres (periode_defaut). */
export const PERIODE_PAR_DEFAUT = { periode: '', debut: '', fin: '' }

/** Paramètres d'API de la période, ou null tant qu'une période choisie n'a pas ses deux dates. */
export function parametresPeriode({ periode, debut, fin }) {
  if (periode !== 'PERSONNALISEE') return { periode: periode || undefined }
  return debut && fin ? { periode, debut, fin } : null
}
