// Libellés des codes (dictionnaire des données) : l'interface n'affiche jamais un code brut.
// Chaque module complète ce fichier avec ses propres listes.

export const DEVISES = { USD: { decimales: 2 }, CDF: { decimales: 0 } }

export const MESSAGES_ERREUR = {
  NON_AUTHENTIFIE: 'Votre session est terminée. Reconnectez-vous.',
  REQUETE_REFUSEE: 'Requête refusée.',
  INTERNE: 'Une erreur inattendue est survenue. Réessayez.',
  RESEAU: 'Le serveur LandelaFinance ne répond pas. Vérifiez qu’il est lancé.',
  IDENTIFIANTS_INVALIDES: 'Identifiants incorrects.',
  TAUX_NON_INITIALISE: 'Aucun taux USD/CDF n’est encore fixé.',
}

/** Message d'une erreur de connexion ; le délai imposé indique l'attente (AUT-02). */
export function messageConnexion(erreur) {
  if (erreur.code === 'DELAI_IMPOSE') {
    const attente = erreur.details.attente_secondes
    return attente ? `Trop d’essais infructueux. Réessayez dans ${attente} secondes.` : erreur.message
  }
  return MESSAGES_ERREUR[erreur.code] ?? erreur.message
}

// Erreurs de champ venant de la validation du corps (types Pydantic) ; défaut sinon.
export const MESSAGES_CHAMP = {
  missing: 'Champ obligatoire.',
  string_too_long: 'Texte trop long.',
  string_type: 'Texte attendu.',
  defaut: 'Valeur invalide.',
}

export function libelle(table, code) {
  return table[code] ?? code
}

// Paramètres (PAR-01, PAR-02). Valeurs admises alignées sur le backend (services/parametres.py).
export const PERIODES = {
  MOIS_COURANT: 'Mois en cours',
  MOIS_PRECEDENT: 'Mois précédent',
  SEMAINE: 'Semaine en cours',
  ANNEE: 'Année en cours',
}

export const FREQUENCES_SAUVEGARDE = {
  QUOTIDIENNE: 'Chaque jour',
  HEBDOMADAIRE: 'Chaque semaine',
  MENSUELLE: 'Chaque mois',
}

// Comptes (dictionnaire des données : type_compte, type_operation).
export const TYPES_COMPTE = {
  ESPECES: 'Espèces',
  BANQUE: 'Banque',
  MONNAIE_MOBILE: 'Monnaie mobile',
  EPARGNE: 'Épargne',
  AUTRE: 'Autre',
}

export const PERIODES_CONSULTATION = { ...PERIODES, PERSONNALISEE: 'Période choisie' }

export const TYPES_OPERATION = {
  REVENU: 'Revenu',
  DEPENSE: 'Dépense',
  TRANSFERT: 'Transfert',
  REMBOURSEMENT_DEPENSE: 'Remboursement de dépense',
  ENGAGEMENT_INITIAL: 'Dette ou créance',
  REMBOURSEMENT_ENGAGEMENT: 'Remboursement de dette ou créance',
  A_QUALIFIER: 'À qualifier',
  INCONNU: 'À qualifier',
}

// Sens d'une opération « À qualifier » (OPE-08/09).
export const SENS_A_QUALIFIER = {
  ENTREE: 'Entrée',
  SORTIE: 'Sortie',
}

// Nature des dépenses (ANA-01, dictionnaire des données : nature).
export const NATURES_DEPENSE = {
  NECESSAIRE: 'Nécessaire',
  UTILE: 'Utile',
  EVITABLE: 'Évitable',
  IMPULSIVE: 'Impulsive',
}

// Prévisions et récurrences (PRV-01 à PRV-11).
export const ETATS_PREVISION = {
  PREVUE: 'Prévue',
  REALISEE: 'Réalisée',
  ANNULEE: 'Annulée',
  REPORTEE: 'Reportée',
  EN_RETARD: 'En retard',
}

export const FREQUENCES_RECURRENCE = {
  HEBDOMADAIRE: 'Hebdomadaire',
  MENSUELLE: 'Mensuelle',
  ANNUELLE: 'Annuelle',
}

export const REGLES_JOUR_ABSENT = {
  DERNIER_JOUR: 'Dernier jour du mois',
  OMISSION: 'Omettre le mois',
}

export const REGLES_JOUR_NON_OUVRE = {
  AUCUNE: 'Aucun ajustement',
  AVANT: 'Jour ouvré précédent',
  APRES: 'Jour ouvré suivant',
}

export const PORTES_PREVISION = {
  CETTE_OCCURRENCE: 'Cette occurrence',
  LES_SUIVANTES: 'Cette occurrence et les suivantes',
}

export const TYPES_SOURCE_FINANCEMENT = {
  REVENU: 'Revenu',
  EPARGNE: 'Épargne',
  DETTE: 'Dette',
  DON: 'Don',
  AUTRE: 'Autre',
}

/** "2026-10-12" ou "2026-10-12T08:00:00Z" → "12/10/2026" (sans conversion de fuseau). */
export function formaterDate(texte) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texte))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(texte)
}

/** Pourcentage du serveur ("75.00") affiché en français ("75,00 %") ; "—" si absent. */
export function formaterPourcentageServeur(texte) {
  if (texte === null || texte === undefined) return '—'
  const valeur = Number(texte)
  if (!Number.isFinite(valeur)) return '—'
  return `${valeur.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
}

/** Message lisible d'une ErreurApi : texte propre au code s'il existe, sinon celui du serveur. */
export function messageErreur(erreur) {
  return MESSAGES_ERREUR[erreur?.code] ?? erreur?.message ?? MESSAGES_ERREUR.INTERNE
}
