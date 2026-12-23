import Carte from '../../components/Carte.jsx'
import Badge from '../../components/Badge.jsx'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import {
  abandonnerObjectif, contribuerObjectif, creerObjectif, CLES_EPARGNE,
  listerObjectifs, lireSyntheseEpargne, modifierObjectif, retirerEpargne,
} from '../../services/epargne.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Epargne.css'

const STATUTS = {
  EN_COURS: 'En cours',
  ATTEINT: 'Atteint',
  ABANDONNE: 'Abandonné',
}

export default function PageEpargne() {
  useTitrePage('Épargne')
  const client = useQueryClient()
  const [statut, setStatut] = useState('')
  const rafraichirEpargne = () => {
    client.invalidateQueries({ queryKey: CLES_EPARGNE.racine })
    client.invalidateQueries({ queryKey: CLES_COMPTES.comptes })
    client.invalidateQueries({ queryKey: ['tableau-de-bord'] })
  }
  const comptes = useQuery({
    queryKey: CLES_COMPTES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const synthese = useQuery({
    queryKey: CLES_EPARGNE.synthese,
    queryFn: lireSyntheseEpargne,
  })
  const objectifs = useInfiniteQuery({
    queryKey: CLES_EPARGNE.objectifs(statut),
    queryFn: ({ pageParam }) => listerObjectifs({ statut: statut || undefined, curseur: pageParam, limite: 100 }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const comptesActifs = comptes.data?.elements ?? []
  const comptesEpargne = comptesActifs.filter((compte) => compte.est_epargne)
  const comptesDisponibles = comptesActifs.filter((compte) => !compte.est_epargne)

  return (
    <section className="epargne">
      <div className="entete-page">
        <h1>Épargne</h1>
      </div>

      <EtatRequete requete={synthese} chargement="Chargement de la synthèse…" />
      {synthese.data && <SyntheseEpargne synthese={synthese.data} />}

      <section aria-labelledby="titre-nouvel-objectif">
        <h2 id="titre-nouvel-objectif">Nouvel objectif</h2>
        <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
        {comptes.data && comptesEpargne.length === 0 && (
          <p>
            Créez ou désignez d’abord un compte d’épargne.{' '}
            <Link to="/comptes/nouveau">Créer un compte d’épargne</Link>
          </p>
        )}
        {comptesEpargne.length > 0 && (
          <FormulaireObjectif comptes={comptesEpargne} onSuccess={() => rafraichirEpargne()} />
        )}
      </section>

      <section aria-labelledby="titre-objectifs">
        <div className="epargne__entete-liste">
          <h2 id="titre-objectifs">Mes objectifs</h2>
          <Champ libelle="Filtrer par statut">
            <select value={statut} onChange={(e) => setStatut(e.target.value)}>
              <option value="">Tous</option>
              {Object.entries(STATUTS).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </Champ>
        </div>
        <EtatRequete requete={objectifs} chargement="Chargement des objectifs…" />
        {objectifs.data && listeObjectifs(objectifs).length === 0 && (
          <p className="legende">Aucun objectif d’épargne pour ce filtre.</p>
        )}
        <div className="lf-cartes">
          {listeObjectifs(objectifs).map((objectif) => (
            <ObjectifCarte
              key={objectif.id}
              objectif={objectif}
              comptesDisponibles={comptesDisponibles}
              onChange={() => rafraichirEpargne()}
            />
          ))}
        </div>
        {objectifs.hasNextPage && (
          <Bouton variante="secondaire" disabled={objectifs.isFetchingNextPage} onClick={() => objectifs.fetchNextPage()}>
            Afficher plus d’objectifs
          </Bouton>
        )}
      </section>
    </section>
  )
}

function listeObjectifs(requete) {
  return requete.data?.pages.flatMap((page) => page.elements) ?? []
}

function SyntheseEpargne({ synthese }) {
  return (
    <div className="epargne__synthese" aria-label="Synthèse de l’épargne">
      <Carte balise="section">
        <h2>Fonds disponibles</h2>
        <ListeMontants montants={synthese.fonds_disponibles} vide="Aucun fonds disponible." />
      </Carte>
      <Carte balise="section">
        <h2>Épargne totale</h2>
        <ListeMontants montants={synthese.par_devise} vide="Aucune épargne enregistrée." />
      </Carte>
      <Carte balise="section">
        <h2>Épargne libre</h2>
        <ListeMontants montants={synthese.epargne_libre} vide="Aucune épargne libre." />
      </Carte>
    </div>
  )
}

function ListeMontants({ montants, vide }) {
  if (montants.length === 0) return <p className="legende">{vide}</p>
  return montants.map((montant) => (
    <p className="epargne__montant" key={montant.devise}>
      <span>{montant.devise}</span><Montant {...montant} />
    </p>
  ))
}

function FormulaireObjectif({ comptes, onSuccess }) {
  const client = useQueryClient()
  const [cle, setCle] = useState(nouvelleCleIdempotence)
  const [nom, setNom] = useState('')
  const [cible, setCible] = useState('')
  const [compteId, setCompteId] = useState('')
  const [deviseChoisie, setDeviseChoisie] = useState('')
  const [dateLimite, setDateLimite] = useState('')
  const [description, setDescription] = useState('')
  const compte = comptes.find((item) => String(item.id) === compteId) ?? comptes[0]
  const devises = compte?.devises.map((item) => item.devise) ?? []
  const devise = devises.includes(deviseChoisie) ? deviseChoisie : devises[0]
  const creation = useMutation({
    mutationFn: (corps) => creerObjectif(corps, cle),
    onSuccess: () => {
      setNom('')
      setCible('')
      setDateLimite('')
      setDescription('')
      setCle(nouvelleCleIdempotence())
      client.invalidateQueries({ queryKey: CLES_EPARGNE.racine })
      client.invalidateQueries({ queryKey: CLES_COMPTES.comptes })
      onSuccess()
    },
  })

  function soumettre(e) {
    e.preventDefault()
    creation.mutate({
      nom: nom.trim(),
      cible,
      devise,
      compte_epargne_id: Number(compte.id),
      ...(dateLimite ? { date_limite: dateLimite } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
    })
  }

  return (
    <form className="epargne__formulaire" onSubmit={soumettre}>
      <Champ libelle="Nom de l’objectif" obligatoire>
        <input required maxLength={100} value={nom} onChange={(e) => setNom(e.target.value)} />
      </Champ>
      <Champ libelle="Compte d’épargne" obligatoire>
        <select
          value={compteId || String(comptes[0].id)}
          onChange={(e) => { setCompteId(e.target.value); setDeviseChoisie('') }}
        >
          {comptes.map((item) => <option key={item.id} value={item.id}>{item.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Devise" obligatoire>
        <select value={devise} onChange={(e) => setDeviseChoisie(e.target.value)}>
          {devises.map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
      </Champ>
      <Champ libelle="Montant cible" obligatoire>
        <input required inputMode="decimal" value={cible} onChange={(e) => setCible(e.target.value)} />
      </Champ>
      <Champ libelle="Date limite">
        <input type="date" value={dateLimite} onChange={(e) => setDateLimite(e.target.value)} />
      </Champ>
      <Champ libelle="Description">
        <input maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Champ>
      {creation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      {creation.isSuccess && <p className="legende" role="status">Objectif créé.</p>}
      <Bouton type="submit" disabled={creation.isPending || !nom.trim() || !cible || !devise}>
        {creation.isPending ? 'Création…' : 'Créer l’objectif'}
      </Bouton>
    </form>
  )
}

function ObjectifCarte({ objectif, comptesDisponibles, onChange }) {
  const [abandonOuvert, setAbandonOuvert] = useState(false)
  const [motif, setMotif] = useState('')
  const abandon = useMutation({
    mutationFn: () => abandonnerObjectif(objectif.id, motif.trim() ? { motif: motif.trim() } : {}),
    onSuccess: () => {
      setAbandonOuvert(false)
      onChange()
    },
  })
  const progression = Number(objectif.progression_pct)
  const solde = Number(objectif.epargne.montant.replace(',', '.'))

  return (
    <Carte>
      <header>
        <div>
          <h3>{objectif.nom}</h3>
          <Badge ton={{ EN_COURS: 'info', ATTEINT: 'succes' }[objectif.statut]}>
            {STATUTS[objectif.statut]}
          </Badge>
        </div>
        <p><Montant {...objectif.epargne} /> sur <Montant {...objectif.cible} /></p>
      </header>
      <progress
        max="100"
        value={Math.min(100, Math.max(0, progression))}
        aria-label={`Progression de ${objectif.nom}`}
      />
      <p className="legende">{objectif.progression_pct}% atteint</p>
      {objectif.date_limite && <p>Date limite : {formaterDate(objectif.date_limite)}</p>}
      {objectif.projection.montant_mensuel_requis && (
        <p>
          À épargner par mois : <Montant {...objectif.projection.montant_mensuel_requis} />
        </p>
      )}
      {objectif.projection.date_atteinte_estimee && (
        <p>Date estimée d’atteinte : {formaterDate(objectif.projection.date_atteinte_estimee)}</p>
      )}
      {objectif.description && <p>{objectif.description}</p>}

      <div className="epargne__actions">
        {objectif.statut !== 'ABANDONNE' && (
          <FormulaireOperation
            mode="CONTRIBUTION"
            objectif={objectif}
            comptes={comptesDisponibles}
            onSuccess={onChange}
          />
        )}
        {solde > 0 && (
          <FormulaireOperation
            mode="RETRAIT"
            objectif={objectif}
            comptes={comptesDisponibles.filter((compte) =>
              compte.devises.some((item) => item.devise === objectif.cible.devise))}
            onSuccess={onChange}
          />
        )}
        {objectif.statut === 'EN_COURS' && (
          <FormulaireModification objectif={objectif} onSuccess={onChange} />
        )}
        {objectif.statut === 'EN_COURS' && (
          <Bouton variante="danger" onClick={() => { abandon.reset(); setAbandonOuvert(true) }}>
            Abandonner
          </Bouton>
        )}
      </div>

      <details className="epargne__historique">
        <summary>Historique ({objectif.historique.length})</summary>
        {objectif.historique.length === 0 ? (
          <p className="legende">Aucune opération enregistrée.</p>
        ) : (
          <ul>
            {objectif.historique.map((operation) => (
              <li key={operation.operation_id}>
                {formaterDate(operation.date_operation)} — {operation.sens === 'CONTRIBUTION' ? 'Contribution' : 'Retrait'}
                {' : '}<Montant {...operation.montant} />
                {operation.statut === 'ANNULEE' && ' (annulée)'}
              </li>
            ))}
          </ul>
        )}
      </details>

      <ConfirmDialog
        ouvert={abandonOuvert}
        titre={`Abandonner « ${objectif.nom} » ?`}
        libelleConfirmer="Abandonner"
        enCours={abandon.isPending}
        onAnnuler={() => setAbandonOuvert(false)}
        onConfirmer={() => { if (!abandon.isPending) abandon.mutate() }}
      >
        <p>Les fonds restent sur le compte d’épargne. Vous pourrez toujours les retirer par transfert.</p>
        <Champ libelle="Motif (facultatif)">
          <input maxLength={500} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </Champ>
        {abandon.isError && <p className="bandeau-erreur" role="alert">{messageErreur(abandon.error)}</p>}
      </ConfirmDialog>
    </Carte>
  )
}

function FormulaireOperation({ mode, objectif, comptes, onSuccess }) {
  const client = useQueryClient()
  const contribution = mode === 'CONTRIBUTION'
  const [compteId, setCompteId] = useState('')
  const [deviseChoisie, setDeviseChoisie] = useState('')
  const [montant, setMontant] = useState('')
  const [cle, setCle] = useState(nouvelleCleIdempotence)
  const compte = comptes.find((item) => String(item.id) === compteId) ?? comptes[0]
  const devises = contribution
    ? compte?.devises.map((item) => item.devise) ?? []
    : [objectif.cible.devise]
  const devise = devises.includes(deviseChoisie) ? deviseChoisie : devises[0]
  const mutation = useMutation({
    mutationFn: (corps) => contribution
      ? contribuerObjectif(objectif.id, corps, cle)
      : retirerEpargne(objectif.id, corps, cle),
    onSuccess: () => {
      setMontant('')
      setCle(nouvelleCleIdempotence())
      client.invalidateQueries({ queryKey: CLES_EPARGNE.racine })
      client.invalidateQueries({ queryKey: CLES_COMPTES.comptes })
      onSuccess()
    },
  })

  function soumettre(e) {
    e.preventDefault()
    mutation.mutate(contribution
      ? { compte_source_id: Number(compte.id), montant, devise }
      : { compte_destination_id: Number(compte.id), montant, devise })
  }

  return (
    <details className="epargne__action">
      <summary>{contribution ? 'Contribuer' : 'Retirer'}</summary>
      {comptes.length === 0 ? (
        <p className="legende">
          {contribution ? 'Aucun compte disponible pour contribuer.' : 'Aucun compte disponible dans cette devise.'}
        </p>
      ) : (
        <form onSubmit={soumettre}>
          <Champ libelle={contribution ? 'Compte source' : 'Compte de destination'} obligatoire>
            <select
              value={compteId || String(comptes[0].id)}
              onChange={(e) => { setCompteId(e.target.value); setDeviseChoisie('') }}
            >
              {comptes.map((item) => <option key={item.id} value={item.id}>{item.nom}</option>)}
            </select>
          </Champ>
          {contribution && (
            <Champ libelle="Devise source" obligatoire>
              <select value={devise} onChange={(e) => setDeviseChoisie(e.target.value)}>
                {devises.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </Champ>
          )}
          <Champ libelle="Montant" obligatoire>
            <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
          </Champ>
          {mutation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(mutation.error)}</p>}
          {mutation.isSuccess && <p className="legende" role="status">{contribution ? 'Contribution enregistrée.' : 'Retrait enregistré.'}</p>}
          <Bouton type="submit" disabled={mutation.isPending || !compte || !devise || !montant}>
            {mutation.isPending ? 'Enregistrement…' : contribution ? 'Contribuer' : 'Retirer'}
          </Bouton>
        </form>
      )}
    </details>
  )
}

function FormulaireModification({ objectif, onSuccess }) {
  const client = useQueryClient()
  const [nom, setNom] = useState(objectif.nom)
  const [cible, setCible] = useState(objectif.cible.montant)
  const [dateLimite, setDateLimite] = useState(objectif.date_limite ?? '')
  const [description, setDescription] = useState(objectif.description ?? '')
  const modification = useMutation({
    mutationFn: (corps) => modifierObjectif(objectif.id, corps),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: CLES_EPARGNE.racine })
      onSuccess()
    },
  })

  return (
    <details className="epargne__action">
      <summary>Modifier</summary>
      <form onSubmit={(e) => {
        e.preventDefault()
        modification.mutate({
          nom: nom.trim(),
          cible,
          date_limite: dateLimite || null,
          description: description.trim() || null,
        })
      }}>
        <Champ libelle="Nom" obligatoire>
          <input required maxLength={100} value={nom} onChange={(e) => setNom(e.target.value)} />
        </Champ>
        <Champ libelle="Montant cible" obligatoire>
          <input required inputMode="decimal" value={cible} onChange={(e) => setCible(e.target.value)} />
        </Champ>
        <Champ libelle="Date limite">
          <input type="date" value={dateLimite} onChange={(e) => setDateLimite(e.target.value)} />
        </Champ>
        <Champ libelle="Description">
          <input maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Champ>
        {modification.isError && <p className="bandeau-erreur" role="alert">{messageErreur(modification.error)}</p>}
        <Bouton type="submit" disabled={modification.isPending || !nom.trim() || !cible}>Enregistrer les modifications</Bouton>
      </form>
    </details>
  )
}

