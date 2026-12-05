import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { changerMotDePasse } from '../../services/auth.js'
import { MESSAGES_ERREUR } from '../../utils/libelles.js'
import {
  afficherErreursChamps, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse, soumettreUneFois,
} from '../acces/formulaire.js'

/** Changer le mot de passe (AUT-05) ; les autres sessions sont fermées par le serveur. */
export default function FormulaireMotDePasse() {
  const { register, handleSubmit, setError, reset, getValues, formState: { errors } } = useForm()
  const changement = useMutation({
    mutationFn: ({ mot_de_passe_actuel, nouveau_mot_de_passe }) => changerMotDePasse({ mot_de_passe_actuel, nouveau_mot_de_passe }),
    onSuccess: () => reset(),
    onError: (e) => {
      if (e.code === 'IDENTIFIANTS_INVALIDES') setError('mot_de_passe_actuel', { type: 'serveur', message: 'Mot de passe actuel incorrect.' })
      else afficherErreursChamps(e, setError)
    },
  })
  const erreur = changement.error
  const erreurGenerale = erreur && erreur.code !== 'IDENTIFIANTS_INVALIDES' && Object.keys(erreur.champs).length === 0
  return (
    <form noValidate onSubmit={handleSubmit(soumettreUneFois(changement))} aria-busy={changement.isPending} className="parametres__mot-de-passe">
      {erreurGenerale && <p className="bandeau-erreur" role="alert">{MESSAGES_ERREUR[erreur.code] ?? erreur.message}</p>}
      <Champ libelle="Mot de passe actuel" obligatoire erreur={errors.mot_de_passe_actuel?.message}>
        <input type="password" autoComplete="current-password" {...register('mot_de_passe_actuel', OBLIGATOIRE)} />
      </Champ>
      <Champ libelle="Nouveau mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`} erreur={errors.nouveau_mot_de_passe?.message}>
        <input type="password" autoComplete="new-password" {...register('nouveau_mot_de_passe', regleMotDePasse)} />
      </Champ>
      <Champ libelle="Confirmer le nouveau mot de passe" obligatoire erreur={errors.confirmation?.message}>
        <input type="password" autoComplete="new-password" {...register('confirmation', regleConfirmation(getValues, 'nouveau_mot_de_passe'))} />
      </Champ>
      <Bouton type="submit">{changement.isPending ? 'Envoi…' : 'Changer le mot de passe'}</Bouton>
      <p className="message-succes" role="status">
        {changement.isSuccess ? 'Mot de passe changé. Les autres sessions ont été fermées.' : ''}
      </p>
    </form>
  )
}
