// Libellés des codes (dictionnaire des données) : l'interface n'affiche jamais un code brut.
// Chaque module complète ce fichier avec ses propres listes.

export const DEVISES = { USD: { decimales: 2 }, CDF: { decimales: 0 } }

export const MESSAGES_ERREUR = {
  NON_AUTHENTIFIE: 'Votre session est terminée. Reconnectez-vous.',
  REQUETE_REFUSEE: 'Requête refusée.',
  INTERNE: 'Une erreur inattendue est survenue. Réessayez.',
  RESEAU: 'Le serveur FinTrack ne répond pas. Vérifiez qu’il est lancé.',
  IDENTIFIANTS_INVALIDES: 'Identifiants incorrects.',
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
