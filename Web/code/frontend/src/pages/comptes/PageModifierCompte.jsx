import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import {
  ajouterDevise, CLES, designerEpargne, lireCompte, lireDevises, modifierCompte, reactiverCompte,
} from '../../services/comptes.js'
import { messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale, OBLIGATOIRE, soumettreUneFois } from '../acces/formulaire.js'
import './Comptes.css'

/** Modifier un compte (CPT-04), sa qualité d'épargne (CPT-08) et lui ajouter une devise (CPT-05). */
export default function PageModifierCompte() {
  const id = Number(useParams().id)
  // key : rien de la saisie d'un compte ne passe à un autre si l'adresse change.
  return <ModifierCompte key={id} id={id} />
}

function ModifierCompte({ id }) {
  useTitrePage('Modifier le compte')
  const compte = useQuery({ queryKey: CLES.compte(id), queryFn: () => lireCompte(id) })
  const c = compte.data
  return (
    <section className="comptes">
      <h1>{c ? `Modifier « ${c.nom} »` : 'Modifier le compte'}</h1>
      <p><Link to="/comptes">Retour aux comptes</Link></p>
      <EtatRequete requete={compte} />
      {c && !c.actif && <CompteInactif compte={c} />}
      {c && c.actif && (
        <>
          <FormulaireIdentite compte={c} />
          <Epargne compte={c} />
          <Devises compte={c} />
        </>
      )}
    </section>
  )
}

function useRafraichir(id) {
  const client = useQueryClient()
  return (compte) => {
    if (compte?.id) client.setQueryData(CLES.compte(id), compte)
    client.invalidateQueries({ queryKey: CLES.comptes })
  }
}

function CompteInactif({ compte }) {
  const rafraichir = useRafraichir(compte.id)
  const reactivation = useMutation({ mutationFn: () => reactiverCompte(compte.id), onSuccess: rafraichir })
  return (
    <div className="formulaire-carte">
      <p>Ce compte est désactivé : réactivez-le pour le modifier ou lui ajouter une devise.</p>
      {reactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(reactivation.error)}</p>}
      <Bouton onClick={() => { if (!reactivation.isPending) reactivation.mutate() }}>Réactiver le compte</Bouton>
    </div>
  )
}

function FormulaireIdentite({ compte }) {
  const rafraichir = useRafraichir(compte.id)
  const { register, handleSubmit, setError, reset, formState: { errors, isDirty } } = useForm({
    defaultValues: { nom: compte.nom, type_compte: compte.type_compte },
  })
  const modification = useMutation({
    mutationFn: (v) => modifierCompte(compte.id, { nom: v.nom.trim(), type_compte: v.type_compte }),
    // Le formulaire reprend les valeurs enregistrées (nom nettoyé compris) sans être remonté :
    // le message de succès reste visible et le focus reste sur le bouton.
    onSuccess: (enregistre) => { reset({ nom: enregistre.nom, type_compte: enregistre.type_compte }); rafraichir(enregistre) },
    onError: (e) => afficherErreursChamps(e, setError),
  })
  const generale = erreurGenerale(modification.error)
  return (
    <form className="formulaire-carte" noValidate onSubmit={handleSubmit(soumettreUneFois(modification))}>
      {generale && <p className="bandeau-erreur" role="alert">{messageErreur(generale)}</p>}
      <Champ libelle="Nom du compte" obligatoire erreur={errors.nom?.message}>
        <input autoComplete="off" maxLength={100} {...register('nom', { ...OBLIGATOIRE, validate: (v) => v.trim() !== '' || 'Champ obligatoire.' })} />
      </Champ>
      <Champ libelle="Type de compte" aide="Un compte de type Épargne devient un compte d’épargne." erreur={errors.type_compte?.message}>
        <select {...register('type_compte')}>
          {Object.entries(TYPES_COMPTE).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
        </select>
      </Champ>
      <div className="formulaire-actions">
        <span className="message-succes" role="status">{modification.isSuccess && !isDirty ? 'Enregistré.' : ''}</span>
        <Bouton type="submit" disabled={!isDirty}>Enregistrer</Bouton>
      </div>
    </form>
  )
}

function Epargne({ compte }) {
  const rafraichir = useRafraichir(compte.id)
  const designation = useMutation({ mutationFn: (valeur) => designerEpargne(compte.id, valeur), onSuccess: rafraichir })
  if (compte.type_compte === 'EPARGNE') return null
  return (
    <section className="formulaire-carte" aria-labelledby="titre-epargne">
      <h2 id="titre-epargne">Épargne</h2>
      <p className="legende">
        {compte.est_epargne
          ? 'Ce compte est un compte d’épargne : ses fonds comptent dans l’épargne. Il doit être vide pour perdre cette qualité.'
          : 'Désigner ce compte comme compte d’épargne : ses fonds compteront dans l’épargne, pas dans l’argent disponible.'}
      </p>
      {designation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(designation.error)}</p>}
      <Bouton variante="secondaire" onClick={() => { if (!designation.isPending) designation.mutate(!compte.est_epargne) }}>
        {compte.est_epargne ? 'Retirer la qualité d’épargne' : 'En faire un compte d’épargne'}
      </Bouton>
    </section>
  )
}

function Devises({ compte }) {
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises })
  const tenues = compte.devises.map((d) => d.devise)
  const libres = (devises.data ?? []).filter((d) => d.active && !tenues.includes(d.code))
  return (
    <section className="formulaire-carte" aria-labelledby="titre-devises">
      <h2 id="titre-devises">Devises tenues</h2>
      <ul className="liste-simple">
        {compte.devises.map((d) => (
          <li key={d.devise}>
            <Montant {...d.solde} /> <span className="legende">(solde de départ : <Montant {...d.solde_initial} />)</span>
          </li>
        ))}
      </ul>
      {libres.length > 0 && <AjoutDevise compte={compte} libres={libres} key={`${compte.id}:${libres.map((d) => d.code).join()}`} />}
      <p className="legende">Une devise ajoutée ne peut plus être retirée, et son solde de départ ne change plus.</p>
    </section>
  )
}

function AjoutDevise({ compte, libres }) {
  const rafraichir = useRafraichir(compte.id)
  const client = useQueryClient()
  const [devise, setDevise] = useState(libres[0].code)
  const [solde, setSolde] = useState(null)
  const [cle, setCle] = useState(nouvelleCleIdempotence)
  const ajout = useMutation({
    mutationFn: () => ajouterDevise(compte.id, { devise, solde_initial: solde ?? '0' }, cle),
    onSuccess: () => {
      setCle(nouvelleCleIdempotence())
      client.invalidateQueries({ queryKey: CLES.compte(compte.id) })
      rafraichir()
    },
  })
  const decimales = libres.find((d) => d.code === devise)?.decimales ?? 2
  const champs = ajout.error?.champs ?? {}
  const generale = erreurGenerale(ajout.error)
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!ajout.isPending) ajout.mutate() }}>
      {generale && <p className="bandeau-erreur" role="alert">{messageErreur(generale)}</p>}
      <div className="ligne-devise">
        <Champ libelle="Devise à ajouter" erreur={champs.devise}>
          <select value={devise} onChange={(e) => { ajout.reset(); setDevise(e.target.value); setSolde(null) }}>
            {libres.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
          </select>
        </Champ>
        <Champ libelle="Solde de départ" erreur={champs.solde_initial}>
          <MontantInput key={devise} decimales={decimales} placeholder="0" onChange={(v) => { ajout.reset(); setSolde(v) }} />
        </Champ>
        <Bouton type="submit" variante="secondaire">Ajouter</Bouton>
      </div>
    </form>
  )
}
