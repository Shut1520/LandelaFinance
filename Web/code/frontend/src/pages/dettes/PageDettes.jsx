import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES, listerComptes } from '../../services/comptes.js'
import {
  CLES_DETTES, creerCreance, creerDette, creerTier,
  listerCreances, listerDettes, listerTiers,
  rembourserCreance, rembourserDette,
} from '../../services/dettes.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Dettes.css'

const STATUTS = { EN_COURS: 'En cours', SOLDE: 'Soldée', ANNULE: 'Annulée' }

export default function PageDettes() {
  useTitrePage('Dettes et créances')
  const [onglet, setOnglet] = useState('DETTES')
  const [statut, setStatut] = useState('')
  const client = useQueryClient()
  const tiers = useQuery({ queryKey: CLES_DETTES.tiers, queryFn: () => listerTiers({ limite: 200 }) })
  const comptes = useQuery({ queryKey: CLES.liste('actifs'), queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }) })
  const dettes = useQuery({
    queryKey: CLES_DETTES.dettes(statut),
    queryFn: () => listerDettes({ statut: statut || undefined, limite: 200 }),
  })
  const creances = useQuery({
    queryKey: CLES_DETTES.creances(statut),
    queryFn: () => listerCreances({ statut: statut || undefined, limite: 200 }),
  })
  const rafraichir = () => {
    client.invalidateQueries({ queryKey: CLES_DETTES.dettes() })
    client.invalidateQueries({ queryKey: CLES_DETTES.creances() })
    client.invalidateQueries({ queryKey: CLES.comptes })
  }
  const chargement = onglet === 'DETTES' ? dettes : creances
  const elements = chargement.data?.elements ?? []

  return (
    <section className="dettes">
      <div className="entete-page"><h1>Dettes et créances</h1></div>
      <nav className="onglets" aria-label="Type d’engagement">
        {['DETTES', 'CREANCES'].map((cle) => (
          <button
            key={cle}
            type="button"
            className={`onglet${onglet === cle ? ' onglet--actif' : ''}`}
            aria-pressed={onglet === cle}
            onClick={() => setOnglet(cle)}
          >
            {cle === 'DETTES' ? 'Dettes' : 'Créances'}
          </button>
        ))}
      </nav>

      <EtatRequete requete={tiers} chargement="Chargement des tiers…" />
      <EtatRequete requete={comptes} chargement="Chargement des comptes…" />

      {tiers.data && comptes.data && (
        <FormulaireEngagement
          sens={onglet === 'DETTES' ? 'DETTE' : 'CREANCE'}
          tiers={tiers.data.elements}
          comptes={comptes.data.elements}
          onSuccess={rafraichir}
        />
      )}

      <div className="dettes__filtre">
        <Champ libelle="Filtrer par statut">
          <select value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(STATUTS).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </Champ>
      </div>

      <EtatRequete requete={chargement} chargement="Chargement des engagements…" />
      {chargement.data && elements.length === 0 && (
        <p className="legende">Aucune {onglet === 'DETTES' ? 'dette' : 'créance'} pour ce filtre.</p>
      )}
      <div className="dettes__liste">
        {elements.map((engagement) => (
          <article className="dettes__engagement" key={engagement.id}>
            <header>
              <div>
                <h2>{engagement.tiers.nom}</h2>
                <span className="legende">{STATUTS[engagement.statut]}</span>
              </div>
              <p><Montant {...engagement.restant} /> restant sur <Montant {...engagement.initial} /></p>
            </header>
            <p>Date : {formaterDate(engagement.date_engagement)}</p>
            {engagement.echeance && <p>Échéance : {formaterDate(engagement.echeance)}</p>}
            {engagement.statut === 'EN_COURS' && (
              <FormulaireRemboursement
                engagement={engagement}
                comptes={comptes.data?.elements ?? []}
                onSuccess={rafraichir}
              />
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

function FormulaireEngagement({ sens, tiers, comptes, onSuccess }) {
  const [cle] = useState(nouvelleCleIdempotence)
  const [tiersId, setTiersId] = useState('')
  const [compteId, setCompteId] = useState('')
  const [montant, setMontant] = useState('')
  const [devise, setDevise] = useState('')
  const [date, setDate] = useState('')
  const [echeance, setEcheance] = useState('')
  const [nouveauTier, setNouveauTier] = useState('')
  const compte = comptes.find((item) => String(item.id) === compteId)
  const devises = compte?.devises.map((item) => item.devise) ?? []
  const creationTier = useMutation({ mutationFn: () => creerTier({ nom: nouveauTier.trim(), type_tiers: 'PERSONNE' }) })
  const creation = useMutation({
    mutationFn: (corps) => sens === 'DETTE' ? creerDette(corps, cle) : creerCreance(corps, cle),
    onSuccess: () => {
      setMontant('')
      setDate('')
      setEcheance('')
      onSuccess()
    },
  })

  function soumettre(e) {
    e.preventDefault()
    creation.mutate({
      tiers_id: Number(tiersId),
      compte_id: Number(compteId),
      montant,
      devise,
      ...(date ? { date_engagement: date } : {}),
      ...(echeance ? { echeance } : {}),
    })
  }

  return (
    <form className="dettes__formulaire" onSubmit={soumettre}>
      <h2>{sens === 'DETTE' ? 'Nouvelle dette' : 'Nouvelle créance'}</h2>
      <Champ libelle="Tier / personne" obligatoire>
        <select required value={tiersId} onChange={(e) => setTiersId(e.target.value)}>
          <option value="">Choisir un tiers</option>
          {tiers.map((tier) => <option key={tier.id} value={tier.id}>{tier.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Compte" obligatoire>
        <select required value={compteId} onChange={(e) => {
          setCompteId(e.target.value)
          const choisi = comptes.find((item) => String(item.id) === e.target.value)
          setDevise(choisi?.devises[0]?.devise ?? '')
        }}>
          <option value="">Choisir un compte</option>
          {comptes.map((item) => <option key={item.id} value={item.id}>{item.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Devise" obligatoire>
        <select required value={devise} onChange={(e) => setDevise(e.target.value)}>
          <option value="">Choisir une devise</option>
          {devises.map((code) => <option key={code} value={code}>{code}</option>)}
        </select>
      </Champ>
      <Champ libelle="Montant" obligatoire>
        <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
      </Champ>
      <Champ libelle="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Champ>
      <Champ libelle="Échéance"><input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} /></Champ>
      {creation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      {creation.isSuccess && <p className="legende" role="status">Engagement enregistré.</p>}
      <Bouton type="submit" disabled={creation.isPending || !tiersId || !compteId || !devise || !montant}>
        {creation.isPending ? 'Enregistrement…' : 'Enregistrer'}
      </Bouton>
      <div className="dettes__nouveau-tier">
        <Champ libelle="Créer rapidement un tiers">
          <input value={nouveauTier} onChange={(e) => setNouveauTier(e.target.value)} />
        </Champ>
        <Bouton
          type="button"
          variante="secondaire"
          disabled={!nouveauTier.trim() || creationTier.isPending}
          onClick={() => creationTier.mutate()}
        >
          Ajouter le tiers
        </Bouton>
        {creationTier.isSuccess && <p className="legende" role="status">Tiers créé : rechargez la page pour le sélectionner.</p>}
      </div>
    </form>
  )
}

function FormulaireRemboursement({ engagement, comptes, onSuccess }) {
  const [cle] = useState(nouvelleCleIdempotence)
  const [compteId, setCompteId] = useState('')
  const [montant, setMontant] = useState('')
  const [devise, setDevise] = useState(engagement.initial.devise)
  const compte = comptes.find((item) => String(item.id) === compteId)
  const mutation = useMutation({
    mutationFn: (corps) => engagement.sens === 'DETTE'
      ? rembourserDette(engagement.id, corps, cle)
      : rembourserCreance(engagement.id, corps, cle),
    onSuccess: () => {
      setMontant('')
      onSuccess()
    },
  })
  return (
    <details className="dettes__remboursement">
      <summary>Rembourser</summary>
      <form onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate({ compte_id: Number(compteId), montant, devise })
      }}>
        <Champ libelle="Compte" obligatoire>
          <select required value={compteId} onChange={(e) => setCompteId(e.target.value)}>
            <option value="">Choisir un compte</option>
            {comptes.map((item) => <option key={item.id} value={item.id}>{item.nom}</option>)}
          </select>
        </Champ>
        <Champ libelle="Montant" obligatoire>
          <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
        </Champ>
        <Champ libelle="Devise" obligatoire>
          <select required value={devise} onChange={(e) => setDevise(e.target.value)}>
            {Array.from(new Set([engagement.initial.devise, ...(compte?.devises.map((item) => item.devise) ?? [])])).map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </Champ>
        {mutation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(mutation.error)}</p>}
        {mutation.isSuccess && <p className="legende" role="status">Remboursement enregistré.</p>}
        <Bouton type="submit" disabled={mutation.isPending || !compteId || !montant || !devise}>Enregistrer</Bouton>
      </form>
    </details>
  )
}
