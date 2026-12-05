import { useEffect, useId, useRef, useState } from 'react'
import Bouton from '../../components/Bouton.jsx'

/**
 * Code de récupération affiché une seule fois (AUT-01, AUT-06) : on ne continue
 * qu'après avoir coché « J'ai noté ce code ». À l'apparition, le focus va au titre
 * pour qu'un lecteur d'écran annonce le code (WCAG 2.4.3, 4.1.3).
 */
export default function CodeRecuperation({ code, libelleContinuer, onContinuer }) {
  const [note, setNote] = useState(false)
  const caseId = useId()
  const titre = useRef(null)
  useEffect(() => { titre.current?.focus() }, [])
  return (
    <section className="code-recuperation" aria-labelledby={`${caseId}-titre`}>
      <h2 id={`${caseId}-titre`} ref={titre} tabIndex={-1}>Votre code de récupération</h2>
      <p className="code-recuperation__valeur">{code}</p>
      <p className="legende">
        Notez-le sur papier. Il ne sera plus jamais affiché et il permet de retrouver l’accès si vous oubliez votre mot de passe.
      </p>
      <label className="code-recuperation__case" htmlFor={caseId}>
        <input id={caseId} type="checkbox" checked={note} onChange={(e) => setNote(e.target.checked)} />
        J’ai noté ce code
      </label>
      <Bouton className="acces__envoyer" onClick={onContinuer} disabled={!note}>{libelleContinuer}</Bouton>
    </section>
  )
}
