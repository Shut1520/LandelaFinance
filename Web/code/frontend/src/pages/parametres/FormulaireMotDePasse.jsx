import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { messageErreur } from '../../utils/libelles.js'
import {
  afficherErreursChamps, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse,
} from '../acces/formulaire.js'

export default function FormulaireMotDePasse({ surChanger }) {
  const { register, handleSubmit, setError, reset, getValues, formState: { errors, isDirty } } = useForm({
    defaultValues: { mot_de_passe_actuel: '', nouveau_mot_de_passe: '', confirmation: '' },
  })
  const verrou = useRef(false)
  const [etat, setEtat] = useState({})

  async function soumettre({ mot_de_passe_actuel, nouveau_mot_de_passe }) {
    if (verrou.current) return
    verrou.current = true
    setEtat({ enCours: true })
    try {
      await surChanger({ mot_de_passe_actuel, nouveau_mot_de_passe })
      reset()
      setEtat({ succes: true })
    } catch (erreur) {
      if (erreur.code === 'IDENTIFIANTS_INVALIDES') {
        setError('mot_de_passe_actuel', { type: 'serveur', message: 'Mot de passe actuel incorrect.' })
        setEtat({})
      } else {
        setEtat(afficherErreursChamps(erreur, setError) ? {} : { erreur: messageErreur(erreur) })
      }
    } finally {
      verrou.current = false
    }
  }

  return (
    <form className="parametres__formulaire" noValidate onSubmit={e => void handleSubmit(soumettre)(e)} aria-busy={etat.enCours}
      onChange={() => { if (!etat.enCours && (etat.succes || etat.erreur)) setEtat({}) }}>
      <Champ libelle="Mot de passe actuel" obligatoire erreur={errors.mot_de_passe_actuel?.message}>
        <input type="password" autoComplete="current-password" readOnly={etat.enCours} {...register('mot_de_passe_actuel', OBLIGATOIRE)} />
      </Champ>
      <Champ libelle="Nouveau mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`}
        erreur={errors.nouveau_mot_de_passe?.message}>
        <input type="password" autoComplete="new-password" readOnly={etat.enCours} {...register('nouveau_mot_de_passe', regleMotDePasse)} />
      </Champ>
      <Champ libelle="Confirmer le nouveau mot de passe" obligatoire erreur={errors.confirmation?.message}>
        <input type="password" autoComplete="new-password" readOnly={etat.enCours}
          {...register('confirmation', regleConfirmation(getValues, 'nouveau_mot_de_passe'))} />
      </Champ>
      <Bouton type="submit" disabled={!isDirty} enCours={etat.enCours}>
        {etat.enCours ? 'Envoi…' : 'Changer le mot de passe'}
      </Bouton>
      {etat.erreur && <Alerte ton="danger">{etat.erreur}</Alerte>}
      {etat.succes && <Alerte ton="succes">Mot de passe changé. Les autres sessions ont été fermées.</Alerte>}
    </form>
  )
}
