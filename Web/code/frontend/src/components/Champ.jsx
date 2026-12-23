import { cloneElement, isValidElement, useId } from 'react'
import './Champ.css'

/**
 * Champ avec libellé permanent. Une erreur remplace l'aide sous la saisie.
 * L'enfant reçoit id, aria-invalid et aria-describedby : soit c'est une fonction
 * qui les reçoit, soit c'est un élément unique auquel on les ajoute.
 * `obligatoire` ajoute aria-required, annoncé par les lecteurs d'écran.
 */
export default function Champ({ libelle, erreur, aide, obligatoire = false, children, id }) {
  const genere = useId()
  const props = isValidElement(children) ? children.props : {}
  const champId = id ?? props.id ?? genere
  const aideId = `${champId}-aide`
  const erreurId = `${champId}-erreur`
  const decritPar = [props['aria-describedby'], erreur ? erreurId : aide ? aideId : null]
    .filter(Boolean).join(' ')
  const requis = obligatoire || props.required || props['aria-required'] === true || props['aria-required'] === 'true'
  const attributs = {
    id: champId,
    'aria-invalid': erreur ? true : props['aria-invalid'],
    'aria-describedby': decritPar || undefined,
    'aria-required': requis || undefined,
  }
  let enfant = children
  if (typeof children === 'function') enfant = children(attributs)
  else if (isValidElement(children)) enfant = cloneElement(children, attributs)
  return (
    <div className={`champ${erreur ? ' champ--erreur' : ''}`}>
      <div className="champ__entete">
        <label htmlFor={champId} className="champ__libelle">{libelle}</label>
        {requis && <span aria-hidden="true">Obligatoire</span>}
      </div>
      {enfant}
      {aide && !erreur && <p id={aideId} className="legende champ__aide">{aide}</p>}
      {erreur && <p id={erreurId} className="champ__erreur" role="alert">{erreur}</p>}
    </div>
  )
}
