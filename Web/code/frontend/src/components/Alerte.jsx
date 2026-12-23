import { CircleCheck, CircleAlert, Info, TriangleAlert } from 'lucide-react'
import './statuts.css'

const icones = { info: Info, succes: CircleCheck, attention: TriangleAlert, danger: CircleAlert }

/** Message dynamique. Seule une erreur bloquante interrompt la lecture par défaut. */
export default function Alerte({ ton = 'info', titre, children, role = ton === 'danger' ? 'alert' : 'status' }) {
  const Icone = icones[ton] ?? Info
  return (
    <div className="lf-alerte" data-ton={ton} role={role}>
      <Icone className="lf-icon" aria-hidden="true" />
      <div>
        {titre && <strong>{titre}</strong>}
        {children}
      </div>
    </div>
  )
}
