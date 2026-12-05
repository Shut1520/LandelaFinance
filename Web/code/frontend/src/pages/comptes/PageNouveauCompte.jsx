import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES, creerCompte, lireDevises } from '../../services/comptes.js'
import { messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale, OBLIGATOIRE, soumettreUneFois } from '../acces/formulaire.js'
import LignesDevises from './LignesDevises.jsx'
import './Comptes.css'

/** Nouveau compte multi-devises (CPT-02, DEV-01). */
export default function PageNouveauCompte() {
  useTitrePage('Nouveau compte')
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises })
  const actives = (devises.data ?? []).filter((d) => d.active)
  return (
    <section className="comptes">
      <h1>Nouveau compte</h1>
      <EtatRequete requete={devises} />
      {actives.length > 0 && <FormulaireCompte devises={actives} />}
      {devises.data && actives.length === 0 && <p className="bandeau-erreur" role="alert">Aucune devise active : un compte doit tenir au moins une devise.</p>}
    </section>
  )
}

function FormulaireCompte({ devises }) {
  const client = useQueryClient()
  const naviguer = useNavigate()
  // Une clé par formulaire : un double envoi ou une relance après coupure ne crée qu'un compte (AR-14).
  const [cle] = useState(nouvelleCleIdempotence)
  const { register, control, handleSubmit, setValue, setFocus, setError, formState: { errors } } = useForm({
    defaultValues: { nom: '', type_compte: 'ESPECES', est_epargne: false, devises: [{ devise: devises[0].code, solde_initial: null }] },
  })
  const typeEpargne = useWatch({ control, name: 'type_compte' }) === 'EPARGNE'
  const creation = useMutation({
    mutationFn: (v) => creerCompte({
      nom: v.nom.trim(),
      type_compte: v.type_compte,
      est_epargne: typeEpargne || v.est_epargne,
      devises: v.devises.map((d) => ({ devise: d.devise, solde_initial: d.solde_initial ?? '0' })),
    }, cle),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: CLES.comptes })
      naviguer('/comptes')
    },
    onError: (e) => afficherErreursChamps(e, setError),
  })
  const generale = erreurGenerale(creation.error)
  return (
    <form className="formulaire-carte" noValidate onSubmit={handleSubmit(soumettreUneFois(creation))} aria-busy={creation.isPending}>
      {generale && <p className="bandeau-erreur" role="alert">{messageErreur(generale)}</p>}
      <Champ libelle="Nom du compte" obligatoire erreur={errors.nom?.message}>
        <input autoComplete="off" maxLength={100} {...register('nom', { ...OBLIGATOIRE, validate: (v) => v.trim() !== '' || 'Champ obligatoire.' })} />
      </Champ>
      <Champ libelle="Type de compte" erreur={errors.type_compte?.message}>
        <select {...register('type_compte')}>
          {Object.entries(TYPES_COMPTE).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
        </select>
      </Champ>
      {!typeEpargne && (
        <label className="case">
          <input type="checkbox" {...register('est_epargne')} />
          Compte d’épargne (ses fonds comptent dans l’épargne, pas dans l’argent disponible)
        </label>
      )}
      <LignesDevises control={control} register={register} setValue={setValue} setFocus={setFocus} errors={errors} devises={devises} />
      <p className="legende">
        Le solde de départ est enregistré comme un premier mouvement daté : le solde se calcule toujours à partir des
        mouvements. Une devise ajoutée ne pourra plus être retirée.
      </p>
      <div className="formulaire-actions">
        <Link to="/comptes">Annuler</Link>
        <Bouton type="submit">{creation.isPending ? 'Création…' : 'Créer le compte'}</Bouton>
      </div>
    </form>
  )
}
