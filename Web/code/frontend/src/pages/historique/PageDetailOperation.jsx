import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams, Link, useLocation } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, listerComptes, lireSources } from '../../services/comptes.js'
import {
  CLES_HISTORIQUE, annulerOperation, lireOperation, lireDependances, modifierOperation, reaffecterSources,
} from '../../services/historique.js'
import { creerPaiement, creerRemboursementDepense } from '../../services/saisie.js'
import { DEVISES, formaterDate, libelle, messageErreur, TYPES_OPERATION, TYPES_SOURCE_FINANCEMENT } from '../../utils/libelles.js'
import './Historique.css'

export default function PageDetailOperation() {
  const id = Number(useParams().id)
  const { state } = useLocation()
  useTitrePage('Détail de l’opération')
  const client = useQueryClient()
  const detail = useQuery({ queryKey: CLES_HISTORIQUE.detail(id), queryFn: () => lireOperation(id) })
  const dependances = useQuery({ queryKey: ['operations', 'dependances', id], queryFn: () => lireDependances(id), enabled: detail.isSuccess })
  const [description, setDescription] = useState('')
  const [montant, setMontant] = useState('')
  const [motif, setMotif] = useState('')
  const [edition, setEdition] = useState(false)
  const [aAnnuler, setAAnnuler] = useState(false)
  const [confirmation, setConfirmation] = useState(false)
  const [reaffectationOuverte, setReaffectationOuverte] = useState(false)
  const [allocations, setAllocations] = useState([])
  const [motifReaffectation, setMotifReaffectation] = useState('')
  const [paiementOuvert, setPaiementOuvert] = useState(false)
  const [paiementMontant, setPaiementMontant] = useState('')
  const [paiementDevise, setPaiementDevise] = useState('')
  const [paiementTaux, setPaiementTaux] = useState('')
  const [paiementDate, setPaiementDate] = useState('')
  const [remboursementOuvert, setRemboursementOuvert] = useState(false)
  const [rembCompte, setRembCompte] = useState('')
  const [rembMontant, setRembMontant] = useState('')
  const [rembDevise, setRembDevise] = useState('')
  const [rembDate, setRembDate] = useState('')
  const [rembTaux, setRembTaux] = useState('')
  const [rembExcedent, setRembExcedent] = useState('REFUSER')
  const operation = detail.data?.operation
  const paiementsDetail = detail.data?.paiements ?? []
  const montantRegle = paiementsDetail.reduce((total, p) => total + Number(p.montant.montant), 0)
  const decimalesMontant = operation?.montant?.montant.includes('.')
    ? operation.montant.montant.split('.')[1].length
    : 0
  const restantAPayer = operation ? Number(operation.montant.montant) - montantRegle : 0
  const restantServeur = detail.data?.restant_a_payer ?? null
  const remboursements = detail.data?.remboursements ?? []
  const montantRembourse = remboursements.reduce(
    (total, r) => total + Number(r.montant_applique?.montant ?? 0), 0)
  const comptes = useQuery({
    queryKey: CLES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'actifs' }),
    enabled: operation?.type_operation === 'DEPENSE' && remboursementOuvert,
  })
  const sources = useQuery({
    queryKey: CLES.sources(operation?.compte_id, {
      devise: operation?.montant?.devise,
      avec_restant_seulement: false,
    }),
    queryFn: () => lireSources(operation.compte_id, { devise: operation.montant.devise }),
    enabled: operation?.type_operation === 'DEPENSE' && Boolean(operation.compte_id),
  })

  const modification = useMutation({
    mutationFn: () => modifierOperation(id, { description: description || undefined, montant: montant || undefined, motif_modification: motif }),
    onSuccess: (detailModifie) => {
      setEdition(false)
      client.setQueryData(CLES_HISTORIQUE.detail(id), detailModifie)
      client.invalidateQueries({ queryKey: ['operations'] })
    },
  })
  const annulation = useMutation({
    mutationFn: () => annulerOperation(id, { motif: motif.trim(), confirmation }),
    onSuccess: () => { setAAnnuler(false); client.invalidateQueries({ queryKey: ['operations'] }) },
  })
  const ajoutPaiement = useMutation({
    mutationFn: () => creerPaiement(id, {
      montant: paiementMontant.trim(),
      devise: paiementDevise || operation.montant.devise,
      ...(paiementTaux.trim() ? { taux: paiementTaux.trim() } : {}),
      ...(paiementDate ? { date_paiement: `${paiementDate}T00:00:00Z` } : {}),
    }),
    onSuccess: () => {
      setPaiementOuvert(false)
      setPaiementMontant('')
      setPaiementTaux('')
      setPaiementDate('')
      client.invalidateQueries({ queryKey: CLES_HISTORIQUE.detail(id) })
      client.invalidateQueries({ queryKey: ['operations'] })
      client.invalidateQueries({ queryKey: ['comptes'] })
      client.invalidateQueries({ queryKey: ['sources'] })
    },
  })
  const ajoutRemboursement = useMutation({
    mutationFn: () => creerRemboursementDepense(id, {
      compte_id: Number(rembCompte || operation.compte_id),
      montant: rembMontant.trim(),
      devise: rembDevise || operation.montant.devise,
      excedent: rembExcedent,
      ...(rembTaux.trim() ? { taux: rembTaux.trim() } : {}),
      ...(rembDate ? { date_operation: `${rembDate}T00:00:00Z` } : {}),
    }),
    onSuccess: () => {
      setRemboursementOuvert(false)
      setRembMontant('')
      setRembTaux('')
      setRembDate('')
      client.invalidateQueries({ queryKey: CLES_HISTORIQUE.detail(id) })
      client.invalidateQueries({ queryKey: ['operations'] })
      client.invalidateQueries({ queryKey: ['comptes'] })
      client.invalidateQueries({ queryKey: ['sources'] })
    },
  })
  const reaffectation = useMutation({
    mutationFn: () => reaffecterSources(id, {
      allocations: allocations.map(({ paiement_id, source_id, montant }) => ({
        paiement_id, source_id: Number(source_id), montant,
      })),
      motif: motifReaffectation.trim(),
    }),
    onSuccess: (detailModifie) => {
      setReaffectationOuverte(false)
      setMotifReaffectation('')
      client.setQueryData(CLES_HISTORIQUE.detail(id), detailModifie)
      client.invalidateQueries({ queryKey: ['operations'] })
      client.invalidateQueries({ queryKey: ['sources'] })
    },
  })
  function ouvrirEdition() {
    setDescription(operation.description || '')
    setMontant(operation.montant.montant)
    setMotif('')
    setEdition(true)
  }
  function ouvrirReaffectation() {
    reaffectation.reset()
    setMotifReaffectation('')
    setAllocations((detail.data?.allocations ?? []).map((allocation) => ({
      paiement_id: allocation.paiement_id,
      source_id: allocation.source_id,
      montant: allocation.montant_depense.montant,
    })))
    setReaffectationOuverte(true)
  }

  return (
    <section className="historique historique--detail">
      <Link to={{ pathname: '/transactions', search: state?.recherche ?? '' }}>Retour aux transactions</Link>
      <EtatRequete requete={detail} chargement="Chargement de l’opération…" />
      {detail.isError && <p className="bandeau-erreur" role="alert">{messageErreur(detail.error)}</p>}
      {operation && (
        <>
          <h1>Détail de l’opération</h1>
          <div className="detail-operation">
            <p><span className="legende">Date</span>{formaterDate(operation.date_operation)}</p>
            <p><span className="legende">Type</span>{libelle(TYPES_OPERATION, operation.type_operation)}</p>
            <p><span className="legende">Description</span>{operation.description || 'Sans description'}</p>
            <p><span className="legende">Montant</span><Montant {...operation.montant} /></p>
            <p><span className="legende">Statut</span>{operation.statut === 'ANNULEE' ? 'Annulée' : 'Active'}</p>
          </div>
          {operation.type_operation === 'A_QUALIFIER' && (
            <p className="legende detail-a-qualifier">
              Opération en attente de qualification : elle modifie le solde du compte, mais n’est comptée ni comme revenu, ni comme dépense, ni dans les budgets et analyses tant qu’elle n’est pas qualifiée.
            </p>
          )}
          {operation.type_operation === 'DEPENSE' && (
            <section className="detail-paiements" aria-labelledby="titre-paiements">
              <h2 id="titre-paiements">Paiements</h2>
              <p className="legende">
                Déjà réglé : <Montant montant={montantRegle.toFixed(decimalesMontant)} devise={operation.montant.devise} />
                {' '}— Restant à payer : {restantServeur
                  ? <Montant {...restantServeur} />
                  : <Montant montant={restantAPayer.toFixed(decimalesMontant)} devise={operation.montant.devise} />}
              </p>
              {paiementsDetail.length > 0 && (
                <ul>
                  {paiementsDetail.map((paiement) => (
                    <li key={paiement.id}>
                      {formaterDate(paiement.date_paiement)} — <Montant {...paiement.montant} />
                      {paiement.montant_paye && paiement.montant_paye.devise !== paiement.montant.devise && (
                        <> (payé <Montant {...paiement.montant_paye} />
                        {paiement.conversion ? `, taux ${paiement.conversion.taux}` : ''})</>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {operation.statut === 'ACTIVE' && !paiementOuvert && (
                <Bouton variante="secondaire" onClick={() => setPaiementOuvert(true)}>Ajouter un paiement</Bouton>
              )}
              {operation.statut === 'ACTIVE' && paiementOuvert && (
                <div className="detail-formulaire">
                  <Champ libelle="Montant du paiement" obligatoire>
                    <input value={paiementMontant} inputMode="decimal" onChange={(e) => setPaiementMontant(e.target.value)} />
                  </Champ>
                  <Champ libelle="Devise du paiement" aide={`Défaut : ${operation.montant.devise} (devise de la dépense).`}>
                    <select value={paiementDevise} onChange={(e) => setPaiementDevise(e.target.value)}>
                      <option value="">Devise de la dépense ({operation.montant.devise})</option>
                      {Object.keys(DEVISES).map((code) => (
                        <option key={code} value={code}>{code}</option>
                      ))}
                    </select>
                  </Champ>
                  <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
                    <input value={paiementTaux} inputMode="decimal" onChange={(e) => setPaiementTaux(e.target.value)} />
                  </Champ>
                  <Champ libelle="Date du paiement">
                    <input type="date" value={paiementDate} onChange={(e) => setPaiementDate(e.target.value)} />
                  </Champ>
                  {ajoutPaiement.isError && (
                    <p className="bandeau-erreur" role="alert">
                      {messageErreur(ajoutPaiement.error)}
                      {ajoutPaiement.error.details?.restant && (
                        <> Restant à régler : <Montant {...ajoutPaiement.error.details.restant} /></>
                      )}
                    </p>
                  )}
                  <div className="formulaire-actions">
                    <Bouton variante="secondaire" disabled={ajoutPaiement.isPending} onClick={() => setPaiementOuvert(false)}>Annuler</Bouton>
                    <Bouton
                      disabled={ajoutPaiement.isPending || !paiementMontant.trim()}
                      onClick={() => ajoutPaiement.mutate()}
                    >
                      {ajoutPaiement.isPending ? 'Enregistrement…' : 'Enregistrer le paiement'}
                    </Bouton>
                  </div>
                </div>
              )}
            </section>
          )}
          {operation.type_operation === 'DEPENSE' && (
            <section className="detail-remboursements" aria-labelledby="titre-remboursements">
              <h2 id="titre-remboursements">Remboursements</h2>
              <p className="legende">
                Montant brut : <Montant {...operation.montant} />
                {' '}— remboursé : <Montant montant={montantRembourse.toFixed(decimalesMontant)} devise={operation.montant.devise} />
                {' '}— dépense nette : {detail.data.depense_nette
                  ? <Montant {...detail.data.depense_nette} />
                  : <Montant montant={(Number(operation.montant.montant) - montantRembourse).toFixed(decimalesMontant)} devise={operation.montant.devise} />}
              </p>
              <p className="legende">Un remboursement est lié à cette dépense : il réduit la dépense nette sans être un revenu.</p>
              {remboursements.length > 0 && (
                <ul>
                  {remboursements.map((remboursement) => (
                    <li key={remboursement.operation_id}>
                      {formaterDate(remboursement.date_operation)} — reçu <Montant {...remboursement.montant} />
                      {' '}— appliqué <Montant {...remboursement.montant_applique} />
                    </li>
                  ))}
                </ul>
              )}
              {operation.statut === 'ACTIVE' && !remboursementOuvert && (
                <Bouton variante="secondaire" onClick={() => setRemboursementOuvert(true)}>Enregistrer un remboursement reçu</Bouton>
              )}
              {operation.statut === 'ACTIVE' && remboursementOuvert && (
                <div className="detail-formulaire">
                  <Champ libelle="Compte de destination" obligatoire>
                    <select value={rembCompte} onChange={(e) => setRembCompte(e.target.value)}>
                      <option value="">Compte de la dépense</option>
                      {comptes.data?.elements.map((compte) => (
                        <option key={compte.id} value={compte.id}>{compte.nom}</option>
                      ))}
                    </select>
                  </Champ>
                  <Champ libelle="Montant reçu" obligatoire>
                    <input value={rembMontant} inputMode="decimal" onChange={(e) => setRembMontant(e.target.value)} />
                  </Champ>
                  <Champ libelle="Devise du remboursement" aide={`Défaut : ${operation.montant.devise}.`}>
                    <select value={rembDevise} onChange={(e) => setRembDevise(e.target.value)}>
                      <option value="">Devise de la dépense ({operation.montant.devise})</option>
                      {Object.keys(DEVISES).map((code) => (
                        <option key={code} value={code}>{code}</option>
                      ))}
                    </select>
                  </Champ>
                  <Champ libelle="Date du remboursement">
                    <input type="date" value={rembDate} onChange={(e) => setRembDate(e.target.value)} />
                  </Champ>
                  <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
                    <input value={rembTaux} inputMode="decimal" onChange={(e) => setRembTaux(e.target.value)} />
                  </Champ>
                  <Champ libelle="Si le remboursement dépasse le restant remboursable">
                    <select value={rembExcedent} onChange={(e) => setRembExcedent(e.target.value)}>
                      <option value="REFUSER">Refuser le remboursement</option>
                      <option value="QUALIFIER">Qualifier l’excédent (« À qualifier »)</option>
                    </select>
                  </Champ>
                  {ajoutRemboursement.isError && (
                    <p className="bandeau-erreur" role="alert">
                      {messageErreur(ajoutRemboursement.error)}
                      {ajoutRemboursement.error.details?.restant_remboursable && (
                        <> Restant remboursable : <Montant {...ajoutRemboursement.error.details.restant_remboursable} /></>
                      )}
                      {ajoutRemboursement.error.details?.excedent && (
                        <> — excédent : <Montant {...ajoutRemboursement.error.details.excedent} /></>
                      )}
                    </p>
                  )}
                  <div className="formulaire-actions">
                    <Bouton variante="secondaire" disabled={ajoutRemboursement.isPending} onClick={() => setRemboursementOuvert(false)}>Annuler</Bouton>
                    <Bouton
                      disabled={ajoutRemboursement.isPending || !rembMontant.trim()}
                      onClick={() => ajoutRemboursement.mutate()}
                    >
                      {ajoutRemboursement.isPending ? 'Enregistrement…' : 'Enregistrer le remboursement'}
                    </Bouton>
                  </div>
                </div>
              )}
            </section>
          )}
          {operation.type_operation === 'DEPENSE' && (detail.data.allocations?.length ?? 0) > 0 && (
            <section className="detail-sources" aria-labelledby="titre-sources">
              <h2 id="titre-sources">Financement</h2>
              <ul>
                {detail.data.allocations.map((allocation, index) => {
                  const source = sources.data?.find((element) => element.id === allocation.source_id)
                  const libelle = source?.description || TYPES_SOURCE_FINANCEMENT[source?.nature_source] || 'Source'
                  return (
                    <li key={`${allocation.paiement_id}-${index}`}>
                      {libelle} — <Montant {...allocation.montant_depense} />
                    </li>
                  )
                })}
              </ul>
              {operation.statut === 'ACTIVE' && (
                <Bouton variante="secondaire" onClick={ouvrirReaffectation}>Réaffecter les sources</Bouton>
              )}
            </section>
          )}
          {operation.statut === 'ACTIVE' && (
            <div className="formulaire-actions">
              <Bouton variante="secondaire" onClick={ouvrirEdition}>Modifier</Bouton>
              <Bouton variante="danger" onClick={() => { setMotif(''); setConfirmation(false); setAAnnuler(true) }}>Annuler l’opération</Bouton>
            </div>
          )}
        </>
      )}

      <ConfirmDialog ouvert={edition} titre="Modifier l’opération" libelleConfirmer="Modifier" enCours={modification.isPending}
        confirmationPossible={motif.trim().length > 0}
        onAnnuler={() => setEdition(false)} onConfirmer={() => modification.mutate()}>
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
        <Champ libelle="Montant" obligatoire><input value={montant} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} /></Champ>
        <Champ libelle="Motif de modification" obligatoire><input value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} /></Champ>
        {modification.isError && <p className="bandeau-erreur" role="alert">{messageErreur(modification.error)}</p>}
      </ConfirmDialog>

      <ConfirmDialog ouvert={aAnnuler} titre="Annuler définitivement l’opération ?" libelleConfirmer="Annuler définitivement"
        confirmationPossible={confirmation && motif.trim().length > 0} enCours={annulation.isPending}
        onAnnuler={() => setAAnnuler(false)} onConfirmer={() => annulation.mutate()}>
        {dependances.data?.effets.map((effet) => <p key={effet}>{effet}</p>)}
        <Champ libelle="Motif" obligatoire><input value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} /></Champ>
        <label className="confirmation__case"><input type="checkbox" checked={confirmation} onChange={(e) => setConfirmation(e.target.checked)} /> Je confirme que cette annulation est irréversible.</label>
        {annulation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(annulation.error)}</p>}
      </ConfirmDialog>

      <ConfirmDialog
        ouvert={reaffectationOuverte}
        titre="Réaffecter les sources"
        libelleConfirmer="Enregistrer la réaffectation"
        enCours={reaffectation.isPending}
        confirmationPossible={motifReaffectation.trim().length > 0 && !sources.isPending && !sources.isError}
        onAnnuler={() => setReaffectationOuverte(false)}
        onConfirmer={() => { if (!reaffectation.isPending) reaffectation.mutate() }}
      >
        <p>Choisissez une source pour chaque part du paiement. Les montants totaux restent inchangés.</p>
        <EtatRequete requete={sources} chargement="Chargement des sources…" />
        {allocations.map((allocation, index) => (
          <div className="repartition-sources__ligne" key={`${allocation.paiement_id}-${index}`}>
            <Champ libelle={`Source de l’allocation ${index + 1}`}>
              <select
                value={allocation.source_id}
                onChange={(e) => setAllocations((actuelles) => actuelles.map((element, position) => (
                  position === index ? { ...element, source_id: e.target.value } : element
                )))}
              >
                {sources.data?.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.description || TYPES_SOURCE_FINANCEMENT[source.nature_source]} — restant {source.restant.montant} {source.restant.devise}
                  </option>
                ))}
              </select>
            </Champ>
            <p className="legende">Montant : {allocation.montant} {operation?.montant.devise}</p>
          </div>
        ))}
        <Champ libelle="Motif de réaffectation" obligatoire>
          <input value={motifReaffectation} maxLength={500} onChange={(e) => setMotifReaffectation(e.target.value)} />
        </Champ>
        {reaffectation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(reaffectation.error)}</p>}
      </ConfirmDialog>
    </section>
  )
}
