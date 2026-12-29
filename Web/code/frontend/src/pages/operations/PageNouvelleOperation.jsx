import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { listerComptes, lireDevises, lireSources } from '../../services/comptes.js'
import { listerCategories } from '../../services/categories.js'
import { creerAQualifier, creerDepense, creerRevenu, creerTransfert, simulerDepense } from '../../services/saisie.js'
import { NATURES_DEPENSE, TYPES_SOURCE_FINANCEMENT } from '../../utils/libelles.js'
import NouvelleOperation, {
  FormulaireSaisie, GroupeSaisie, RecapitulatifSaisie, RetourEnregistrement,
} from './NouvelleOperation.jsx'

const FORMULAIRES = {
  Dépense: FormulaireDepense,
  Revenu: FormulaireRevenu,
  Transfert: FormulaireTransfert,
  'À qualifier': FormulaireAQualifier,
}
const TYPES = Object.keys(FORMULAIRES)

export default function PageNouvelleOperation() {
  useTitrePage('Nouvelle opération')
  const [onglet, setOnglet] = useState(TYPES[0])
  const [visites, setVisites] = useState([TYPES[0]])
  function choisir(type) {
    setOnglet(type)
    setVisites(actuels => actuels.includes(type) ? actuels : [...actuels, type])
  }
  const comptes = useQuery({ queryKey: ['comptes', 'liste', 'actifs'], queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }) })
  const devises = useQuery({ queryKey: ['devises'], queryFn: lireDevises })

  return (
    <NouvelleOperation type={onglet} types={TYPES} choisir={choisir}>
      <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
      <EtatRequete requete={devises} chargement="" />
      {comptes.data?.elements.length === 0 && (
        <p role="status">Aucun compte actif. <Link to="/comptes/nouveau">Créer un compte</Link></p>
      )}
      {comptes.data?.elements.length > 0 && devises.data && visites.map(type => {
        const Formulaire = FORMULAIRES[type]
        return (
          <div key={type} hidden={type !== onglet}>
            <Formulaire comptes={comptes.data.elements} devises={devises.data} />
          </div>
        )
      })}
    </NouvelleOperation>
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
  const deviseDebit = paiementPartiel ? paiementDevise || devise : devise
  const montantDebit = paiementPartiel ? paiementMontant.trim() : montant.trim()
  const sources = useQuery({
    queryKey: ['sources', compteId, deviseDebit, true],
    queryFn: () => lireSources(compteId, { devise: deviseDebit, avec_restant_seulement: true }),
    enabled: Boolean(compteId && deviseDebit),
  })
  const compte = comptes.find((c) => String(c.id) === String(compteId))
  const simulation = useMutation({ mutationFn: simulerDepense })
  const demandeSimulation = { compte_id: Number(compteId), montant: montantDebit, devise: deviseDebit }
  const simulationCourante = simulation.variables?.compte_id === demandeSimulation.compte_id &&
    simulation.variables?.montant === montantDebit && simulation.variables?.devise === deviseDebit
    ? simulation : undefined
  const tauxVisible = Boolean(paiementDevise && paiementDevise !== devise)
  const peutSimuler = Boolean(compteId && montantDebit && deviseDebit)
  const saisieValide = Boolean(compteId && montant.trim() && devise && categorieId && montantDebit)
  function corpsDepense(confirmerDoublon) {
    return {
      compte_id: Number(compteId), montant, devise, categorie_id: Number(categorieId), nature,
      description: description.trim() || undefined,
      ...(confirmerDoublon ? { confirmer_doublon: true } : {}),
      ...(paiementPartiel && paiementMontant.trim() ? {
        paiement_initial: {
          montant: paiementMontant.trim(),
          ...(paiementDevise ? { devise: paiementDevise } : {}),
          ...(tauxVisible && paiementTaux.trim() ? { taux: paiementTaux.trim() } : {}),
        },
      } : {}),
      ...(Object.entries(repartition).filter(([, valeur]) => valeur.trim()).length > 0
        ? { sources: Object.entries(repartition)
          .filter(([, valeur]) => valeur.trim())
          .map(([source_id, valeur]) => ({ source_id: Number(source_id), montant: valeur })) }
        : {}),
    }
  }
  const creation = useMutation({ mutationFn: (confirmerDoublon) => creerDepense(corpsDepense(confirmerDoublon)), onSuccess: () => { simulation.reset(); client.invalidateQueries({ queryKey: ['sources'] }) } })

  const peutEnregistrer = saisieValide && simulationCourante?.data?.suffisant !== false &&
    !creation.isPending && !simulation.isPending

  function modifierCompte(id) {
    setCompteId(id)
    setRepartition({})
    setPaiementDevise('')
    setPaiementTaux('')
    const suivant = comptes.find((c) => String(c.id) === String(id))
    setDevise(suivant?.devises?.[0]?.devise ?? '')
  }

  function soumettre(e) {
    e.preventDefault()
    if (!peutEnregistrer || creation.error?.code === 'DOUBLON_POTENTIEL') return
    creation.reset()
    creation.mutate(false)
  }

  const enregistrementAutorise = Boolean(peutEnregistrer && creation.error?.code !== 'DOUBLON_POTENTIEL')

  return (
    <FormulaireSaisie titre="Dépense" enCours={creation.isPending}
      resume={<RecapitulatifSaisie compte={compte} montant={montant} devise={devise} simulation={simulationCourante} />}
      onChange={() => { if (creation.isError || creation.isSuccess) creation.reset() }}
      onSubmit={soumettre}
      actions={<>
          <Bouton variante="secondaire" enCours={simulation.isPending} disabled={!peutSimuler || creation.isPending}
            onClick={() => simulation.mutate(demandeSimulation)}>Simuler</Bouton>
          <Bouton type="submit" enCours={creation.isPending} disabled={!enregistrementAutorise}>Enregistrer</Bouton>
        </>}
    >
      <GroupeSaisie titre="Compte et devise">
        <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
        <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={(code) => { setDevise(code); setRepartition({}) }} />
      </GroupeSaisie>
      <GroupeSaisie titre="Montant et paiement">
        <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
        <label className="confirmation__case">
          <input type="checkbox" checked={paiementPartiel} onChange={(e) => { setPaiementPartiel(e.target.checked); setRepartition({}) }} />
          Régler seulement une partie maintenant (le reste sera payé plus tard)
        </label>
        {paiementPartiel && (
          <>
            <Champ libelle="Montant réglé maintenant" obligatoire>
              <input value={paiementMontant} inputMode="decimal" onChange={(e) => setPaiementMontant(e.target.value)} />
            </Champ>
            <Champ libelle="Devise du premier paiement" aide="Défaut : devise de la dépense. La répartition des sources ci-dessous finance ce montant.">
              <select value={paiementDevise} onChange={(e) => { setPaiementDevise(e.target.value); setPaiementTaux(''); setRepartition({}) }}>
                <option value="">Devise de la dépense</option>
                {compte?.devises?.map(({ devise: code }) => <option key={code} value={code}>{code}</option>)}
              </select>
            </Champ>
            {tauxVisible && (
              <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
                <input value={paiementTaux} inputMode="decimal" onChange={(e) => setPaiementTaux(e.target.value)} />
              </Champ>
            )}
          </>
        )}
      </GroupeSaisie>
      <GroupeSaisie titre="Qualification">
        <Champ libelle="Catégorie" obligatoire>
          <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
            <option value="">Choisir une catégorie</option>
            {(categories.data ?? []).map((categorie) => <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>)}
          </select>
        </Champ>
        <Champ libelle="Nature" obligatoire>
          <select value={nature} onChange={(e) => setNature(e.target.value)}>
            {Object.entries(NATURES_DEPENSE).map(([valeur, texte]) => <option key={valeur} value={valeur}>{texte}</option>)}
          </select>
        </Champ>
        <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      </GroupeSaisie>
      <GroupeSaisie titre="Détails">
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      </GroupeSaisie>
      {compteId && devise && (
        <fieldset className="repartition-sources">
          <legend>Sources de financement (facultatif) · {deviseDebit}</legend>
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
      <RetourEnregistrement mutation={creation} succes="Dépense enregistrée." confirmerDoublon={() => { if (peutEnregistrer) creation.mutate(true) }} />
    </FormulaireSaisie>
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
  const enregistrementAutorise = Boolean(!creation.isPending && compteId && montant.trim() && devise && categorieId && creation.error?.code !== 'DOUBLON_POTENTIEL')

  return (
    <FormulaireSaisie titre="Revenu" enCours={creation.isPending}
      resume={<RecapitulatifSaisie compte={compte} montant={montant} devise={devise} />}
      onChange={() => { if (creation.isError || creation.isSuccess) creation.reset() }}
      onSubmit={(e) => { e.preventDefault(); if (enregistrementAutorise) creation.mutate(false) }}
      actions={<>
          <Bouton type="submit" enCours={creation.isPending} disabled={!enregistrementAutorise}>Enregistrer</Bouton>
        </>}
    >
      <GroupeSaisie titre="Compte et devise">
        <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
        <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={setDevise} />
      </GroupeSaisie>
      <GroupeSaisie titre="Montant">
        <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      </GroupeSaisie>
      <GroupeSaisie titre="Qualification">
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
      </GroupeSaisie>
      <GroupeSaisie titre="Détails">
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      </GroupeSaisie>
      <RetourEnregistrement mutation={creation} succes="Revenu enregistré." confirmerDoublon={() => { if (!creation.isPending) creation.mutate(true) }} />
    </FormulaireSaisie>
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
  const enregistrementAutorise = Boolean(!creation.isPending && sourceId && destinationId && sourceDevise && destinationDevise && montant.trim())

  return (
    <FormulaireSaisie titre="Transfert" enCours={creation.isPending}
      resume={<RecapitulatifSaisie compte={source} destination={destination} montant={montant} devise={sourceDevise} />}
      onChange={() => { if (creation.isError || creation.isSuccess) creation.reset() }}
      onSubmit={(e) => { e.preventDefault(); if (enregistrementAutorise) creation.mutate() }}
      actions={<>
          <Bouton type="submit" enCours={creation.isPending} disabled={!enregistrementAutorise}>Enregistrer</Bouton>
        </>}
    >
      <GroupeSaisie titre="Comptes et devises">
        <ListeComptes comptes={comptes} valeur={sourceId} onChange={choisirSource} libelle="Compte source" />
        <ListeDevises devises={devises} compte={source} valeur={sourceDevise} onChange={setSourceDevise} libelle="Devise source" />
        <ListeComptes comptes={comptes} valeur={destinationId} onChange={choisirDestination} libelle="Compte destination" />
        <ListeDevises devises={devises} compte={destination} valeur={destinationDevise} onChange={setDestinationDevise} libelle="Devise destination" />
      </GroupeSaisie>
      <GroupeSaisie titre="Montant">
        <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      </GroupeSaisie>
      <GroupeSaisie titre="Détails">
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      </GroupeSaisie>
      <RetourEnregistrement mutation={creation} succes="Transfert enregistré." />
    </FormulaireSaisie>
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
  const enregistrementAutorise = Boolean(!creation.isPending && compteId && montant.trim() && devise)

  return (
    <FormulaireSaisie titre="À qualifier" enCours={creation.isPending}
      resume={<RecapitulatifSaisie compte={compte} montant={montant} devise={devise} />}
      onChange={() => { if (creation.isError || creation.isSuccess) creation.reset() }}
      onSubmit={(e) => { e.preventDefault(); if (enregistrementAutorise) creation.mutate() }}
      actions={<>
          <Bouton type="submit" enCours={creation.isPending} disabled={!enregistrementAutorise}>Enregistrer</Bouton>
        </>}
    >
      <p className="legende">Le mouvement modifie immédiatement le solde du compte, mais l’opération n’est comptée ni comme revenu, ni comme dépense, ni dans les budgets et analyses tant qu’elle n’est pas qualifiée.</p>
      <GroupeSaisie titre="Compte et devise">
        <ListeComptes comptes={comptes} valeur={compteId} onChange={modifierCompte} libelle="Compte" />
        <Champ libelle="Sens" obligatoire>
          <select value={sens} onChange={(e) => setSens(e.target.value)}>
            <option value="ENTREE">Entrée d’argent</option>
            <option value="SORTIE">Sortie d’argent</option>
          </select>
        </Champ>
        <ListeDevises devises={devises} compte={compte} valeur={devise} onChange={setDevise} />
      </GroupeSaisie>
      <GroupeSaisie titre="Montant">
        <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
      </GroupeSaisie>
      <GroupeSaisie titre="Détails">
        <Champ libelle="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Champ>
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
        <Champ libelle="Note"><input value={note} onChange={(e) => setNote(e.target.value)} /></Champ>
      </GroupeSaisie>
      <RetourEnregistrement mutation={creation} succes="Opération « À qualifier » enregistrée." />
      {creation.isSuccess && <Link to="/a-qualifier">Voir les opérations à qualifier</Link>}
    </FormulaireSaisie>
  )
}
