import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { listerComptes, lireDevises, lireSources } from '../../services/comptes.js'
import { listerCategories } from '../../services/categories.js'
import { creerAQualifier, creerDepense, creerRevenu, creerTransfert, simulerDepense } from '../../services/saisie.js'
import { messageErreur, TYPES_SOURCE_FINANCEMENT } from '../../utils/libelles.js'
import './Operations.css'

const ONGLET_INITIAL = 'Dépense'

export default function PageNouvelleOperation() {
  useTitrePage('Nouvelle opération')
  const [onglet, setOnglet] = useState(ONGLET_INITIAL)
  const comptes = useQuery({ queryKey: ['comptes', 'liste', 'actifs'], queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }) })
  const devises = useQuery({ queryKey: ['devises'], queryFn: lireDevises })

  return (
    <section className="operations">
      <h1>Nouvelle opération</h1>
      <nav className="onglets" aria-label="Type d’opération">
        {['Dépense', 'Revenu', 'Transfert', 'À qualifier'].map((texte) => (
          <button key={texte} type="button" className={`onglet${texte === onglet ? ' onglet--actif' : ''}`} aria-pressed={texte === onglet} onClick={() => setOnglet(texte)}>
            {texte}
          </button>
        ))}
      </nav>
      <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
      <EtatRequete requete={devises} chargement="" />
      {comptes.data && devises.data && (
        onglet === 'Dépense' ? <FormulaireDepense comptes={comptes.data.elements} devises={devises.data} />
          : onglet === 'Revenu' ? <FormulaireRevenu comptes={comptes.data.elements} devises={devises.data} />
            : onglet === 'À qualifier' ? <FormulaireAQualifier comptes={comptes.data.elements} devises={devises.data} />
              : <FormulaireTransfert comptes={comptes.data.elements} devises={devises.data} />
      )}
    </section>
  )
}

function ListeComptes({ comptes, valeur, onChange, libelle }) {
  return (
    <Champ libelle={libelle} obligatoire>
      <select value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choisir un compte</option>
        {comptes.map((compte) => <option key={compte.id} value={compte.id}>{compte.nom}</option>)}
      </select>
    </Champ>
  )
}

function ListeDevises({ devises, compte, valeur, onChange, libelle = 'Devise' }) {
  const tenues = compte?.devises?.map((d) => d.devise) ?? devises.filter((d) => d.active).map((d) => d.code)
  return (
    <Champ libelle={libelle} obligatoire>
      <select value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choisir une devise</option>
        {tenues.map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </Champ>
  )
}

function FormulaireDepense({ comptes, devises }) {
  const [compteId, setCompteId] = useState('')
  const [devise, setDevise] = useState('')
  const [montant, setMontant] = useState('')
  const [repartition, setRepartition] = useState({})
  const [categorieId, setCategorieId] = useState('')
  const [nature, setNature] = useState('NECESSAIRE')
  const [description, setDescription] = useState('')
  const [paiementPartiel, setPaiementPartiel] = useState(false)
  const [paiementMontant, setPaiementMontant] = useState('')
  const [paiementDevise, setPaiementDevise] = useState('')
  const [paiementTaux, setPaiementTaux] = useState('')
  const client = useQueryClient()
  const categories = useQuery({ queryKey: ['categories', 'DEPENSE', 'actives'], queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }) })
  const sources = useQuery({
    queryKey: ['sources', compteId, devise, true],
    queryFn: () => lireSources(compteId, { devise, avec_restant_seulement: true }),
    enabled: Boolean(compteId && devise),
  })
  const compte = comptes.find((c) => String(c.id) === String(compteId))
  const simulation = useMutation({ mutationFn: () => simulerDepense({ compte_id: Number(compteId), montant, devise }) })
  function corpsDepense(confirmerDoublon) {
    return {
      compte_id: Number(compteId), montant, devise, categorie_id: Number(categorieId), nature,
      description: description.trim() || undefined,
      ...(confirmerDoublon ? { confirmer_doublon: true } : {}),
      ...(paiementPartiel && paiementMontant.trim() ? {
        paiement_initial: {
          montant: paiementMontant.trim(),
          ...(paiementDevise ? { devise: paiementDevise } : {}),
          ...(paiementTaux.trim() ? { taux: paiementTaux.trim() } : {}),
        },
      } : {}),
      ...(Object.entries(repartition).filter(([, valeur]) => valeur.trim()).length > 0
        ? { sources: Object.entries(repartition)
          .filter(([, valeur]) => valeur.trim())
          .map(([source_id, valeur]) => ({ source_id: Number(source_id), montant: valeur })) }
        : {}),
    }
  }
  const creation = useMutation({ mutationFn: (confirmerDoublon) => creerDepense(corpsDepense(confirmerDoublon)), onSuccess: () => client.invalidateQueries({ queryKey: ['sources'] }) })

  function modifierCompte(id) {
    setCompteId(id)
    setRepartition({})
    const suivant = comptes.find((c) => String(c.id) === String(id))
    setDevise(suivant?.devises?.[0]?.devise ?? '')
  }

  function soumettre(e) {
    e.preventDefault()
    creation.reset()
    creation.mutate(false)
  }

  return (
    <form className="formulaire-carte" onSubmit={soumettre}>
      <h2>Dépense</h2>
      <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
      <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={(code) => { setDevise(code); setRepartition({}) }} />
      <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      <label className="confirmation__case">
        <input type="checkbox" checked={paiementPartiel} onChange={(e) => setPaiementPartiel(e.target.checked)} />
        Régler seulement une partie maintenant (le reste sera payé plus tard)
      </label>
      {paiementPartiel && (
        <>
          <Champ libelle="Montant réglé maintenant" obligatoire>
            <input value={paiementMontant} inputMode="decimal" onChange={(e) => setPaiementMontant(e.target.value)} />
          </Champ>
          <Champ libelle="Devise du premier paiement" aide="Défaut : devise de la dépense. La répartition des sources ci-dessous finance ce montant.">
            <select value={paiementDevise} onChange={(e) => setPaiementDevise(e.target.value)}>
              <option value="">Devise de la dépense</option>
              {devises.filter((d) => d.active).map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
            </select>
          </Champ>
          <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
            <input value={paiementTaux} inputMode="decimal" onChange={(e) => setPaiementTaux(e.target.value)} />
          </Champ>
        </>
      )}
      <Champ libelle="Catégorie" obligatoire>
        <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
          <option value="">Choisir une catégorie</option>
          {(categories.data ?? []).map((categorie) => <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Nature" obligatoire>
        <select value={nature} onChange={(e) => setNature(e.target.value)}>
          {['NECESSAIRE', 'UTILE', 'EVITABLE', 'IMPULSIVE'].map((valeur) => <option key={valeur} value={valeur}>{valeur[0] + valeur.slice(1).toLowerCase()}</option>)}
        </select>
      </Champ>
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      {compteId && devise && (
        <fieldset className="repartition-sources">
          <legend>Sources de financement (facultatif)</legend>
          <p className="legende">Laissez ces champs vides pour affecter automatiquement le solde disponible.</p>
          <EtatRequete requete={sources} chargement="Chargement des sources…" />
          {sources.data?.length === 0 && (
            <p className="legende">Aucune source détaillée : le solde disponible sera utilisé automatiquement.</p>
          )}
          {sources.data?.map((source) => {
            const libelle = source.description || TYPES_SOURCE_FINANCEMENT[source.nature_source]
            return (
              <div className="repartition-sources__ligne" key={source.id}>
                <p>{libelle} <span className="legende">— disponible : <Montant {...source.restant} /></span></p>
                <Champ libelle={`Montant affecté à ${libelle}`}>
                  <input
                    value={repartition[source.id] ?? ''}
                    inputMode="decimal"
                    onChange={(e) => setRepartition((actuel) => ({ ...actuel, [source.id]: e.target.value }))}
                  />
                </Champ>
              </div>
            )
          })}
        </fieldset>
      )}
      {simulation.data && <p className={simulation.data.suffisant ? 'legende' : 'champ__erreur'} role="status">{simulation.data.suffisant ? 'Fonds suffisants.' : 'Fonds insuffisants.'}</p>}
      {simulation.isError && <p className="champ__erreur" role="alert">{messageErreur(simulation.error)}</p>}
      {creation.isSuccess && <p className="legende" role="status">Dépense enregistrée.</p>}
      {creation.isError && creation.error.code === 'DOUBLON_POTENTIEL' && (
        <div className="bandeau-erreur" role="alert">
          <p>
            Une opération similaire existe déjà sur ce compte{creation.error.details?.description_similaire ? ' (description similaire)' : ''}.
            Si elle est différente, vous pouvez l’enregistrer quand même.
          </p>
          <Bouton variante="secondaire" type="button" disabled={creation.isPending} onClick={() => creation.mutate(true)}>
            C’est légitime, enregistrer quand même
          </Bouton>
        </div>
      )}
      {creation.isError && creation.error.code !== 'DOUBLON_POTENTIEL' && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      <div className="formulaire-actions">
        <Bouton variante="secondaire" type="button" disabled={!compteId || !montant || !devise} onClick={() => { simulation.reset(); simulation.mutate() }}>Simuler</Bouton>
        <Bouton type="submit" disabled={creation.isPending || !compteId || !montant || !devise || !categorieId}>Enregistrer</Bouton>
      </div>
    </form>
  )
}

function FormulaireRevenu({ comptes, devises }) {
  const [compteId, setCompteId] = useState('')
  const [devise, setDevise] = useState('')
  const [montant, setMontant] = useState('')
  const [categorieId, setCategorieId] = useState('')
  const [nature, setNature] = useState('REGULIER')
  const [description, setDescription] = useState('')
  const categories = useQuery({ queryKey: ['categories', 'REVENU', 'actives'], queryFn: () => listerCategories({ sens: 'REVENU', active: true }) })
  const compte = comptes.find((c) => String(c.id) === String(compteId))
  const creation = useMutation({ mutationFn: (confirmerDoublon) => creerRevenu({
    compte_id: Number(compteId), montant, devise, categorie_id: Number(categorieId), nature, description: description.trim() || undefined,
    ...(confirmerDoublon ? { confirmer_doublon: true } : {}),
  }) })
  function modifierCompte(id) {
    setCompteId(id)
    setDevise(comptes.find((c) => String(c.id) === String(id))?.devises?.[0]?.devise ?? '')
  }
  return (
    <form className="formulaire-carte" onSubmit={(e) => { e.preventDefault(); creation.reset(); creation.mutate(false) }}>
      <h2>Revenu</h2>
      <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
      <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={setDevise} />
      <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      <Champ libelle="Catégorie" obligatoire>
        <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
          <option value="">Choisir une catégorie</option>
          {(categories.data ?? []).map((categorie) => <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Nature" obligatoire>
        <select value={nature} onChange={(e) => setNature(e.target.value)}>
          <option value="REGULIER">Régulier</option>
          <option value="EXCEPTIONNEL">Exceptionnel</option>
        </select>
      </Champ>
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      {creation.isSuccess && <p className="legende" role="status">Revenu enregistré.</p>}
      {creation.isError && creation.error.code === 'DOUBLON_POTENTIEL' && (
        <div className="bandeau-erreur" role="alert">
          <p>
            Une opération similaire existe déjà sur ce compte{creation.error.details?.description_similaire ? ' (description similaire)' : ''}.
            Si elle est différente, vous pouvez l’enregistrer quand même.
          </p>
          <Bouton variante="secondaire" type="button" disabled={creation.isPending} onClick={() => creation.mutate(true)}>
            C’est légitime, enregistrer quand même
          </Bouton>
        </div>
      )}
      {creation.isError && creation.error.code !== 'DOUBLON_POTENTIEL' && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      <div className="formulaire-actions"><Bouton type="submit" disabled={creation.isPending || !compteId || !montant || !devise || !categorieId}>Enregistrer</Bouton></div>
    </form>
  )
}

function FormulaireTransfert({ comptes, devises }) {
  const [sourceId, setSourceId] = useState('')
  const [destinationId, setDestinationId] = useState('')
  const [sourceDevise, setSourceDevise] = useState('')
  const [destinationDevise, setDestinationDevise] = useState('')
  const [montant, setMontant] = useState('')
  const [description, setDescription] = useState('')
  const source = comptes.find((c) => String(c.id) === String(sourceId))
  const destination = comptes.find((c) => String(c.id) === String(destinationId))
  const creation = useMutation({ mutationFn: () => creerTransfert({
    compte_source_id: Number(sourceId), devise_source: sourceDevise,
    compte_destination_id: Number(destinationId), devise_destination: destinationDevise,
    montant, description: description.trim() || undefined,
  }) })
  function choisirSource(id) {
    setSourceId(id)
    setSourceDevise(comptes.find((c) => String(c.id) === String(id))?.devises?.[0]?.devise ?? '')
  }
  function choisirDestination(id) {
    setDestinationId(id)
    setDestinationDevise(comptes.find((c) => String(c.id) === String(id))?.devises?.[0]?.devise ?? '')
  }
  return (
    <form className="formulaire-carte" onSubmit={(e) => { e.preventDefault(); creation.reset(); creation.mutate() }}>
      <h2>Transfert</h2>
      <ListeComptes comptes={comptes} valeur={sourceId} onChange={choisirSource} libelle="Compte source" />
      <ListeDevises devises={devises} compte={source} valeur={sourceDevise} onChange={setSourceDevise} libelle="Devise source" />
      <ListeComptes comptes={comptes} valeur={destinationId} onChange={choisirDestination} libelle="Compte destination" />
      <ListeDevises devises={devises} compte={destination} valeur={destinationDevise} onChange={setDestinationDevise} libelle="Devise destination" />
      <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      {creation.isSuccess && <p className="legende" role="status">Transfert enregistré.</p>}
      {creation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      <div className="formulaire-actions"><Bouton type="submit" disabled={creation.isPending || !sourceId || !destinationId || !sourceDevise || !destinationDevise || !montant}>Enregistrer</Bouton></div>
    </form>
  )
}

function FormulaireAQualifier({ comptes, devises }) {
  const [compteId, setCompteId] = useState('')
  const [sens, setSens] = useState('ENTREE')
  const [devise, setDevise] = useState('')
  const [montant, setMontant] = useState('')
  const [date, setDate] = useState('')
  const [description, setDescription] = useState('')
  const [note, setNote] = useState('')
  const client = useQueryClient()
  const compte = comptes.find((c) => String(c.id) === String(compteId))
  const creation = useMutation({
    mutationFn: () => creerAQualifier({
      compte_id: Number(compteId), sens, montant, devise,
      ...(date ? { date_operation: `${date}T00:00:00Z` } : {}),
      description: description.trim() || undefined,
      note: note.trim() || undefined,
    }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['comptes'] })
      client.invalidateQueries({ queryKey: ['operations'] })
    },
  })
  function modifierCompte(id) {
    setCompteId(id)
    setDevise(comptes.find((c) => String(c.id) === String(id))?.devises?.[0]?.devise ?? '')
  }
  return (
    <form className="formulaire-carte" onSubmit={(e) => { e.preventDefault(); creation.reset(); creation.mutate() }}>
      <h2>À qualifier</h2>
      <p className="legende">Le mouvement modifie immédiatement le solde du compte, mais l’opération n’est comptée ni comme revenu, ni comme dépense, ni dans les budgets et analyses tant qu’elle n’est pas qualifiée.</p>
      <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
      <Champ libelle="Sens" obligatoire>
        <select value={sens} onChange={(e) => setSens(e.target.value)}>
          <option value="ENTREE">Entrée d’argent</option>
          <option value="SORTIE">Sortie d’argent</option>
        </select>
      </Champ>
      <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={setDevise} />
      <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      <Champ libelle="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Champ>
      <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      <Champ libelle="Note"><input value={note} onChange={(e) => setNote(e.target.value)} /></Champ>
      {creation.isSuccess && <p className="legende" role="status">Opération « À qualifier » enregistrée.</p>}
      {creation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(creation.error)}</p>}
      <div className="formulaire-actions"><Bouton type="submit" disabled={creation.isPending || !compteId || !montant || !devise}>Enregistrer</Bouton></div>
    </form>
  )
}
