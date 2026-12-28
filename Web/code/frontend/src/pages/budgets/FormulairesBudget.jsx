import { useRef, useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { messageErreur } from '../../utils/libelles.js'

function LimitesParCategorie({ categories, limites, surLimites }) {
  return (
    <fieldset className="budgets__limites">
      <legend>Limites par catégorie</legend>
      {categories.map(categorie => (
        <Champ key={categorie.id} libelle={categorie.nom} aide={categorie.aide}>
          <input
            inputMode="decimal"
            value={limites[categorie.id] ?? ''}
            onChange={e => surLimites({ ...limites, [categorie.id]: e.target.value })}
          />
        </Champ>
      ))}
    </fieldset>
  )
}

function limitesSaisies(limites) {
  return Object.entries(limites)
    .filter(([, valeur]) => valeur.trim())
    .map(([id, valeur]) => ({ categorie_id: Number(id), montant: valeur.trim() }))
}

export function CreationBudget({ categories, creation }) {
  const tentative = useRef(null)
  const [libelle, setLibelle] = useState('')
  const [portee, setPortee] = useState('GLOBAL')
  const [devise, setDevise] = useState('USD')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [montant, setMontant] = useState('')
  const [limites, setLimites] = useState({})
  const global = portee === 'GLOBAL'
  const periodeInvalide = debut && fin && fin < debut
  const limitesBudget = limitesSaisies(limites)
  const soumissionPossible = libelle.trim() && debut && fin && !periodeInvalide
    && (global ? montant.trim() : categories.data && limitesBudget.length > 0)

  function soumettre(e) {
    e.preventDefault()
    if (!soumissionPossible || creation.isPending) return
    const corps = {
      libelle: libelle.trim(),
      portee,
      devise,
      periode_debut: debut,
      periode_fin: fin,
      ...(global ? { montant_global: montant.trim() } : { limites: limitesBudget }),
    }
    const signature = JSON.stringify(corps)
    if (signature !== tentative.current?.signature) {
      tentative.current = { signature, cle: nouvelleCleIdempotence() }
    }
    creation.mutate({ corps, cle: tentative.current.cle }, {
      onSuccess: () => {
        tentative.current = null
        setLibelle('')
        setDebut('')
        setFin('')
        setMontant('')
        setLimites({})
      },
    })
  }

  return (
    <form className="budgets__formulaire" onSubmit={soumettre}>
      <fieldset disabled={creation.isPending} className="budgets__champs">
        <Champ libelle="Libellé" obligatoire>
          <input required maxLength={100} value={libelle} onChange={e => setLibelle(e.target.value)} />
        </Champ>
        <div className="budgets__paire">
          <Champ libelle="Portée" obligatoire>
            <select value={portee} onChange={e => setPortee(e.target.value)}>
              <option value="GLOBAL">Global</option>
              <option value="PAR_CATEGORIE">Par catégorie</option>
            </select>
          </Champ>
          <Champ libelle="Devise" obligatoire>
            <select value={devise} onChange={e => setDevise(e.target.value)}>
              <option value="USD">USD</option>
              <option value="CDF">CDF</option>
            </select>
          </Champ>
        </div>
        <div className="budgets__paire">
          <Champ libelle="Début de période" obligatoire>
            <input required type="date" value={debut} onChange={e => setDebut(e.target.value)} />
          </Champ>
          <Champ libelle="Fin de période" obligatoire erreur={periodeInvalide ? 'La fin doit correspondre au début ou être postérieure.' : undefined}>
            <input required type="date" min={debut || undefined} value={fin} onChange={e => setFin(e.target.value)} />
          </Champ>
        </div>
        {global ? (
          <Champ libelle="Montant global" aide={`Limite exprimée en ${devise}.`} obligatoire>
            <input required inputMode="decimal" value={montant} onChange={e => setMontant(e.target.value)} />
          </Champ>
        ) : (
          <>
            <p className="legende">Renseigne au moins une limite en {devise}.</p>
            <EtatRequete requete={categories} chargement="Chargement des catégories…" />
            {categories.data?.length === 0 && <EtatVide>Aucune catégorie de dépense active.</EtatVide>}
            {categories.data?.length > 0 && (
              <LimitesParCategorie categories={categories.data} limites={limites} surLimites={setLimites} />
            )}
          </>
        )}
      </fieldset>
      {creation.isError && <Alerte ton="danger">{messageErreur(creation.error)}</Alerte>}
      {creation.isSuccess && <p role="status">Budget créé.</p>}
      <Bouton type="submit" enCours={creation.isPending} disabled={!soumissionPossible}>Créer le budget</Bouton>
    </form>
  )
}

export function ModificationBudget({ budget, categories, modification }) {
  const [montant, setMontant] = useState(budget.version.montant_global?.montant ?? '')
  const [motif, setMotif] = useState('')
  const [limites, setLimites] = useState(() => Object.fromEntries(
    budget.version.limites.map(limite => [limite.categorie_id, limite.montant.montant]),
  ))
  const global = budget.portee === 'GLOBAL'
  const catalogue = categories.data ?? []
  const idsActifs = new Set(catalogue.map(categorie => categorie.id))
  const anciennesCategories = budget.version.limites.filter(limite => !idsActifs.has(limite.categorie_id))
  const champsCategories = [
    ...catalogue,
    ...anciennesCategories.map(limite => ({
      id: limite.categorie_id,
      nom: limite.categorie,
      aide: categories.data ? 'Catégorie inactive. Efface le montant pour retirer cette limite de la nouvelle version.' : undefined,
    })),
  ]
  const limiteInactiveSaisie = categories.data && anciennesCategories.some(limite => limites[limite.categorie_id]?.trim())
  const possible = motif.trim() && (global ? montant.trim() : categories.data && !limiteInactiveSaisie)

  function soumettre(e) {
    e.preventDefault()
    if (!possible || modification.isPending) return
    modification.mutate({
      id: budget.id,
      corps: {
        motif: motif.trim(),
        ...(global ? { montant_global: montant.trim() } : { limites: limitesSaisies(limites) }),
      },
    })
  }

  return (
    <form className="budgets__formulaire" onSubmit={soumettre}>
      <p className="legende">La modification est possible pendant la période du budget. La nouvelle version conserve la période et la devise ({budget.devise}).</p>
      <fieldset className="budgets__champs" disabled={modification.isPending}>
        {global ? (
          <Champ libelle="Nouveau montant global" obligatoire>
            <input required inputMode="decimal" value={montant} onChange={e => setMontant(e.target.value)} />
          </Champ>
        ) : (
          <>
            <EtatRequete requete={categories} chargement="Chargement des catégories…" />
            <LimitesParCategorie categories={champsCategories} limites={limites} surLimites={setLimites} />
          </>
        )}
        <Champ libelle="Motif" obligatoire>
          <textarea required maxLength={500} rows={2} value={motif} onChange={e => setMotif(e.target.value)} />
        </Champ>
      </fieldset>
      {modification.variables?.id === budget.id && modification.isError && (
        <Alerte ton="danger">{messageErreur(modification.error)}</Alerte>
      )}
      <Bouton type="submit" enCours={modification.isPending && modification.variables?.id === budget.id} disabled={!possible || modification.isPending}>
        Créer la nouvelle version
      </Bouton>
    </form>
  )
}
