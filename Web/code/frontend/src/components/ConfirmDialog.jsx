import { useEffect, useId, useRef } from 'react'
import Bouton from './Bouton.jsx'
import './ConfirmDialog.css'

/**
 * Confirmation explicite de toute action irréversible (architecture §7.2).
 * À la fermeture, le focus revient à l'élément qui avait ouvert la boîte.
 * Pendant l'envoi (enCours), ni Échap ni « Garder » ne ferment la boîte.
 */
export default function ConfirmDialog({ ouvert, titre, children, libelleConfirmer, libelleAnnuler = 'Garder', focusSurTitre = false, onConfirmer, onAnnuler, confirmationPossible = true, enCours = false }) {
  const ref = useRef(null)
  const titreId = useId()
  useEffect(() => {
    const d = ref.current
    if (!ouvert || !d) return undefined
    const declencheur = document.activeElement
    if (typeof d.showModal === 'function') d.showModal()
    else d.setAttribute('open', '')
    if (focusSurTitre) d.querySelector('h2')?.focus()
    // Nettoyage symétrique : StrictMode ouvre, ferme puis rouvre sans perdre le déclencheur.
    return () => {
      if (typeof d.close === 'function' && d.open) d.close()
      else d.removeAttribute('open')
      if (declencheur instanceof HTMLElement && declencheur.isConnected) declencheur.focus()
    }
  }, [ouvert, focusSurTitre])
  if (!ouvert) return null
  function annulerParEchap(e) {
    e.preventDefault()
    if (!enCours) onAnnuler()
  }
  return (
    <dialog ref={ref} className="confirmation" aria-labelledby={titreId} onCancel={annulerParEchap}>
      <h2 id={titreId} tabIndex={focusSurTitre ? -1 : undefined}>{titre}</h2>
      <div className="confirmation__contenu">{children}</div>
      <div className="confirmation__actions">
        <Bouton variante="secondaire" onClick={onAnnuler} disabled={enCours}>{libelleAnnuler}</Bouton>
        <Bouton variante="danger" onClick={onConfirmer} disabled={!confirmationPossible} enCours={enCours}>{libelleConfirmer}</Bouton>
      </div>
    </dialog>
  )
}
