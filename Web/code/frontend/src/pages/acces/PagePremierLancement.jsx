import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { CLE_SESSION, creerAcces } from '../../services/auth.js'
import { MESSAGES_ERREUR } from '../../utils/libelles.js'
import CodeRecuperation from './CodeRecuperation.jsx'
import {
  afficherErreursChamps, erreurGenerale, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse, soumettreUneFois,
} from './formulaire.js'
import CarteAcces from './CarteAcces.jsx'

/**
 * Premier lancement (AUT-01). `acces` est la réponse du serveur tant que le code
 * de récupération n'a pas été noté : le formulaire reste alors figé au-dessus du code.
 */
export default function PagePremierLancement({ acces, onCree, onTerminer }) {
  const client = useQueryClient()
  const { register, handleSubmit, setError, getValues, formState: { errors } } = useForm()
  const creation = useMutation({
    mutationFn: ({ nom_utilisateur, mot_de_passe }) => creerAcces({ nom_utilisateur, mot_de_passe }),
    onSuccess: onCree,
    onError: (e) => {
      // L'accès existe déjà (réponse précédente perdue, autre onglet) : on relit l'état pour passer à la connexion.
      if (e.code === 'ACCES_EXISTANT') client.invalidateQueries({ queryKey: CLE_SESSION })
      else afficherErreursChamps(e, setError)
    },
  })
  const generale = erreurGenerale(creation.error)
  return (
    <CarteAcces titre="Bienvenue dans LandelaFinance" intro="Créez l’accès à votre application. Il n’y en a qu’un seul, sur ce poste.">
      <form noValidate onSubmit={handleSubmit(soumettreUneFois(creation))} aria-busy={creation.isPending}>
        {generale && <p className="bandeau-erreur" role="alert">{MESSAGES_ERREUR[generale.code] ?? generale.message}</p>}
        <fieldset disabled={Boolean(acces)} className="acces__champs">
          <Champ libelle="Nom d’utilisateur" obligatoire erreur={errors.nom_utilisateur?.message}>
            <input autoComplete="username" {...register('nom_utilisateur', OBLIGATOIRE)} />
          </Champ>
          <Champ libelle="Mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`} erreur={errors.mot_de_passe?.message}>
            <input type="password" autoComplete="new-password" {...register('mot_de_passe', regleMotDePasse)} />
          </Champ>
          <Champ libelle="Confirmer le mot de passe" obligatoire erreur={errors.confirmation?.message}>
            <input type="password" autoComplete="new-password" {...register('confirmation', regleConfirmation(getValues, 'mot_de_passe'))} />
          </Champ>
          <Bouton type="submit" className="acces__envoyer">{creation.isPending ? 'Création…' : 'Créer l’accès'}</Bouton>
        </fieldset>
      </form>
      {acces && (
        <>
          <hr className="acces__separateur" />
          <CodeRecuperation code={acces.code_recuperation} libelleContinuer="Continuer vers LandelaFinance" onContinuer={onTerminer} />
        </>
      )}
    </CarteAcces>
  )
}
