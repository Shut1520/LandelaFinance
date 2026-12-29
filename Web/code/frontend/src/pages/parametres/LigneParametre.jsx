import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { messageErreur } from '../../utils/libelles.js'
import { DEFINITIONS_PARAMETRES } from './definitions.js'

export default function LigneParametre({ parametre, surEnregistrer }) {
  const definition = DEFINITIONS_PARAMETRES[parametre.cle] ?? { libelle: parametre.description ?? parametre.cle }
  const [saisie, setSaisie] = useState(null)
  const [erreurLocale, setErreurLocale] = useState('')
  const valeur = saisie ?? parametre.valeur
  const numerique = definition.min !== undefined
  const libelle = definition.unite ? `${definition.libelle} (${definition.unite})` : definition.libelle
  const modification = useMutation({
    mutationFn: valeur => surEnregistrer(parametre.cle, valeur),
    onSuccess: () => setSaisie(null),
  })
  const aide = definition.aide ?? (numerique ? `Entre ${definition.min} et ${definition.max}.` : undefined)
  const erreur = erreurLocale || (modification.error?.champs?.valeur ?? (modification.error && messageErreur(modification.error)))
  const inchange = valeur.trim() === parametre.valeur

  function changer(e) {
    modification.reset()
    setErreurLocale('')
    setSaisie(e.target.value)
  }

  function soumettre(e) {
    e.preventDefault()
    if (inchange || modification.isPending) return
    if (numerique && (!/^[0-9]+$/.test(valeur) || Number(valeur) < definition.min || Number(valeur) > definition.max)) {
      setErreurLocale(`Valeur attendue : un entier entre ${definition.min} et ${definition.max}.`)
      return
    }
    modification.mutate(valeur.trim())
  }

  return (
    <form className="parametre" aria-label={'Modifier ' + libelle} noValidate onSubmit={soumettre} aria-busy={modification.isPending}>
      <Champ libelle={libelle} aide={aide} erreur={erreur}>
        {definition.options ? (
          <select value={valeur} onChange={changer} disabled={modification.isPending}>
            {!definition.options.some(option => option.valeur === valeur) && <option value={valeur}>{valeur}</option>}
            {definition.options.map(option => <option key={option.valeur} value={option.valeur}>{option.libelle}</option>)}
          </select>
        ) : (
          <input value={valeur} onChange={changer} disabled={modification.isPending}
            type={numerique ? 'number' : 'text'} inputMode={numerique ? 'numeric' : undefined}
            min={definition.min} max={definition.max} maxLength={100} />
        )}
      </Champ>
      <Bouton type="submit" variante="secondaire" disabled={inchange} enCours={modification.isPending}>
        {modification.isPending ? 'Enregistrement…' : 'Enregistrer'}
      </Bouton>
      {modification.isSuccess && <Alerte ton="succes">Enregistré.</Alerte>}
    </form>
  )
}
