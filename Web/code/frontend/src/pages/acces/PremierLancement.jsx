import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { messageErreur } from '../../utils/libelles.js'
import CarteAcces from './CarteAcces.jsx'
import CodeRecuperation from './CodeRecuperation.jsx'
import {
  afficherErreursChamps, LONGUEUR_MIN_MOT_DE_PASSE, OBLIGATOIRE, regleConfirmation, regleMotDePasse,
} from './formulaire.js'

function FormulaireCreationAcces({ surCreer }) {
  const { register, handleSubmit, setError, getValues, formState: { errors } } = useForm()
  const [erreurCreation, setErreurCreation] = useState('')
  const [enCours, setEnCours] = useState(false)
  const tentative = useRef(false)

  async function soumettre({ nom_utilisateur, mot_de_passe }) {
    if (tentative.current) return
    tentative.current = true
    setErreurCreation('')
    setEnCours(true)
    try {
      await surCreer({ nom_utilisateur, mot_de_passe })
    } catch (erreur) {
      if (!afficherErreursChamps(erreur, setError)) setErreurCreation(messageErreur(erreur))
    } finally {
      tentative.current = false
      setEnCours(false)
    }
  }

  return (
    <>
      <form className="acces__formulaire" noValidate aria-busy={enCours}
        onChange={() => { if (erreurCreation) setErreurCreation('') }}
        onSubmit={e => {
          e.preventDefault()
          if (!tentative.current) void handleSubmit(soumettre)(e)
        }}>
        {erreurCreation && <Alerte ton="danger">{erreurCreation}</Alerte>}
        <Champ libelle="Nom d’utilisateur" obligatoire erreur={errors.nom_utilisateur?.message}>
          <input autoComplete="username" autoCapitalize="none" spellCheck={false} readOnly={enCours}
            {...register('nom_utilisateur', OBLIGATOIRE)} />
        </Champ>
        <Champ libelle="Mot de passe" obligatoire aide={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`}
          erreur={errors.mot_de_passe?.message}>
          <input type="password" autoComplete="new-password" readOnly={enCours}
            {...register('mot_de_passe', regleMotDePasse)} />
        </Champ>
        <Champ libelle="Confirmer le mot de passe" obligatoire erreur={errors.confirmation?.message}>
          <input type="password" autoComplete="new-password" readOnly={enCours}
            {...register('confirmation', regleConfirmation(getValues, 'mot_de_passe'))} />
        </Champ>
        <Bouton type="submit" aria-disabled={enCours || undefined} aria-busy={enCours || undefined}>
          Créer l’accès
        </Bouton>
      </form>
      <p className={enCours ? 'acces__statut' : 'visuellement-cache'} role="status">
        {enCours ? 'Création de l’accès en cours…' : ''}
      </p>
    </>
  )
}

export default function PremierLancement({ code, surCreer, surTerminer }) {
  return (
    <CarteAcces titre={code ? 'Accès créé' : 'Créer votre accès'} titreOnglet="Premier lancement" afficherMarque large
      intro={code ? undefined : 'Choisissez le nom d’utilisateur et le mot de passe de votre accès à LandelaFinance.'}>
      {code
        ? <CodeRecuperation code={code} libelleContinuer="Continuer vers LandelaFinance" onContinuer={surTerminer} />
        : <FormulaireCreationAcces surCreer={surCreer} />}
    </CarteAcces>
  )
}
