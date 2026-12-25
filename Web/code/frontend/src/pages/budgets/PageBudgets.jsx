import Alerte from '../../components/Alerte.jsx'
import Carte from '../../components/Carte.jsx'
import Badge from '../../components/Badge.jsx'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_BUDGETS, cloturerBudget, creerBudget, listerBudgets,
  lireSuiviBudget, modifierBudget,
} from '../../services/budgets.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Budgets.css'

const STATUTS = { ACTIF: 'Actifs', CLOTURE: 'Clôturés' }

export default function PageBudgets() {
  useTitrePage('Budgets')
  const client = useQueryClient()
  const [statut, setStatut] = useState('')
  const budgets = useQuery({
    queryKey: CLES_BUDGETS.liste(statut),
    queryFn: () => listerBudgets({ statut: statut || undefined }),
  })
  const comptes = useQuery({
    queryKey: CLES_COMPTES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const rafraichir = () => {
    client.invalidateQueries({ queryKey: CLES_BUDGETS.racine })
  }

  return (
    <section className="budgets">
      <div className="entete-page"><h1>Budgets</h1></div>
      <EtatRequete requete={comptes} chargement="" />
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      {categories.data && (
        <FormulaireBudget categories={categories.data} onSuccess={rafraichir} />
      )}

      <div className="budgets__filtre">
        <Champ libelle="Filtrer">
          <select value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous les budgets</option>
            {Object.entries(STATUTS).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </Champ>
      </div>
      <EtatRequete requete={budgets} chargement="Chargement des budgets…" />
      {budgets.data?.elements.length === 0 && (
        <p className="legende">Aucun budget pour ce filtre.</p>
      )}
      <div className="lf-cartes">
        {(budgets.data?.elements ?? []).map((budget) => (
          <CarteBudget key={budget.id} budget={budget} categories={categories.data ?? []} onChange={rafraichir} />
        ))}
      </div>
    </section>
  )
}

function FormulaireBudget({ categories, onSuccess }) {
  const [cle] = useState(nouvelleCleIdempotence)
  const [libelle, setLibelle] = useState('')
  const [portee, setPortee] = useState('GLOBAL')
  const [devise, setDevise] = useState('USD')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [montant, setMontant] = useState('')
  const [limites, setLimites] = useState({})
  const creation = useMutation({
    mutationFn: (corps) => creerBudget(corps, cle),
    onSuccess: () => {
      setLibelle('')
      setDebut('')
      setFin('')
      setMontant('')
      setLimites({})
      onSuccess()
    },
  })

  function soumettre(e) {
    e.preventDefault()
    creation.mutate({
      libelle: libelle.trim(),
      portee,
      devise,
      periode_debut: debut,
      periode_fin: fin,
      ...(portee === 'GLOBAL'
        ? { montant_global: montant }
        : { limites: Object.entries(limites).filter(([, valeur]) => valeur).map(([categorie_id, valeur]) => ({
            categorie_id: Number(categorie_id), montant: valeur,
          })) }),
    })
  }

  return (
    <form className="budgets__formulaire" onSubmit={soumettre}>
      <h2>Nouveau budget</h2>
      <Champ libelle="Libellé" obligatoire>
        <input required maxLength={100} value={libelle} onChange={(e) => setLibelle(e.target.value)} />
      </Champ>
      <Champ libelle="Portée" obligatoire>
        <select value={portee} onChange={(e) => setPortee(e.target.value)}>
          <option value="GLOBAL">Global</option>
          <option value="PAR_CATEGORIE">Par catégorie</option>
        </select>
      </Champ>
      <Champ libelle="Devise" obligatoire>
        <select value={devise} onChange={(e) => setDevise(e.target.value)}>
          <option value="USD">USD</option>
          <option value="CDF">CDF</option>
        </select>
      </Champ>
      <Champ libelle="Début" obligatoire>
        <input required type="date" value={debut} onChange={(e) => setDebut(e.target.value)} />
      </Champ>
      <Champ libelle="Fin" obligatoire>
        <input required type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
      </Champ>
      {portee === 'GLOBAL' ? (
        <Champ libelle="Montant global" obligatoire>
          <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
        </Champ>
      ) : (
        <fieldset className="budgets__limites">
          <legend>Limites par catégorie</legend>
          {categories.map((categorie) => (
            <Champ key={categorie.id} libelle={categorie.nom}>
              <input
                inputMode="decimal"
                value={limites[categorie.id] ?? ''}
                onChange={(e) => setLimites((actuel) => ({ ...actuel, [categorie.id]: e.target.value }))}
              />
            </Champ>
          ))}
        </fieldset>
      )}
      {creation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      {creation.isSuccess && <p className="legende" role="status">Budget créé.</p>}
      <Bouton type="submit" disabled={creation.isPending || !libelle.trim() || !debut || !fin}>
        {creation.isPending ? 'Création…' : 'Créer le budget'}
      </Bouton>
    </form>
  )
}

function CarteBudget({ budget, categories, onChange }) {
  const suivi = useQuery({
    queryKey: CLES_BUDGETS.suivi(budget.id),
    queryFn: () => lireSuiviBudget(budget.id),
  })
  const cloture = useMutation({
    mutationFn: () => cloturerBudget(budget.id),
    onSuccess: onChange,
  })

  return (
    <Carte>
      <header>
        <div>
          <h2>{budget.libelle}</h2>
          <Badge ton={budget.statut === 'ACTIF' ? 'info' : 'neutre'}>
            {budget.statut === 'ACTIF' ? 'Actif' : 'Clôturé'}
          </Badge>
        </div>
        <p>{formaterDate(budget.periode_debut)} — {formaterDate(budget.periode_fin)}</p>
      </header>
      {budget.version.montant_global && (
        <p>Limite globale : <Montant {...budget.version.montant_global} /></p>
      )}
      {budget.version.limites.length > 0 && (
        <ul className="budgets__limites-actuelles">
          {budget.version.limites.map((limite) => (
            <li key={limite.categorie_id}>{limite.categorie} : <Montant {...limite.montant} /></li>
          ))}
        </ul>
      )}
      <EtatRequete requete={suivi} chargement="Calcul du suivi…" />
      {suivi.data && (
        <div className="budgets__suivi">
          <p><span>Dépensé</span><Montant {...suivi.data.depense} /></p>
          <p><span>Limite</span><Montant {...suivi.data.limite} /></p>
          <p><span>Reste</span><Montant {...suivi.data.reste} /></p>
          <progress max="100" value={Math.min(100, Number(suivi.data.consommation_pct))} aria-label={`Consommation de ${budget.libelle}`} />
          <p className="legende">{suivi.data.consommation_pct}% consommé</p>
          <p>Projection fin de période : <Montant {...suivi.data.projection_fin_periode} /></p>
          {suivi.data.par_categorie.map((ligne) => (
            <p key={ligne.categorie_id}>
              {ligne.categorie} : <Montant {...ligne.depense} /> / <Montant {...ligne.limite} />
            </p>
          ))}
        </div>
      )}
      {budget.statut === 'ACTIF' && (
        <div className="budgets__actions">
          <FormulaireModification budget={budget} categories={categories} onSuccess={onChange} />
          <Bouton variante="secondaire" onClick={() => cloture.mutate()} disabled={cloture.isPending}>
            Clôturer
          </Bouton>
          {cloture.isError && <Alerte ton="danger">{messageErreur(cloture.error)}</Alerte>}
        </div>
      )}
    </Carte>
  )
}

function FormulaireModification({ budget, categories, onSuccess }) {
  const [montant, setMontant] = useState(budget.version.montant_global?.montant ?? '')
  const [motif, setMotif] = useState('')
  const [limites, setLimites] = useState(Object.fromEntries(
    budget.version.limites.map((limite) => [limite.categorie_id, limite.montant.montant]),
  ))
  const modification = useMutation({
    mutationFn: (corps) => modifierBudget(budget.id, corps),
    onSuccess,
  })
  return (
    <details className="budgets__modification">
      <summary>Modifier</summary>
      <form onSubmit={(e) => {
        e.preventDefault()
        modification.mutate({
          motif,
          ...(budget.portee === 'GLOBAL'
            ? { montant_global: montant }
            : { limites: Object.entries(limites).filter(([, valeur]) => valeur).map(([categorie_id, valeur]) => ({
                categorie_id: Number(categorie_id), montant: valeur,
              })) }),
        })
      }}>
        {budget.portee === 'GLOBAL' ? (
          <Champ libelle="Nouveau montant global" obligatoire>
            <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
          </Champ>
        ) : (
          <fieldset className="budgets__limites">
            <legend>Limites modifiées</legend>
            {categories.map((categorie) => (
              <Champ key={categorie.id} libelle={categorie.nom}>
                <input
                  inputMode="decimal"
                  value={limites[categorie.id] ?? ''}
                  onChange={(e) => setLimites((actuel) => ({ ...actuel, [categorie.id]: e.target.value }))}
                />
              </Champ>
            ))}
          </fieldset>
        )}
        <Champ libelle="Motif" obligatoire>
          <input required maxLength={500} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </Champ>
        {modification.isError && <p className="bandeau-erreur" role="alert">{messageErreur(modification.error)}</p>}
        <Bouton type="submit" disabled={modification.isPending || !motif.trim()}>Créer la nouvelle version</Bouton>
      </form>
    </details>
  )
}
