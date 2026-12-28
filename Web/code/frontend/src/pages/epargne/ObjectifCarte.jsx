import { useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import { FormulaireModification, FormulaireOperation } from './FormulairesEpargne.jsx'

const TONS = { EN_COURS: 'info', ATTEINT: 'succes', ABANDONNE: 'neutre' }

function mutationObjectif(action, id, type) {
  const active = action.variables?.id === id && action.variables?.type === type
  return {
    isPending: active && action.isPending,
    isSuccess: active && action.isSuccess,
    isError: active && action.isError,
    error: active ? action.error : undefined,
    reset: () => { if (active && !action.isPending) action.reset() },
    envoyer: (corps, { cle, onSuccess }) => action.mutate({ id, type, corps, cle }, { onSuccess }),
  }
}

export default function ObjectifCarte({ objectif, compteEpargne, comptesDisponibles, libelleStatut, action, enCours }) {
  const [abandonOuvert, ouvrirAbandon] = useState(false)
  const [motif, saisirMotif] = useState('')
  const abandon = mutationObjectif(action, objectif.id, 'ABANDON')
  const enSuivi = objectif.statut === 'EN_COURS'
  const retraitPossible = Number(objectif.epargne.montant) > 0
  const progression = Number(objectif.progression_pct)
  const depasse = Number(objectif.epargne.montant) > Number(objectif.cible.montant)
  const comptesRetrait = comptesDisponibles?.filter(compte =>
    compte.devises.some(item => item.devise === objectif.cible.devise))
  const projection = objectif.projection
  const titre = `titre-objectif-${objectif.id}`

  return (
    <Carte className="epargne__objectif" aria-labelledby={titre}>
      <header>
        <div>
          <h3 id={titre}>{objectif.nom}</h3>
          {compteEpargne && <p className="legende">{compteEpargne.nom}</p>}
        </div>
        <Badge ton={TONS[objectif.statut]}>{libelleStatut}</Badge>
      </header>
      <div className="epargne__progression">
        <p><Montant {...objectif.epargne} /> sur <Montant {...objectif.cible} /></p>
        <progress max={100} value={Math.min(100, Math.max(0, progression))}
          aria-label={`Progression de ${objectif.nom}`} />
        <p className="legende">{objectif.progression_pct.replace('.', ',')} % de la cible{depasse ? ' · Objectif dépassé' : ''}</p>
      </div>
      {(objectif.date_limite || projection.montant_mensuel_requis || projection.date_atteinte_estimee) && (
        <dl className="epargne__reperes">
          {objectif.date_limite && <div><dt>Date limite</dt><dd>{formaterDate(objectif.date_limite)}</dd></div>}
          {projection.montant_mensuel_requis && (
            <div><dt>À épargner par mois</dt><dd><Montant {...projection.montant_mensuel_requis} /></dd></div>
          )}
          {projection.date_atteinte_estimee && (
            <div><dt>Date estimée d’atteinte</dt><dd>{formaterDate(projection.date_atteinte_estimee)}</dd></div>
          )}
        </dl>
      )}
      {objectif.description && <p className="epargne__description">{objectif.description}</p>}

      <div className="epargne__actions">
        {objectif.statut !== 'ABANDONNE' && (
          <FormulaireOperation mode="CONTRIBUTION" objectif={objectif} comptes={comptesDisponibles}
            mutation={mutationObjectif(action, objectif.id, 'CONTRIBUTION')} enCours={enCours} />
        )}
        {retraitPossible && (
          <FormulaireOperation mode="RETRAIT" objectif={objectif} comptes={comptesRetrait}
            mutation={mutationObjectif(action, objectif.id, 'RETRAIT')} enCours={enCours} />
        )}
        {enSuivi && (
          <>
            <FormulaireModification objectif={objectif} mutation={mutationObjectif(action, objectif.id, 'MODIFICATION')} enCours={enCours} />
            <Bouton variante="danger" aria-disabled={enCours || undefined} onClick={() => {
              if (enCours) return
              abandon.reset()
              saisirMotif('')
              ouvrirAbandon(true)
            }}>Abandonner</Bouton>
          </>
        )}
      </div>

      <details className="epargne__historique">
        <summary>Historique ({objectif.historique.length})</summary>
        {objectif.historique.length === 0 ? <p className="legende">Aucune opération enregistrée.</p> : (
          <ul role="list">
            {objectif.historique.map(operation => (
              <li key={operation.operation_id}>
                <span>
                  <time dateTime={operation.date_operation} className="legende">{formaterDate(operation.date_operation)}</time>
                  {' · '}{operation.sens === 'CONTRIBUTION' ? 'Contribution' : 'Retrait'}
                  {operation.statut === 'ANNULEE' && <span className="legende"> · Annulée</span>}
                </span>
                <Montant {...operation.montant} />
              </li>
            ))}
          </ul>
        )}
      </details>

      <ConfirmDialog ouvert={abandonOuvert} focusSurTitre titre={`Abandonner « ${objectif.nom} » ?`}
        libelleConfirmer="Confirmer l’abandon" enCours={abandon.isPending} onAnnuler={() => ouvrirAbandon(false)}
        onConfirmer={() => {
          if (!enCours) abandon.envoyer(motif.trim() ? { motif: motif.trim() } : {}, {
            onSuccess: () => ouvrirAbandon(false),
          })
        }}>
        <p>Les fonds restent sur le compte d’épargne. Vous pourrez toujours les retirer par transfert.</p>
        <Champ libelle="Motif (facultatif)" erreur={abandon.error?.champs?.motif}>
          <textarea maxLength={500} rows={2} value={motif} disabled={abandon.isPending}
            onChange={e => { abandon.reset(); saisirMotif(e.target.value) }} />
        </Champ>
        {abandon.isError && !abandon.error?.champs?.motif && <Alerte ton="danger">{messageErreur(abandon.error)}</Alerte>}
      </ConfirmDialog>
    </Carte>
  )
}
