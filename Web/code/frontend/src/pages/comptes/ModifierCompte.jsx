import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale, OBLIGATOIRE } from '../acces/formulaire.js'
import './ModifierCompte.css'

export default function ModifierCompte({ compte, devises, modification, designation, ajout, reactivation }) {
  const c = compte.data
  const titre = useRef(null)
  const enCours = [modification, designation, ajout, reactivation].some(operation => operation.isPending)

  useEffect(() => {
    if (reactivation.isSuccess && c?.actif && document.activeElement === document.body) titre.current?.focus()
  }, [reactivation.isSuccess, c?.actif])

  return (
    <section className="modifier-compte" aria-labelledby="titre-modifier-compte">
      <header className="modifier-compte__entete">
        <Link to="/comptes">Retour aux comptes</Link>
        <h1 id="titre-modifier-compte" ref={titre} tabIndex={-1}>
          {c ? `Modifier « ${c.nom} »` : 'Modifier le compte'}
        </h1>
        {c && (
          <div className="modifier-compte__badges">
            <Badge ton={c.actif ? 'succes' : 'neutre'}>{c.actif ? 'Actif' : 'Désactivé'}</Badge>
            {c.est_epargne && <Badge ton="info">Épargne</Badge>}
          </div>
        )}
        {reactivation.isSuccess && <p className="modifier-compte__succes" role="status">Compte réactivé.</p>}
      </header>
      <EtatRequete requete={compte} chargement="Chargement du compte…" />
      {compte.isError && c && <p className="legende" role="status">Dernières données chargées. L’actualisation a échoué.</p>}
      {c && (
        <div className="modifier-compte__grille">
          {c.actif ? (
            <>
              <FormulaireIdentite compte={c} modification={modification} enCours={enCours} />
              <Epargne compte={c} designation={designation} enCours={enCours} />
            </>
          ) : (
            <Carte balise="section" className="modifier-compte__pleine" aria-labelledby="titre-compte-inactif">
              <h2 id="titre-compte-inactif">Compte désactivé</h2>
              <p>Ce compte est désactivé. Réactivez-le pour modifier ses informations ou ajouter une devise. Son historique est conservé.</p>
              {reactivation.isError && <Alerte ton="danger">{messageErreur(reactivation.error)}</Alerte>}
              <Bouton onClick={() => { if (!enCours) reactivation.mutate() }}
                aria-disabled={enCours || undefined} aria-busy={reactivation.isPending || undefined}>
                {reactivation.isPending ? 'Réactivation…' : 'Réactiver le compte'}
              </Bouton>
            </Carte>
          )}
          <Devises compte={c} devises={devises} ajout={ajout} enCours={enCours} />
        </div>
      )}
    </section>
  )
}

function FormulaireIdentite({ compte, modification, enCours }) {
  const { register, control, handleSubmit, setError, reset, formState: { errors, defaultValues } } = useForm({
    defaultValues: { nom: compte.nom, type_compte: compte.type_compte },
  })
  const [nom, type] = useWatch({ control, name: ['nom', 'type_compte'] })
  const modifie = nom.trim() !== defaultValues.nom || type !== defaultValues.type_compte
  const generale = erreurGenerale(modification.error)

  function enregistrer(valeurs) {
    if (!modifie || enCours) return
    modification.mutate({ nom: valeurs.nom.trim(), type_compte: valeurs.type_compte }, {
      onSuccess: enregistre => reset({ nom: enregistre.nom, type_compte: enregistre.type_compte }),
      onError: erreur => afficherErreursChamps(erreur, setError),
    })
  }

  return (
    <Carte balise="form" className="modifier-compte__identite" aria-labelledby="titre-identite-compte"
      noValidate onSubmit={handleSubmit(enregistrer)}>
      <h2 id="titre-identite-compte">Informations du compte</h2>
      {generale && <Alerte ton="danger">{messageErreur(generale)}</Alerte>}
      <fieldset className="modifier-compte__champs" disabled={modification.isPending}>
        <Champ libelle="Nom du compte" obligatoire erreur={errors.nom?.message}>
          <input autoComplete="off" maxLength={100} {...register('nom', {
            ...OBLIGATOIRE, validate: v => v.trim() !== '' || 'Champ obligatoire.',
          })} />
        </Champ>
        <Champ libelle="Type de compte" aide="Le type Épargne classe automatiquement les fonds dans l’épargne." erreur={errors.type_compte?.message}>
          <select {...register('type_compte')}>
            {Object.entries(TYPES_COMPTE).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
          </select>
        </Champ>
      </fieldset>
      <div className="modifier-compte__actions">
        <p className="modifier-compte__succes" role="status">{modification.isSuccess && !modifie ? 'Enregistré.' : ''}</p>
        <Bouton type="submit" disabled={!modifie && !modification.isSuccess}
          aria-disabled={enCours || !modifie || undefined} aria-busy={modification.isPending || undefined}>
          {modification.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Bouton>
      </div>
    </Carte>
  )
}

function Epargne({ compte, designation, enCours }) {
  const verrouille = compte.type_compte === 'EPARGNE'
  return (
    <Carte balise="section" aria-labelledby="titre-epargne">
      <h2 id="titre-epargne">Épargne</h2>
      {verrouille ? (
        <p>Les fonds de ce compte sont classés dans l’épargne en raison de son type. Changez son type pour pouvoir retirer cette qualité.</p>
      ) : (
        <>
          <p>
            {compte.est_epargne
              ? 'Les fonds sont classés dans l’épargne. Pour retirer cette qualité, le compte doit être vide et sans objectif d’épargne en cours.'
              : 'Le classement dans l’épargne exclut ces fonds du calcul de l’argent disponible.'}
          </p>
          {designation.isError && <Alerte ton="danger">{messageErreur(designation.error)}</Alerte>}
          {designation.isSuccess && (
            <p className="modifier-compte__succes" role="status">
              {compte.est_epargne ? 'Le compte est classé dans l’épargne.' : 'Qualité d’épargne retirée.'}
            </p>
          )}
          <Bouton variante="secondaire" onClick={() => { if (!enCours) designation.mutate(!compte.est_epargne) }}
            aria-disabled={enCours || undefined} aria-busy={designation.isPending || undefined}>
            {designation.isPending ? 'Mise à jour…' : compte.est_epargne ? 'Retirer la qualité d’épargne' : 'En faire un compte d’épargne'}
          </Bouton>
        </>
      )}
    </Carte>
  )
}

function Devises({ compte, devises, ajout, enCours }) {
  const titre = useRef(null)
  const libres = (devises.data ?? []).filter(d => d.active && !compte.devises.some(ligne => ligne.devise === d.code))

  useEffect(() => {
    if (ajout.isSuccess && document.activeElement === document.body) titre.current?.focus()
  }, [ajout.isSuccess])

  return (
    <Carte balise="section" className="modifier-compte__pleine" aria-labelledby="titre-devises">
      <h2 id="titre-devises" ref={titre} tabIndex={-1}>Devises tenues</h2>
      <ul className="modifier-compte__devises" role="list">
        {compte.devises.map(ligne => (
          <li key={ligne.devise}>
            <h3>{ligne.devise}</h3>
            <dl>
              <div><dt>Solde actuel</dt><dd><Montant {...ligne.solde} /></dd></div>
              <div><dt>Solde de départ</dt><dd>{ligne.solde_initial
                ? <Montant {...ligne.solde_initial} /> : 'Indisponible'}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
      {compte.actif && (
        <div className="modifier-compte__ajout">
          <EtatRequete requete={devises} chargement="Chargement des devises disponibles…" />
          {devises.isError && devises.data && <p className="legende" role="status">Dernière liste de devises chargée. L’actualisation a échoué.</p>}
          {ajout.isSuccess && (
            <p className="modifier-compte__succes" role="status">{ajout.data.devise} ajoutée au compte.</p>
          )}
          {libres.length > 0 && <AjoutDevise key={libres.map(d => d.code).join()} libres={libres} ajout={ajout} enCours={enCours} />}
          {devises.data && !libres.length && <p className="legende">Aucune autre devise active à ajouter.</p>}
        </div>
      )}
    </Carte>
  )
}

function AjoutDevise({ libres, ajout, enCours }) {
  const [devise, setDevise] = useState(libres[0].code)
  const [solde, setSolde] = useState(null)
  const champs = ajout.error?.champs ?? {}
  const generale = erreurGenerale(ajout.error)
  const decimales = libres.find(d => d.code === devise).decimales

  function soumettre(e) {
    e.preventDefault()
    if (!enCours) ajout.mutate({ devise, solde_initial: solde ?? '0' })
  }

  return (
    <form aria-labelledby="titre-ajout-devise" noValidate onSubmit={soumettre}>
      <h3 id="titre-ajout-devise">Ajouter une devise</h3>
      <p className="legende">Une devise ajoutée reste liée au compte. Son solde de départ est définitif. Laissez le champ vide pour partir de zéro.</p>
      {generale && <Alerte ton="danger">{messageErreur(generale)}</Alerte>}
      <div className="modifier-compte__saisie-devise">
        <fieldset className="modifier-compte__champs" disabled={ajout.isPending}>
          <Champ libelle="Devise à ajouter" erreur={champs.devise}>
            <select value={devise} onChange={e => { ajout.reset(); setDevise(e.target.value); setSolde(null) }}>
              {libres.map(d => <option key={d.code} value={d.code}>{d.code}</option>)}
            </select>
          </Champ>
          <Champ libelle="Solde de départ" erreur={champs.solde_initial}>
            <MontantInput key={devise} decimales={decimales} placeholder="0" onChange={valeur => { ajout.reset(); setSolde(valeur) }} />
          </Champ>
        </fieldset>
        <Bouton type="submit" variante="secondaire" aria-disabled={enCours || undefined} aria-busy={ajout.isPending || undefined}>
          {ajout.isPending ? 'Ajout…' : 'Ajouter'}
        </Bouton>
      </div>
    </form>
  )
}
