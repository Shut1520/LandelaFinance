import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { messageConnexion } from '../../utils/libelles.js'
import CarteAcces from './CarteAcces.jsx'
import CodeRecuperation from './CodeRecuperation.jsx'
import {
  afficherErreursChamps, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse,
} from './formulaire.js'

function FormulaireRecuperation({ surRecuperer, surRetour }) {
  const { register, handleSubmit, getValues, setError, formState: { errors } } = useForm()
  const [erreurRecuperation, setErreurRecuperation] = useState('')
  const [enCours, setEnCours] = useState(false)
  const tentative = useRef(false)

  async function soumettre({ code_recuperation, nouveau_mot_de_passe }) {
    if (tentative.current) return
    tentative.current = true
    setErreurRecuperation('')
    setEnCours(true)
    try {
      await surRecuperer({ code_recuperation, nouveau_mot_de_passe })
    } catch (erreur) {
      if (erreur.code === 'IDENTIFIANTS_INVALIDES') {
        setError('code_recuperation', { type: 'serveur', message: 'Code de récupération incorrect.' }, { shouldFocus: true })
      } else if (!afficherErreursChamps(erreur, setError)) {
        setErreurRecuperation(messageConnexion(erreur))
      }
    } finally {
      tentative.current = false
      setEnCours(false)
    }
  }

  return (
    <>
      <form className="acces__formulaire" noValidate aria-busy={enCours}
        onChange={() => { if (erreurRecuperation) setErreurRecuperation('') }}
        onSubmit={e => {
          e.preventDefault()
          if (!tentative.current) void handleSubmit(soumettre)(e)
        }}>
        {erreurRecuperation && <Alerte ton="danger">{erreurRecuperation}</Alerte>}
        <Champ libelle="Code de récupération" obligatoire erreur={errors.code_recuperation?.message}>
          <input autoComplete="off" spellCheck={false} autoCapitalize="none" readOnly={enCours}
            {...register('code_recuperation', OBLIGATOIRE)} />
        </Champ>
        <Champ libelle="Nouveau mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`}
          erreur={errors.nouveau_mot_de_passe?.message}>
          <input type="password" autoComplete="new-password" readOnly={enCours}
            {...register('nouveau_mot_de_passe', regleMotDePasse)} />
        </Champ>
        <Champ libelle="Confirmer le mot de passe" obligatoire erreur={errors.confirmation?.message}>
          <input type="password" autoComplete="new-password" readOnly={enCours}
            {...register('confirmation', regleConfirmation(getValues, 'nouveau_mot_de_passe'))} />
        </Champ>
        <Bouton type="submit" aria-disabled={enCours || undefined} aria-busy={enCours || undefined}>
          Changer le mot de passe
        </Bouton>
      </form>
      <p className={enCours ? 'acces__statut' : 'visuellement-cache'} role="status">
        {enCours ? 'Changement du mot de passe en cours…' : ''}
      </p>
      <Bouton variante="lien" className="acces__lien" disabled={enCours} onClick={surRetour}>Retour à la connexion</Bouton>
    </>
  )
}

export default function RecuperationAcces({ nouveauCode, surRecuperer, surRetour }) {
  if (nouveauCode) {
    return (
      <CarteAcces titre="Accès retrouvé" afficherMarque large
        intro="Votre mot de passe a été changé. L’ancien code de récupération est invalide.">
        <CodeRecuperation code={nouveauCode} libelleContinuer="Retour à la connexion" onContinuer={surRetour} />
      </CarteAcces>
    )
  }

  return (
    <CarteAcces titre="Retrouver l’accès" afficherMarque large focusTitre
      intro="Saisissez le code noté lors de la création ou de la dernière récupération de votre accès.">
      <FormulaireRecuperation surRecuperer={surRecuperer} surRetour={surRetour} />
    </CarteAcces>
  )
}
