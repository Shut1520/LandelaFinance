// Affichage des montants à la française, sans aucun calcul financier (architecture §7.2).
// Le serveur envoie un texte ("1500.00", "-35.00", "35000") : on ne fait que le mettre en forme.

const ESPACE_INSECABLE = '\u00A0'
const MOINS = '\u2212'
const MONTANT_RE = /^(-)?(\d+)(?:\.(\d+))?$/

function grouperMilliers(chiffres) {
  return chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_INSECABLE)
}

/**
 * "1500.00" -> "1 500,00" ; "-35.00" -> "−35,00" ; avec signe: "+1 500,00".
 * Lève une erreur si le texte n'est pas un montant : on n'affiche jamais une valeur douteuse.
 */
export function formaterMontant(texte, { signe = false } = {}) {
  const m = MONTANT_RE.exec(String(texte).trim())
  if (!m) throw new Error(`Montant invalide : ${texte}`)
  const [, negatif, entiere, fraction] = m
  const corps = grouperMilliers(entiere) + (fraction ? `,${fraction}` : '')
  const estNul = /^0+$/.test(entiere) && (!fraction || /^0+$/.test(fraction))
  if (negatif && !estNul) return `${MOINS}${corps}`
  return signe && !estNul ? `+${corps}` : corps
}

/** "2800.0000" -> "2 800" ; "2750.5000" -> "2 750,5" (zéros finaux retirés pour la lecture). */
export function formaterTaux(texte) {
  const m = MONTANT_RE.exec(String(texte).trim())
  if (!m || m[1]) throw new Error(`Taux invalide : ${texte}`)
  const fraction = (m[3] || '').replace(/0+$/, '')
  return grouperMilliers(m[2]) + (fraction ? `,${fraction}` : '')
}

/**
 * Saisie : accepte la virgule ou le point, refuse plus de décimales que la devise.
 * Renvoie le texte à envoyer à l'API ("12.50") ou null si la saisie est invalide.
 */
export function normaliserSaisie(saisie, decimales) {
  const nettoye = String(saisie).replace(/[\s\u00A0\u202F]/g, '').replace(',', '.')
  const m = /^(\d+)(?:\.(\d*))?$/.exec(nettoye)
  if (!m) return null
  const fraction = m[2] ?? ''
  if (fraction.length > decimales) return null
  return fraction ? `${m[1]}.${fraction}` : m[1]
}
