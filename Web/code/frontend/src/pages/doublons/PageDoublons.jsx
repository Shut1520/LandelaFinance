import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_SAISIE_AVANCEE, deciderDoublon, listerDoublons } from '../../services/saisie.js'
import { formaterDate, libelle, messageErreur, TYPES_OPERATION } from '../../utils/libelles.js'
import './Doublons.css'

function OperationComparee({ operation, titre }) {
  return (
    <div className="doublon-operation">
      <p className="legende">{titre}</p>
      <p><span className="legende">Type</span> {libelle(TYPES_OPERATION, operation.type_operation)}</p>
      <p><span className="legende">Date</span> {formaterDate(operation.date_operation)}</p>
      <p><span className="legende">Description</span> {operation.description || 'Sans description'}</p>
      <p><span className="legende">Montant</span> <Montant {...operation.montant} /></p>
      <Link to={`/transactions/${operation.id}`}>Voir le détail</Link>
    </div>
  )
}

export default function PageDoublons() {
  useTitrePage('Doublons potentiels')
  const client = useQueryClient()
  const [aFusionner, setAFusionner] = useState(null)
  const doublons = useQuery({ queryKey: CLES_SAISIE_AVANCEE.doublons(), queryFn: listerDoublons })
  const decision = useMutation({
    mutationFn: (corps) => deciderDoublon(corps),
    onSuccess: () => {
      setAFusionner(null)
      client.invalidateQueries({ queryKey: CLES_SAISIE_AVANCEE.doublons() })
      client.invalidateQueries({ queryKey: ['operations'] })
      client.invalidateQueries({ queryKey: ['comptes'] })
    },
  })

  function decider(paire, valeur) {
    decision.mutate({
      operation_a_id: paire.operation_a.id,
      operation_b_id: paire.operation_b.id,
      decision: valeur,
    })
  }

  return (
    <section className="doublons">
      <h1>Doublons potentiels</h1>
      <p className="legende">
        Ces paires d’opérations se ressemblent (même type, même compte, même montant, dates proches).
        Il ne s’agit que d’un signalement : aucune opération n’est annulée automatiquement.
      </p>
      <EtatRequete requete={doublons} chargement="Chargement des doublons potentiels…" />
      {doublons.isError && <p className="bandeau-erreur" role="alert">{messageErreur(doublons.error)}</p>}
      {doublons.data?.length === 0 && <p>Aucun doublon potentiel en attente.</p>}
      {decision.isError && !aFusionner && (
        <p className="bandeau-erreur" role="alert">{messageErreur(decision.error)}</p>
      )}
      {doublons.data?.map((paire) => (
        <article className="doublon-carte" key={`${paire.operation_a.id}-${paire.operation_b.id}`}>
          <h2>Doublon potentiel</h2>
          <div className="doublon-comparaison">
            <OperationComparee operation={paire.operation_a} titre="Opération conservée" />
            <OperationComparee operation={paire.operation_b} titre="Opération comparée" />
          </div>
          <div className="formulaire-actions">
            <Bouton
              variante="secondaire"
              disabled={decision.isPending}
              onClick={() => decider(paire, 'LEGITIME')}
            >
              C’est légitime
            </Bouton>
            <Bouton disabled={decision.isPending} onClick={() => setAFusionner(paire)}>
              Fusionner
            </Bouton>
          </div>
        </article>
      ))}

      <ConfirmDialog
        ouvert={aFusionner !== null}
        titre="Fusionner ce doublon ?"
        libelleConfirmer="Fusionner"
        enCours={decision.isPending}
        onAnnuler={() => setAFusionner(null)}
        onConfirmer={() => aFusionner && decider(aFusionner, 'FUSIONNEE')}
      >
        <p>
          L’opération comparée sera annulée et marquée comme doublon de l’opération conservée.
          L’opération conservée ne change pas, notamment son montant. Cette annulation est traçable dans l’historique.
        </p>
        {decision.isError && <p className="bandeau-erreur" role="alert">{messageErreur(decision.error)}</p>}
      </ConfirmDialog>
    </section>
  )
}
