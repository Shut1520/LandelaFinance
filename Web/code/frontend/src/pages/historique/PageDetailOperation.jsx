import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_HISTORIQUE, annulerOperation, lireOperation, lireDependances, modifierOperation } from '../../services/historique.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Historique.css'

export default function PageDetailOperation() {
  const id = Number(useParams().id)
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
  const operation = detail.data?.operation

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
  function ouvrirEdition() {
    setDescription(operation.description || '')
    setMontant(operation.montant.montant)
    setMotif('')
    setEdition(true)
  }

  return (
    <section className="historique historique--detail">
      <Link to="/transactions">Retour aux transactions</Link>
      <EtatRequete requete={detail} chargement="Chargement de l’opération…" />
      {detail.isError && <p className="bandeau-erreur" role="alert">{messageErreur(detail.error)}</p>}
      {operation && (
        <>
          <h1>Détail de l’opération</h1>
          <div className="detail-operation">
            <p><span className="legende">Date</span>{formaterDate(operation.date_operation)}</p>
            <p><span className="legende">Description</span>{operation.description || 'Sans description'}</p>
            <p><span className="legende">Montant</span><Montant {...operation.montant} /></p>
            <p><span className="legende">Statut</span>{operation.statut === 'ANNULEE' ? 'Annulée' : 'Active'}</p>
          </div>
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
    </section>
  )
}
