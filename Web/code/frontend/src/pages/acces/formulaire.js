// Outils partagés des formulaires d'accès et de mot de passe.

export const LONGUEUR_MIN_MOT_DE_PASSE = 10 // politique du contrat d'API (AUT-01)

export const OBLIGATOIRE = { required: 'Champ obligatoire.' }

/** Nouveau mot de passe ; `confirmation` est revalidée quand il change. */
export const regleMotDePasse = {
  ...OBLIGATOIRE,
  minLength: { value: LONGUEUR_MIN_MOT_DE_PASSE, message: `${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.` },
  deps: ['confirmation'],
}

/** Champ « confirmation » qui doit reprendre la valeur du champ `reference`. */
export function regleConfirmation(getValues, reference) {
  return { ...OBLIGATOIRE, validate: (v) => v === getValues(reference) || 'Les deux mots de passe diffèrent.' }
}

/** Place les erreurs de champ du serveur sous les champs ; renvoie true s'il y en avait. */
export function afficherErreursChamps(erreur, setError) {
  const champs = Object.entries(erreur?.champs ?? {})
  for (const [champ, message] of champs) setError(champ, { type: 'serveur', message })
  return champs.length > 0
}

/** Erreur à montrer en tête du formulaire : celles qui ne visent aucun champ. */
export function erreurGenerale(erreur) {
  return erreur && Object.keys(erreur.champs).length === 0 ? erreur : null
}

/**
 * Soumission qui ignore les clics répétés pendant l'envoi, sans désactiver le bouton :
 * un bouton désactivé perd le focus clavier (WCAG 2.4.3).
 */
export function soumettreUneFois(mutation) {
  return (valeurs) => { if (!mutation.isPending) mutation.mutate(valeurs) }
}
