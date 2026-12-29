import { useContext } from 'react'
import { ContexteTheme } from './ContexteTheme.js'
import './ChoixTheme.css'

export default function ChoixTheme() {
  const apparence = useContext(ContexteTheme)
  if (!apparence) return null

  return (
    <select className="lf-choix-theme" aria-label="Thème" value={apparence.theme}
      onChange={e => apparence.changerTheme(e.target.value)}>
      <option value="system">Système</option>
      <option value="light">Clair</option>
      <option value="dark">Sombre</option>
    </select>
  )
}
