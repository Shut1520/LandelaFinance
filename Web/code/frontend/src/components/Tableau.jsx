import './Tableau.css'

/** Les pages fournissent les en-têtes et les lignes HTML du registre. */
export default function Tableau({ titre, masquerTitre = false, children }) {
  return (
    <div className="lf-registre" role="region" aria-label={titre} tabIndex={0}>
      <table aria-label={masquerTitre ? titre : undefined}>
        {!masquerTitre && <caption>{titre}</caption>}
        {children}
      </table>
    </div>
  )
}
