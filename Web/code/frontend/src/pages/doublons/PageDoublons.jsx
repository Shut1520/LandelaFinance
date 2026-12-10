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
  const [champsReportes, setChampsReportes] = useState([])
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

  function decider(paire, valeur, champs = []) {
    decision.mutate({
      operation_a_id: paire.operation_a.id,
      operation_b_id: paire.operation_b.id,
      decision: valeur,
      ...(valeur === 'FUSIONNEE' && champs.length > 0 ? { champs_a_reporter: champs } : {}),
    })
  }

  function basculerChamp(champ, coche) {
    setChampsReportes((actuels) => (coche
      ? [...new Set([...actuels, champ])]
      : actuels.filter((c) => c !== champ)))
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
          {paire.description_similaire && (
            <p className="legende">Description similaire : le signalement est renforcé.</p>
          )}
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
            <Bouton disabled={decision.isPending} onClick={() => { setChampsReportes([]); setAFusionner(paire) }}>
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
        onConfirmer={() => aFusionner && decider(aFusionner, 'FUSIONNEE', champsReportes)}
      >
        <p>
          L’opération comparée sera annulée et marquée comme doublon de l’opération conservée.
          L’opération conservée ne change pas, notamment son montant. Cette annulation est traçable dans l’historique.
        </p>
        {aFusionner && (
          <fieldset className="doublon-report">
            <legend>Informations de l’opération comparée à reporter sur l’opération conservée</legend>
            <label className="confirmation__case">
              <input
                type="checkbox"
                checked={champsReportes.includes('NOTE')}
                onChange={(e) => basculerChamp('NOTE', e.target.checked)}
              /> Note
            </label>
            {aFusionner.operation_b.description && (
              <label className="confirmation__case">
                <input
                  type="checkbox"
                  checked={champsReportes.includes('DESCRIPTION')}
                  onChange={(e) => basculerChamp('DESCRIPTION', e.target.checked)}
                /> Description
              </label>
            )}
            {aFusionner.operation_b.categorie && (
              <label className="confirmation__case">
                <input
                  type="checkbox"
                  checked={champsReportes.includes('CATEGORIE')}
                  onChange={(e) => basculerChamp('CATEGORIE', e.target.checked)}
                /> Catégorie
              </label>
            )}
            {aFusionner.operation_b.nature && (
              <label className="confirmation__case">
                <input
                  type="checkbox"
                  checked={champsReportes.includes('NATURE')}
                  onChange={(e) => basculerChamp('NATURE', e.target.checked)}
                /> Nature
              </label>
            )}
            <p className="legende">Seuls les champs remplis sur l’opération comparée peuvent être reportés.</p>
          </fieldset>
        )}
        {decision.isError && <p className="bandeau-erreur" role="alert">{messageErreur(decision.error)}</p>}
      </ConfirmDialog>
    </section>
  )
}
