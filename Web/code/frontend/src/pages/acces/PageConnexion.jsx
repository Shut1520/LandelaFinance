import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { useDefinirSession } from '../../hooks/useSession.js'
import { connecter } from '../../services/auth.js'
import { messageConnexion } from '../../utils/libelles.js'
import CarteAcces from './CarteAcces.jsx'
import { OBLIGATOIRE, soumettreUneFois } from './formulaire.js'

/** Connexion (AUT-02). L'erreur n'apparaît qu'après un échec, en tête du formulaire. */
export default function PageConnexion({ onMotDePasseOublie }) {
  const definirSession = useDefinirSession()
  const { register, handleSubmit, formState: { errors } } = useForm()
  const connexion = useMutation({ mutationFn: connecter, onSuccess: definirSession })
  return (
    <CarteAcces titreOnglet="Connexion">
      <form noValidate onSubmit={handleSubmit(soumettreUneFois(connexion))} aria-busy={connexion.isPending}>
        {connexion.error && <p className="bandeau-erreur" role="alert">{messageConnexion(connexion.error)}</p>}
        <Champ libelle="Nom d’utilisateur" obligatoire erreur={errors.nom_utilisateur?.message}>
          <input autoComplete="username" {...register('nom_utilisateur', OBLIGATOIRE)} />
        </Champ>
        <Champ libelle="Mot de passe" obligatoire erreur={errors.mot_de_passe?.message}>
          <input type="password" autoComplete="current-password" {...register('mot_de_passe', OBLIGATOIRE)} />
        </Champ>
        <Bouton type="submit" className="acces__envoyer">{connexion.isPending ? 'Connexion…' : 'Se connecter'}</Bouton>
      </form>
      <Bouton variante="lien" className="acces__lien" onClick={onMotDePasseOublie}>
        Mot de passe oublié ? Utiliser le code de récupération
      </Bouton>
    </CarteAcces>
  )
}
