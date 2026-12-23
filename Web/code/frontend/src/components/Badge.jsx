import './statuts.css'

/** Statut permanent, avec un libellé explicite même sans couleur. */
export default function Badge({ ton = 'neutre', children }) {
  return <span className="lf-badge" data-ton={ton}>{children}</span>
}
