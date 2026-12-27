import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useParams, useLocation } from 'react-router-dom'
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
import { DEVISES, messageErreur, TYPES_SOURCE_FINANCEMENT } from '../../utils/libelles.js'
import DetailOperation from './DetailOperation.jsx'
import { DialogueAnnulationTransaction } from './Transactions.jsx'

function useFocusFormulaire(ouvert) {
  const bouton = useRef(null)
  const champ = useRef(null)
  const etaitOuvert = useRef(false)
  useEffect(() => {
    if (ouvert === etaitOuvert.current) return
    etaitOuvert.current = ouvert
    if (ouvert) champ.current?.focus()
    else bouton.current?.focus()
  }, [ouvert])
  return { bouton, champ }
}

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
  const focusPaiement = useFocusFormulaire(paiementOuvert)
  const focusRemboursement = useFocusFormulaire(remboursementOuvert)
  const titre = useRef(null)
  const operation = detail.data?.operation
  const estInterdevise = operation?.type_operation === 'DEPENSE' &&
    new Set(detail.data.mouvements?.map(mouvement => mouvement.montant.devise)).size > 1
  const tauxPaiementVisible = Boolean(paiementDevise && paiementDevise !== operation?.montant.devise)
  const tauxRemboursementVisible = Boolean(rembDevise && rembDevise !== operation?.montant.devise)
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
    mutationFn: () => modifierOperation(id, {
      description,
      montant: !estInterdevise && montant !== operation.montant.montant ? montant : undefined,
      motif_modification: motif,
    }),
    onSuccess: (detailModifie) => {
      setEdition(false)
      client.setQueryData(CLES_HISTORIQUE.detail(id), detailModifie)
      client.invalidateQueries({ queryKey: ['operations'] })
    },
  })
  const annulation = useMutation({
    mutationFn: corps => annulerOperation(id, corps),
    onSuccess: () => { setAAnnuler(false); client.invalidateQueries({ queryKey: ['operations'] }) },
  })
  useEffect(() => {
    if (annulation.isSuccess && operation?.statut === 'ANNULEE') titre.current?.focus()
  }, [annulation.isSuccess, operation?.statut])
  const ajoutPaiement = useMutation({
    mutationFn: () => creerPaiement(id, {
      montant: paiementMontant.trim(),
      devise: paiementDevise || operation.montant.devise,
      ...(tauxPaiementVisible && paiementTaux.trim() ? { taux: paiementTaux.trim() } : {}),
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
      ...(tauxRemboursementVisible && rembTaux.trim() ? { taux: rembTaux.trim() } : {}),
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
    modification.reset()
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
    <DetailOperation titreRef={titre} detail={detail} recherche={state?.recherche} sources={sources}
      modifier={ouvrirEdition}
      annuler={() => { annulation.reset(); setAAnnuler(true) }}
      annulable={dependances.data?.annulable}
      reaffecter={ouvrirReaffectation}
      formulairePaiement={
        <>
          {operation?.statut === 'ACTIVE' && !paiementOuvert && (
            <Bouton ref={focusPaiement.bouton} variante="secondaire" onClick={() => { ajoutPaiement.reset(); setPaiementOuvert(true) }}>Ajouter un paiement</Bouton>
          )}
          {operation?.statut === 'ACTIVE' && paiementOuvert && (
            <div className="detail-formulaire">
              <Champ libelle="Montant du paiement" obligatoire>
                <input ref={focusPaiement.champ} value={paiementMontant} inputMode="decimal" onChange={(e) => setPaiementMontant(e.target.value)} />
              </Champ>
              <Champ libelle="Devise du paiement" aide={`Défaut : ${operation.montant.devise} (devise de la dépense).`}>
                <select value={paiementDevise} onChange={(e) => setPaiementDevise(e.target.value)}>
                  <option value="">Devise de la dépense ({operation.montant.devise})</option>
                  {Object.keys(DEVISES).map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </Champ>
              {tauxPaiementVisible && (
                <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
                  <input value={paiementTaux} inputMode="decimal" onChange={(e) => setPaiementTaux(e.target.value)} />
                </Champ>
              )}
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
        </>
      }
      formulaireRemboursement={
        <>
          {operation?.statut === 'ACTIVE' && !remboursementOuvert && (
            <Bouton ref={focusRemboursement.bouton} variante="secondaire" onClick={() => { ajoutRemboursement.reset(); setRemboursementOuvert(true) }}>Enregistrer un remboursement reçu</Bouton>
          )}
          {operation?.statut === 'ACTIVE' && remboursementOuvert && (
            <div className="detail-formulaire">
              <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
              <Champ libelle="Compte de destination" obligatoire>
                <select ref={focusRemboursement.champ} value={rembCompte} onChange={(e) => setRembCompte(e.target.value)}>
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
              {tauxRemboursementVisible && (
                <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
                  <input value={rembTaux} inputMode="decimal" onChange={(e) => setRembTaux(e.target.value)} />
                </Champ>
              )}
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
        </>
      }
    >
      <ConfirmDialog ouvert={edition} titre="Modifier l’opération" libelleConfirmer="Modifier" enCours={modification.isPending}
        confirmationPossible={motif.trim().length > 0 && (estInterdevise || montant.trim().length > 0)}
        onAnnuler={() => setEdition(false)} onConfirmer={() => modification.mutate()}>
        <Champ libelle="Description"><input value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
        <Champ libelle="Montant" obligatoire={!estInterdevise}
          aide={estInterdevise ? 'Montant en lecture seule pour une dépense réglée dans plusieurs devises.' : undefined}>
          <input value={montant} readOnly={estInterdevise} inputMode="decimal" onChange={(e) => setMontant(e.target.value)} />
        </Champ>
        <Champ libelle="Motif de modification" obligatoire><input value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} /></Champ>
        {modification.isError && <p className="bandeau-erreur" role="alert">{messageErreur(modification.error)}</p>}
      </ConfirmDialog>

      {aAnnuler && operation && (
        <DialogueAnnulationTransaction operation={operation} dependances={dependances}
          annulation={annulation} fermer={() => setAAnnuler(false)} />
      )}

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
    </DetailOperation>
  )
}
