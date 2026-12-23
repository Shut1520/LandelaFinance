import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Badge from '../../components/Badge.jsx'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import {
  CLES_ALERTES, evaluerAlertes, lireEvolutionAlerte, listerAlertes,
} from '../../services/alertes.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Alertes.css'

const TYPES = {
  BUDGET_SEUIL: 'Seuil de budget',
  BUDGET_DEPASSE: 'Budget dépassé',
  IMPULSIVES: 'Dépenses impulsives',
  AUTRE: 'Autre',
}

export default function PageAlertes() {
  useTitrePage('Alertes')
  const client = useQueryClient()
  const [statut, setStatut] = useState('')
  const [niveau, setNiveau] = useState('')
  const alertes = useQuery({
    queryKey: CLES_ALERTES.liste(statut, niveau),
    queryFn: () => listerAlertes({ statut: statut || undefined, niveau: niveau || undefined }),
  })
  const evaluation = useMutation({
    mutationFn: evaluerAlertes,
    onSuccess: () => client.invalidateQueries({ queryKey: ['alertes'] }),
  })

  return (
    <section className="alertes">
      <div className="entete-page">
        <h1>Alertes</h1>
        <Bouton variante="secondaire" disabled={evaluation.isPending} onClick={() => evaluation.mutate()}>
          {evaluation.isPending ? 'Évaluation…' : 'Évaluer maintenant'}
        </Bouton>
      </div>
      {evaluation.isError && <Alerte ton="danger">{messageErreur(evaluation.error)}</Alerte>}
      {evaluation.isSuccess && <Alerte ton="succes">Évaluation terminée.</Alerte>}

      <div className="alertes__filtres">
        <Champ libelle="Statut">
          <select value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Toutes</option>
            <option value="ACTIVE">Actives</option>
            <option value="RESOLUE">Résolues</option>
          </select>
        </Champ>
        <Champ libelle="Niveau">
          <select value={niveau} onChange={(e) => setNiveau(e.target.value)}>
            <option value="">Tous les niveaux</option>
            <option value="INFO">Information</option>
            <option value="ATTENTION">Attention</option>
            <option value="CRITIQUE">Critique</option>
          </select>
        </Champ>
      </div>

      <EtatRequete requete={alertes} chargement="Chargement des alertes…" />
      {alertes.data?.elements.length === 0 && (
        <EtatVide>Aucune alerte pour ce filtre.</EtatVide>
      )}
      <div className="alertes__liste">
        {(alertes.data?.elements ?? []).map((alerte) => (
          <article className={`alertes__alerte alertes__alerte--${alerte.niveau.toLowerCase()}`} key={alerte.id}>
            <header>
              <div>
                <h2>{TYPES[alerte.type_alerte]}</h2>
                <Badge ton={{ INFO: 'info', ATTENTION: 'attention', CRITIQUE: 'danger' }[alerte.niveau]}>{alerte.niveau}</Badge>
              </div>
              <Badge ton={alerte.statut === 'ACTIVE' ? 'info' : 'succes'}>{alerte.statut === 'ACTIVE' ? 'Active' : 'Résolue'}</Badge>
            </header>
            <p>{alerte.message}</p>
            <p className="legende">Créée le {formaterDate(alerte.creee_le)}</p>
            {alerte.resolue_le && <p className="legende">Résolue le {formaterDate(alerte.resolue_le)}</p>}
            <HistoriqueAlerte alerteId={alerte.id} />
          </article>
        ))}
      </div>
    </section>
  )
}

function HistoriqueAlerte({ alerteId }) {
  const evolution = useQuery({
    queryKey: CLES_ALERTES.evolution(alerteId),
    queryFn: () => lireEvolutionAlerte(alerteId),
  })
  return (
    <details className="alertes__historique">
      <summary>Historique</summary>
      <EtatRequete requete={evolution} chargement="Chargement…" />
      {(evolution.data ?? []).map((ligne) => (
        <p key={ligne.id}>
          {formaterDate(ligne.date_heure)} : {ligne.ancien_niveau ? `${ligne.ancien_niveau} → ` : ''}{ligne.nouveau_niveau}
          {ligne.commentaire && ` — ${ligne.commentaire}`}
        </p>
      ))}
    </details>
  )
}
