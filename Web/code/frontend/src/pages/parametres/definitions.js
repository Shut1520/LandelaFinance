import { DEVISES, FREQUENCES_SAUVEGARDE, PERIODES } from '../../utils/libelles.js'

const enOptions = (table) => Object.entries(table).map(([valeur, libelle]) => ({ valeur, libelle }))

// Présentation des paramètres connus ; une clé inconnue s'affiche en texte libre avec sa description.
// Les bornes reprennent celles que le serveur valide (PAR-02).
export const DEFINITIONS_PARAMETRES = {
  devise_reference: {
    libelle: 'Devise de référence',
    aide: 'Les totaux convertis s’affichent dans cette devise. Les opérations passées ne changent pas.',
    options: Object.keys(DEVISES).map((code) => ({ valeur: code, libelle: code })),
  },
  periode_defaut: { libelle: 'Période du tableau de bord', options: enOptions(PERIODES) },
  inactivite_minutes: { libelle: 'Fermeture de session après inactivité', unite: 'minutes', min: 1, max: 1440 },
  tolerance_doublon_jours: { libelle: 'Écart de dates pour repérer un doublon', unite: 'jours', min: 0, max: 30 },
  seuil_alerte_budget_pct: { libelle: 'Seuil d’alerte des budgets', unite: '%', min: 1, max: 100 },
  sauvegarde_auto_frequence: { libelle: 'Sauvegarde automatique', options: enOptions(FREQUENCES_SAUVEGARDE) },
  seuil_petite_depense: {
    libelle: 'Seuil des petites dépenses',
    aide: 'Montant dans la devise de référence. Utilisez un point pour les décimales, par exemple 5.00.',
  },
  jours_non_ouvres: {
    libelle: 'Jours non ouvrés',
    aide: 'Numéros de 1 (lundi) à 7 (dimanche), séparés par des virgules.',
  },
}

export const ORDRE_PARAMETRES = Object.keys(DEFINITIONS_PARAMETRES)

export function trierParametres(parametres) {
  const rang = (cle) => (ORDRE_PARAMETRES.includes(cle) ? ORDRE_PARAMETRES.indexOf(cle) : ORDRE_PARAMETRES.length)
  return [...parametres].sort((a, b) => rang(a.cle) - rang(b.cle))
}
