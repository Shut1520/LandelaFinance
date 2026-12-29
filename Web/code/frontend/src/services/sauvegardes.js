// Sauvegardes, restaurations et export CSV (SAV-01 à SAV-06, EXP-01).
// Les fichiers (sauvegardes binaires, CSV) passent par un téléchargement blob :
// appelerApi ne décode que du JSON.
import { appelerApi, ErreurApi, nouvelleCleIdempotence, PREFIXE_API } from './api.js'

export const CLES_SAUVEGARDES = {
  liste: ['sauvegardes', 'liste'],
  restaurations: ['sauvegardes', 'restaurations'],
}

export const listerSauvegardes = (filtres = {}) =>
  appelerApi('/sauvegardes', { parametres: filtres })

export const creerSauvegarde = (cleIdempotence = nouvelleCleIdempotence()) =>
  appelerApi('/sauvegardes', { methode: 'POST', idempotent: true, cleIdempotence })

export const listerRestaurations = (filtres = {}) =>
  appelerApi('/restaurations', { parametres: filtres })

export const restaurerSauvegarde = (sauvegardeId) =>
  appelerApi('/restaurations', {
    methode: 'POST',
    corps: { sauvegarde_id: sauvegardeId, confirmation: true },
  })

/** Télécharge un fichier binaire de l'API (sauvegarde, CSV, Excel, PDF) par blob. */
export async function telechargerFichier(chemin, parametres, nomFichier) {
  const url = new URL(PREFIXE_API + chemin, window.location.origin)
  for (const [cle, valeur] of Object.entries(parametres ?? {})) {
    if (valeur !== undefined && valeur !== null && valeur !== '') url.searchParams.set(cle, valeur)
  }
  let reponse
  try {
    reponse = await fetch(url, { credentials: 'same-origin' })
  } catch {
    throw new ErreurApi({ code: 'RESEAU', message: 'Le serveur LandelaFinance ne répond pas.' }, 0)
  }
  if (!reponse.ok) {
    const contenu = await reponse.json().catch(() => undefined)
    const erreur = contenu && contenu.code
      ? contenu
      : { code: 'INTERNE', message: 'Le téléchargement a échoué.' }
    throw new ErreurApi(erreur, reponse.status)
  }
  const blob = await reponse.blob()
  const objet = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = objet
  lien.download = nomFichier
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(objet)
  return blob
}

export const telechargerSauvegarde = (fiche) =>
  telechargerFichier(`/sauvegardes/${fiche.id}/fichier`, undefined, fiche.nom_fichier)

export const telechargerExportCsv = (filtres = {}) =>
  telechargerFichier('/export/transactions.csv', filtres, 'transactions.csv')

/** Export Excel/PDF d'un rapport (EXP-02) : parametres = rapport, format, mois/annee ou filtres transactions. */
export const telechargerRapport = (parametres, nomFichier) =>
  telechargerFichier('/export/rapport', parametres, nomFichier)

/** Télécharge un texte généré localement (journal CSV), sans appel au serveur. */
export function telechargerTexte(contenu, nomFichier) {
  const blob = new Blob([contenu], { type: 'text/csv;charset=utf-8' })
  const objet = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = objet
  lien.download = nomFichier
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(objet)
}
