import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { recupererAcces } from '../../services/auth.js'
import { messageConnexion } from '../../utils/libelles.js'
import {
  afficherErreursChamps, erreurGenerale, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse, soumettreUneFois,
} from './formulaire.js'
import CarteAcces from './CarteAcces.jsx'

/**
 * Récupération de l'accès (AUT-06) : nouveau mot de passe et nouveau code.
 * Le nouveau code part aussitôt vers la garde de session, qui l'affiche une fois.
 */
export default function PageRecuperation({ onCodeRecu, onRetour }) {
  const { register, handleSubmit, setError, getValues, formState: { errors } } = useForm()
  const recuperation = useMutation({
    mutationFn: ({ code_recuperation, nouveau_mot_de_passe }) => recupererAcces({ code_recuperation, nouveau_mot_de_passe }),
    onSuccess: (reponse) => onCodeRecu(reponse.nouveau_code_recuperation),
    onError: (e) => afficherErreursChamps(e, setError),
  })
  const generale = erreurGenerale(recuperation.error)
  return (
    <CarteAcces titre="Retrouver l’accès" intro="Saisissez le code de récupération noté à la création de l’accès, puis choisissez un nouveau mot de passe.">
      <form noValidate onSubmit={handleSubmit(soumettreUneFois(recuperation))} aria-busy={recuperation.isPending}>
        {generale && <p className="bandeau-erreur" role="alert">{messageConnexion(generale)}</p>}
        <Champ libelle="Code de récupération" obligatoire erreur={errors.code_recuperation?.message}>
          <input autoComplete="off" spellCheck={false} {...register('code_recuperation', OBLIGATOIRE)} />
        </Champ>
        <Champ libelle="Nouveau mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`} erreur={errors.nouveau_mot_de_passe?.message}>
          <input type="password" autoComplete="new-password" {...register('nouveau_mot_de_passe', regleMotDePasse)} />
        </Champ>
        <Champ libelle="Confirmer le mot de passe" obligatoire erreur={errors.confirmation?.message}>
          <input type="password" autoComplete="new-password" {...register('confirmation', regleConfirmation(getValues, 'nouveau_mot_de_passe'))} />
        </Champ>
        <Bouton type="submit" className="acces__envoyer">{recuperation.isPending ? 'Envoi…' : 'Changer le mot de passe'}</Bouton>
      </form>
      <Bouton variante="lien" className="acces__lien" onClick={onRetour}>Retour à la connexion</Bouton>
    </CarteAcces>
  )
}
