import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { CLE_SESSION } from '../../services/auth.js'
import { CLE_PARAMETRES, modifierParametre } from '../../services/parametres.js'
import { DEFINITIONS_PARAMETRES } from './definitions.js'

/** Un paramètre modifiable (PAR-02). */
export default function LigneParametre({ parametre }) {
  const client = useQueryClient()
  const definition = DEFINITIONS_PARAMETRES[parametre.cle] ?? { libelle: parametre.description ?? parametre.cle }
  const [valeur, setValeur] = useState(parametre.valeur)
  // Si la valeur du serveur change (enregistrement, autre onglet, rafraîchissement), la saisie la reprend.
  const [valeurServeur, setValeurServeur] = useState(parametre.valeur)
  if (parametre.valeur !== valeurServeur) {
    setValeurServeur(parametre.valeur)
    setValeur(parametre.valeur)
  }
  const modification = useMutation({
    mutationFn: () => modifierParametre(parametre.cle, valeur),
    onSuccess: (enregistre) => {
      client.setQueryData(CLE_PARAMETRES, (liste) => liste?.map((p) => (p.cle === enregistre.cle ? enregistre : p)))
      if (enregistre.cle === 'inactivite_minutes') client.invalidateQueries({ queryKey: CLE_SESSION })
    },
  })
  const libelle = definition.unite ? `${definition.libelle} (${definition.unite})` : definition.libelle
  const changer = (e) => {
    modification.reset()
    setValeur(e.target.value)
  }
  return (
    <form className="parametre" noValidate onSubmit={(e) => { e.preventDefault(); if (!modification.isPending) modification.mutate() }}>
      <Champ libelle={libelle} aide={definition.aide} erreur={modification.error?.message}>
        {definition.options ? (
          <select value={valeur} onChange={changer}>
            {definition.options.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}
          </select>
        ) : (
          <input
            value={valeur}
            onChange={changer}
            type={definition.min === undefined ? 'text' : 'number'}
            inputMode={definition.min === undefined ? undefined : 'numeric'}
            min={definition.min}
            max={definition.max}
          />
        )}
      </Champ>
      <div className="parametre__action">
        <Bouton type="submit" variante="secondaire" disabled={valeur === parametre.valeur}>
          Enregistrer
        </Bouton>
        <span className="message-succes" role="status">{modification.isSuccess ? 'Enregistré.' : ''}</span>
      </div>
    </form>
  )
}
