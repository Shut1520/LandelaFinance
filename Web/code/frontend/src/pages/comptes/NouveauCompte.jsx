import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale, OBLIGATOIRE } from '../acces/formulaire.js'
import LignesDevises from './LignesDevises.jsx'
import './NouveauCompte.css'

export default function NouveauCompte({ devises, creation }) {
  const actives = (devises.data ?? []).filter(devise => devise.active)
  return (
    <section className="nouveau-compte" aria-labelledby="titre-nouveau-compte">
      <header className="nouveau-compte__entete">
        <Link to="/comptes">Retour aux comptes</Link>
        <h1 id="titre-nouveau-compte">Nouveau compte</h1>
      </header>
      <EtatRequete requete={devises} chargement="Chargement des devises…" />
      {actives.length > 0 && <FormulaireCompte devises={actives} creation={creation} />}
      {devises.data && actives.length === 0 && (
        <Alerte ton="danger">Aucune devise active. Un compte doit tenir au moins une devise.</Alerte>
      )}
    </section>
  )
}

function FormulaireCompte({ devises, creation }) {
  const { register, control, handleSubmit, setValue, setFocus, setError, formState: { errors } } = useForm({
    defaultValues: { nom: '', type_compte: 'ESPECES', est_epargne: false, devises: [{ devise: devises[0].code, solde_initial: null }] },
  })
  const typeEpargne = useWatch({ control, name: 'type_compte' }) === 'EPARGNE'
  const generale = erreurGenerale(creation.error)

  function soumettre(valeurs) {
    if (creation.isPending) return
    creation.mutate({
      nom: valeurs.nom.trim(),
      type_compte: valeurs.type_compte,
      est_epargne: valeurs.type_compte === 'EPARGNE' || valeurs.est_epargne,
      devises: valeurs.devises.map(devise => ({ devise: devise.devise, solde_initial: devise.solde_initial ?? '0' })),
    }, { onError: erreur => afficherErreursChamps(erreur, setError) })
  }

  return (
    <form className="nouveau-compte__grille" noValidate onSubmit={handleSubmit(soumettre)}>
      <Carte balise="div" className="nouveau-compte__saisie">
        {generale && <Alerte ton="danger">{messageErreur(generale)}</Alerte>}
        <fieldset className="nouveau-compte__champs" disabled={creation.isPending}>
          <legend>Informations du compte</legend>
          <div className="nouveau-compte__identite">
            <Champ libelle="Nom du compte" obligatoire erreur={errors.nom?.message}>
              <input autoComplete="off" maxLength={100} {...register('nom', { ...OBLIGATOIRE, validate: v => v.trim() !== '' || 'Champ obligatoire.' })} />
            </Champ>
            <Champ libelle="Type de compte" erreur={errors.type_compte?.message}>
              <select {...register('type_compte')}>
                {Object.entries(TYPES_COMPTE).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
              </select>
            </Champ>
          </div>
          {typeEpargne
            ? <p className="legende">Les fonds de ce compte sont classés dans l’épargne.</p>
            : (
              <label className="nouveau-compte__epargne">
                <input type="checkbox" {...register('est_epargne')} />
                Compte d’épargne (hors argent disponible)
              </label>
            )}
        </fieldset>
        <LignesDevises control={control} register={register} setValue={setValue} setFocus={setFocus}
          errors={errors} devises={devises} enCours={creation.isPending} />
      </Carte>
      <Carte balise="aside" className="nouveau-compte__aide" aria-labelledby="titre-aide-solde">
        <h2 id="titre-aide-solde">Comprendre le solde de départ</h2>
        <p>Indiquez l’argent déjà présent sur ce compte. Un champ vide correspond à zéro.</p>
        <p>L’argent reçu après la création s’enregistre comme un revenu. Les devises enregistrées restent liées au compte.</p>
      </Carte>
      <div className="nouveau-compte__actions">
        <Link className="bouton bouton--secondaire" to="/comptes">Annuler</Link>
        <Bouton type="submit" aria-disabled={creation.isPending || undefined} aria-busy={creation.isPending || undefined}>
          {creation.isPending ? 'Création…' : 'Créer le compte'}
        </Bouton>
      </div>
    </form>
  )
}
