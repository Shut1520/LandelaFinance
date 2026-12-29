import { LoaderCircle } from 'lucide-react'
import './Bouton.css'

/** Passer un composant Lucide à icone. Sans texte, fournir aria-label ou aria-labelledby. */
export default function Bouton({
  variante = 'primaire', type = 'button', className, children,
  icone, enCours = false, disabled, ...props
}) {
  const seule = icone && children == null
  const Icone = enCours ? LoaderCircle : icone
  const classes = ['bouton', `bouton--${variante}`, seule && 'bouton--icone', className].filter(Boolean).join(' ')
  return (
    <button {...props} type={type} className={classes} disabled={enCours || disabled}
      aria-busy={enCours || props['aria-busy']}>
      {Icone && <Icone className={enCours ? 'lf-icon bouton__attente' : 'lf-icon'} aria-hidden="true" />}
      {children}
    </button>
  )
}
