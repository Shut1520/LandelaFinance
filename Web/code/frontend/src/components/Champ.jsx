import { cloneElement, isValidElement, useId } from 'react'
import './Champ.css'

/**
 * Champ souligné ; l'erreur apparaît en rouge sous le champ (fondations).
 * L'enfant reçoit id, aria-invalid et aria-describedby : soit c'est une fonction
 * qui les reçoit, soit c'est un élément unique auquel on les ajoute.
 * `obligatoire` ajoute aria-required, annoncé par les lecteurs d'écran.
 */
export default function Champ({ libelle, erreur, aide, obligatoire = false, children, id }) {
  const genere = useId()
  const champId = id ?? genere
  const aideId = `${champId}-aide`
  const erreurId = `${champId}-erreur`
  const decritPar = erreur ? erreurId : aide ? aideId : undefined
  const attributs = {
    id: champId,
    'aria-invalid': erreur ? true : undefined,
    'aria-describedby': decritPar,
    'aria-required': obligatoire || undefined,
  }
  let enfant = children
  if (typeof children === 'function') enfant = children(attributs)
  else if (isValidElement(children)) enfant = cloneElement(children, attributs)
  return (
    <div className={`champ${erreur ? ' champ--erreur' : ''}`}>
      <label htmlFor={champId} className="champ__libelle">{libelle}</label>
      {enfant}
      {aide && !erreur && <p id={aideId} className="legende champ__aide">{aide}</p>}
      {erreur && <p id={erreurId} className="champ__erreur" role="alert">{erreur}</p>}
    </div>
  )
}
