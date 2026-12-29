import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { messageConnexion } from '../../utils/libelles.js'
import CarteAcces from './CarteAcces.jsx'
import { OBLIGATOIRE } from './formulaire.js'
import './Connexion.css'

export default function Connexion({ surConnecter, onMotDePasseOublie, focusTitre }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm()
  const [erreurConnexion, setErreurConnexion] = useState('')
  const [enCours, setEnCours] = useState(false)
  const tentative = useRef(false)

  async function soumettre(identifiants) {
    if (tentative.current) return
    tentative.current = true
    setErreurConnexion('')
    setEnCours(true)
    try {
      await surConnecter(identifiants)
      reset()
    } catch (erreur) {
      setErreurConnexion(messageConnexion(erreur))
    } finally {
      tentative.current = false
      setEnCours(false)
    }
  }

  return (
    <CarteAcces titre="Connexion" afficherMarque focusTitre={focusTitre}
      intro="Utilisez le nom d’utilisateur choisi à la création de votre accès.">
      <form className="acces__formulaire" noValidate aria-busy={enCours}
        onChange={() => { if (erreurConnexion) setErreurConnexion('') }}
        onSubmit={e => {
          e.preventDefault()
          if (!tentative.current) void handleSubmit(soumettre)(e)
        }}>
        {erreurConnexion && <Alerte ton="danger">{erreurConnexion}</Alerte>}
        <Champ libelle="Nom d’utilisateur" obligatoire erreur={errors.nom_utilisateur?.message}>
          <input autoComplete="username" autoCapitalize="none" spellCheck={false} readOnly={enCours}
            {...register('nom_utilisateur', OBLIGATOIRE)} />
        </Champ>
        <Champ libelle="Mot de passe" obligatoire erreur={errors.mot_de_passe?.message}>
          <input type="password" autoComplete="current-password" readOnly={enCours}
            {...register('mot_de_passe', OBLIGATOIRE)} />
        </Champ>
        <Bouton type="submit" aria-disabled={enCours || undefined} aria-busy={enCours || undefined}>
          Se connecter
        </Bouton>
      </form>
      <p className={enCours ? 'acces__statut' : 'visuellement-cache'} role="status">
        {enCours ? 'Connexion en cours…' : ''}
      </p>
      <div className="connexion__recuperation">
        <Bouton variante="lien" disabled={enCours} onClick={onMotDePasseOublie}>Mot de passe oublié ?</Bouton>
      </div>
    </CarteAcces>
  )
}
