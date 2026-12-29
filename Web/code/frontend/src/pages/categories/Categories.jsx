import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Tableau from '../../components/Tableau.jsx'
import { messageErreur } from '../../utils/libelles.js'
import './Categories.css'

const SENS = { DEPENSE: 'Dépenses', REVENU: 'Revenus' }
const ETATS = { actifs: 'Actives', desactivees: 'Désactivées', toutes: 'Toutes' }
const PETIT_ECRAN = '(width < 768px)'

function suivreLargeur(actualiser) {
  const media = window.matchMedia?.(PETIT_ECRAN)
  media?.addEventListener('change', actualiser)
  return () => media?.removeEventListener('change', actualiser)
}

function lireLargeur() {
  return window.matchMedia?.(PETIT_ECRAN).matches ?? false
}

export default function Categories({
  categories, sens, etat, choisirSens, choisirEtat, creation, modification, desactivation, reactivation,
}) {
  const [dialogue, ouvrirDialogue] = useState(null)
  const [message, annoncer] = useState('')
  const filtreActif = useRef(null)
  const enCours = [creation, modification, desactivation, reactivation].some(operation => operation.isPending)

  useEffect(() => {
    if (!message) return
    // Laisser le dialogue restaurer le focus avant de traiter la disparition de sa ligne.
    const minuterie = setTimeout(() => {
      if (document.activeElement === document.body) filtreActif.current?.focus()
    }, 0)
    return () => clearTimeout(minuterie)
  }, [message])

  function ouvrir(action, categorie, mutation) {
    annoncer('')
    reactivation.reset()
    mutation.reset()
    ouvrirDialogue({ action, categorie })
  }

  function terminer(texte) {
    ouvrirDialogue(null)
    annoncer(texte)
  }

  function changerFiltre(choisir, valeur) {
    annoncer('')
    if (!reactivation.isPending) reactivation.reset()
    choisir(valeur)
  }

  const actions = {
    renommer: categorie => ouvrir('renommer', categorie, modification),
    desactiver: categorie => ouvrir('desactiver', categorie, desactivation),
    reactiver: categorie => {
      annoncer('')
      reactivation.mutate(categorie.id, { onSuccess: () => terminer(`« ${categorie.nom} » réactivée.`) })
    },
    enCours,
    reactivationEnCours: reactivation.isPending ? reactivation.variables : null,
  }
  const cible = dialogue?.categorie

  return (
    <div className="categories">
      <h1>Catégories</h1>
      <div className="categories__filtres" role="group" aria-label="Sens des catégories">
        {Object.entries(SENS).map(([cle, texte]) => (
          <Bouton key={cle} variante="secondaire" aria-pressed={sens === cle} onClick={() => {
            if (sens !== cle && !creation.isPending) creation.reset()
            changerFiltre(choisirSens, cle)
          }}>
            {texte}
          </Bouton>
        ))}
      </div>
      <div className="categories__grille">
        <CreationCategorie sens={sens} etat={etat} creation={creation} enCours={enCours} />
        <section className="categories__registre" aria-labelledby="titre-registre-categories">
          <h2 id="titre-registre-categories">{sens === 'DEPENSE' ? 'Catégories de dépenses' : 'Catégories de revenus'}</h2>
          <div className="categories__filtres" role="group" aria-label="État des catégories">
            {Object.entries(ETATS).map(([cle, texte]) => (
              <Bouton key={cle} variante="secondaire" aria-pressed={etat === cle}
                ref={etat === cle ? filtreActif : undefined} onClick={() => changerFiltre(choisirEtat, cle)}>
                {texte}
              </Bouton>
            ))}
          </div>
          <EtatRequete requete={categories} chargement="Chargement des catégories…" />
          {categories.isError && categories.data && (
            <p className="legende" role="status">Dernières catégories chargées. L’actualisation a échoué.</p>
          )}
          {message && <p className="categories__succes" role="status">{message}</p>}
          {reactivation.isError && <Alerte ton="danger">{messageErreur(reactivation.error)}</Alerte>}
          {categories.data?.length === 0 && <EtatVide>Aucune catégorie dans cette vue.</EtatVide>}
          {categories.data?.length > 0 && <RegistreCategories liste={categories.data} actions={actions} />}
        </section>
      </div>
      {dialogue?.action === 'renommer' && (
        <Renommage categorie={cible} modification={modification} fermer={() => ouvrirDialogue(null)}
          terminer={nom => terminer(`« ${cible.nom} » renommée en « ${nom} ».`)} />
      )}
      {dialogue?.action === 'desactiver' && (
        <ConfirmDialog ouvert focusSurTitre titre={`Désactiver « ${cible.nom} » ?`}
          libelleConfirmer="Désactiver" enCours={desactivation.isPending} onAnnuler={() => ouvrirDialogue(null)}
          onConfirmer={() => {
            if (!desactivation.isPending) desactivation.mutate(cible.id, {
              onSuccess: () => terminer(`« ${cible.nom} » désactivée.`),
            })
          }}>
          <p>Les opérations existantes garderont cette catégorie. Elle ne sera plus proposée aux nouvelles saisies.</p>
          {desactivation.isError && <Alerte ton="danger">{messageErreur(desactivation.error)}</Alerte>}
        </ConfirmDialog>
      )}
    </div>
  )
}

function CreationCategorie({ sens, etat, creation, enCours }) {
  const [ouvert, setOuvert] = useState(true)
  const [nom, saisir] = useState('')
  const erreurNom = creation.error?.champs?.nom

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !nom.trim()) return
    creation.mutate({ nom: nom.trim(), sens }, { onSuccess: () => saisir('') })
  }

  return (
    <Carte balise="details" className="categories__creation" open={ouvert}
      onToggle={e => setOuvert(e.currentTarget.open)}>
      <summary><h2 id="titre-nouvelle-categorie">Nouvelle catégorie</h2></summary>
      <form noValidate onSubmit={soumettre} aria-labelledby="titre-nouvelle-categorie">
        {creation.isError && !erreurNom && <Alerte ton="danger">{messageErreur(creation.error)}</Alerte>}
        <Champ libelle="Nom" obligatoire erreur={erreurNom}>
          <input value={nom} maxLength={100} autoComplete="off" disabled={creation.isPending}
            onChange={e => { creation.reset(); saisir(e.target.value) }} />
        </Champ>
        <Bouton type="submit" disabled={!nom.trim() && !creation.isSuccess}
          aria-disabled={enCours || !nom.trim() || undefined} aria-busy={creation.isPending || undefined}>
          {creation.isPending ? 'Création…' : 'Créer la catégorie'}
        </Bouton>
        {creation.isSuccess && (
          <p className="categories__succes" role="status">
            « {creation.data.nom} » créée.{etat === 'desactivees' ? ' Elle est disponible dans les catégories actives.' : ''}
          </p>
        )}
      </form>
    </Carte>
  )
}

function Renommage({ categorie, modification, fermer, terminer }) {
  const [nom, saisir] = useState(categorie.nom)
  const possible = Boolean(nom.trim() && nom.trim().replace(/\s+/g, ' ') !== categorie.nom)
  const erreurNom = modification.error?.champs?.nom

  return (
    <ConfirmDialog ouvert focusSurTitre titre={`Renommer « ${categorie.nom} »`}
      libelleConfirmer="Renommer" libelleAnnuler="Annuler" enCours={modification.isPending}
      confirmationPossible={possible} onAnnuler={fermer} onConfirmer={() => {
        if (!modification.isPending && possible) modification.mutate({ id: categorie.id, nom: nom.trim() }, {
          onSuccess: resultat => terminer(resultat.nom),
        })
      }}>
      <Champ libelle="Nouveau nom" obligatoire erreur={erreurNom}>
        <input value={nom} maxLength={100} autoComplete="off" disabled={modification.isPending}
          onChange={e => { modification.reset(); saisir(e.target.value) }} />
      </Champ>
      {modification.isError && !erreurNom && <Alerte ton="danger">{messageErreur(modification.error)}</Alerte>}
    </ConfirmDialog>
  )
}

function RegistreCategories({ liste, actions }) {
  const mobile = useSyncExternalStore(suivreLargeur, lireLargeur, () => false)
  const lignes = liste.map(categorie => (
    <LigneCategorie categorie={categorie} key={categorie.id} actions={actions} mobile={mobile} />
  ))
  if (mobile) return <ul className="categories__liste" role="list" aria-label="Catégories">{lignes}</ul>

  return (
    <Tableau titre="Catégories" masquerTitre>
      <thead>
        <tr><th scope="col">Nom</th><th scope="col">Origine</th><th scope="col">État</th><th scope="col">Actions</th></tr>
      </thead>
      <tbody>{lignes}</tbody>
    </Tableau>
  )
}

function LigneCategorie({ categorie, actions, mobile }) {
  const origine = categorie.personnalisee ? 'Personnalisée' : 'Par défaut'
  const etat = <Badge ton={categorie.active ? 'succes' : 'neutre'}>{categorie.active ? 'Active' : 'Désactivée'}</Badge>
  const commandes = categorie.personnalisee && <ActionsCategorie categorie={categorie} {...actions} />

  if (mobile) return (
    <li>
      <strong>{categorie.nom}</strong>
      <div className="categories__identifiants"><span className="legende">{origine}</span>{etat}</div>
      {commandes}
    </li>
  )

  return (
    <tr>
      <th scope="row">{categorie.nom}</th>
      <td>{origine}</td>
      <td>{etat}</td>
      <td>{commandes || <><span aria-hidden="true">—</span><span className="visuellement-cache">Aucune action</span></>}</td>
    </tr>
  )
}

function ActionsCategorie({ categorie, renommer, desactiver, reactiver, enCours, reactivationEnCours }) {
  const libelle = categorie.active ? 'Désactiver' : 'Réactiver'
  const basculer = categorie.active ? desactiver : reactiver
  const attente = reactivationEnCours === categorie.id

  return (
    <div className="categorie__actions">
      <Bouton variante="lien" aria-label={`Renommer ${categorie.nom}`} aria-disabled={enCours || undefined}
        onClick={() => { if (!enCours) renommer(categorie) }}>
        Renommer
      </Bouton>
      <Bouton variante="lien" aria-label={`${libelle} ${categorie.nom}`} aria-disabled={enCours || undefined}
        aria-busy={attente || undefined} onClick={() => { if (!enCours) basculer(categorie) }}>
        {attente ? 'Réactivation…' : libelle}
      </Bouton>
    </div>
  )
}
