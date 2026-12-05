import './Bouton.css'

/** Variantes des fondations : primaire (plein), secondaire, danger (bord rouge), lien (souligné). */
export default function Bouton({ variante = 'primaire', type = 'button', className, children, ...props }) {
  const classes = ['bouton', `bouton--${variante}`, className].filter(Boolean).join(' ')
  return (
    <button {...props} type={type} className={classes}>
      {children}
    </button>
  )
}
