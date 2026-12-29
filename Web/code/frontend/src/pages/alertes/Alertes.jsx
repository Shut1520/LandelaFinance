import { Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Alertes.css'

const TYPES = {
  BUDGET_SEUIL: 'Seuil de budget',
  BUDGET_DEPASSE: 'Budget dépassé',
  IMPULSIVES: 'Dépenses impulsives',
  AUTRE: 'Autre alerte',
}

const NIVEAUX = {
  INFO: { libelle: 'Information', ton: 'info', icone: Info },
  ATTENTION: { libelle: 'Attention', ton: 'attention', icone: TriangleAlert },
  CRITIQUE: { libelle: 'Critique', ton: 'danger', icone: OctagonAlert },
}

function DateAlerte({ date, avecHeure = false }) {
  const heure = avecHeure ? /[T ](\d{2}:\d{2})/.exec(date)?.[1] : null
  return <time dateTime={date}>{formaterDate(date)}{heure && ` à ${heure} UTC`}</time>
}

function HistoriqueAlerte({ titre, historique, basculer }) {
  const ouvert = historique !== undefined
  return (
    <details className="alertes__historique" open={ouvert} onToggle={e => {
      if (e.currentTarget.open !== ouvert) basculer(e.currentTarget.open)
    }}>
      <summary aria-label={`Historique · ${titre}`}>Historique</summary>
      {ouvert && (
        <>
          <EtatRequete requete={historique} chargement="Chargement de l’historique…" />
          {historique.isRefetchError && (
            <Alerte ton="attention">L’actualisation a échoué. Le dernier historique reste affiché.</Alerte>
          )}
          {historique.data?.length === 0 && <EtatVide>Aucune évolution enregistrée.</EtatVide>}
          {historique.data?.length > 0 && (
            <ol className="alertes__evolutions" role="list">
              {historique.data.map(ligne => (
                <li key={ligne.id}>
                  <p className="legende"><DateAlerte date={ligne.date_heure} avecHeure /></p>
                  <p>
                    {ligne.ancien_niveau && ligne.ancien_niveau !== ligne.nouveau_niveau && (
                      <>De {NIVEAUX[ligne.ancien_niveau].libelle} à </>
                    )}
                    <strong>{NIVEAUX[ligne.nouveau_niveau].libelle}</strong>
                  </p>
                  {ligne.commentaire && <p>{ligne.commentaire}</p>}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </details>
  )
}

function CarteAlerte({ alerte, historique, surHistorique }) {
  const titreId = useId()
  const { libelle, ton, icone: Icone } = NIVEAUX[alerte.niveau]
  const resolue = alerte.statut === 'RESOLUE'
  const titre = TYPES[alerte.type_alerte]
  return (
    <Carte className="alertes__fiche" data-niveau={alerte.niveau} aria-labelledby={titreId}>
      <header className="alertes__ligne">
        <h3 id={titreId}>{titre}</h3>
        <div className="alertes__badges">
          <Badge ton={ton}>
            <span className="alertes__niveau"><Icone className="lf-icon" aria-hidden="true" />{libelle}</span>
          </Badge>
          <Badge ton={resolue ? 'succes' : 'neutre'}>{resolue ? 'Résolue' : 'Active'}</Badge>
        </div>
      </header>
      <p>{alerte.message}</p>
      <dl className="alertes__dates legende">
        <div><dt>Créée le</dt><dd><DateAlerte date={alerte.creee_le} /></dd></div>
        {resolue && alerte.resolue_le && (
          <div><dt>Résolue le</dt><dd><DateAlerte date={alerte.resolue_le} /></dd></div>
        )}
      </dl>
      <HistoriqueAlerte titre={titre} historique={historique} basculer={ouvert => surHistorique(alerte.id, ouvert)} />
    </Carte>
  )
}

export default function Alertes({ registre, liste, filtres, surFiltres, historiques, surHistorique, evaluation, surEvaluer }) {
  const titreRegistre = useId()
  const { statut, niveau } = filtres
  return (
    <section className="alertes">
      <header className="entete-page alertes__ligne">
        <h1>Alertes</h1>
        <div className="alertes__commandes">
          <Link className="bouton bouton--lien" to="/parametres">Paramètres des alertes</Link>
          <Bouton variante="secondaire" enCours={evaluation.isPending} onClick={surEvaluer}>
            {evaluation.isPending ? 'Évaluation en cours…' : 'Évaluer les alertes'}
          </Bouton>
        </div>
      </header>
      {evaluation.isError && <Alerte ton="danger">{messageErreur(evaluation.error)}</Alerte>}
      {evaluation.isSuccess && <Alerte ton="succes">Évaluation terminée.</Alerte>}

      <fieldset className="alertes__filtres">
        <legend>Filtrer les alertes</legend>
        <Champ libelle="Statut">
          <select value={statut} onChange={e => surFiltres({ ...filtres, statut: e.target.value })}>
            <option value="">Tous les statuts</option>
            <option value="ACTIVE">Actives</option>
            <option value="RESOLUE">Résolues</option>
          </select>
        </Champ>
        <Champ libelle="Niveau">
          <select value={niveau} onChange={e => surFiltres({ ...filtres, niveau: e.target.value })}>
            <option value="">Tous les niveaux</option>
            {Object.entries(NIVEAUX).map(([code, { libelle }]) => <option value={code} key={code}>{libelle}</option>)}
          </select>
        </Champ>
      </fieldset>

      <section className="alertes__registre" aria-labelledby={titreRegistre}>
        <h2 id={titreRegistre}>Registre des alertes</h2>
        <EtatRequete requete={registre} chargement="Chargement des alertes…" />
        {registre.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Les dernières alertes restent affichées.</Alerte>}
        {registre.data && liste.length === 0 && (
          <EtatVide>{statut || niveau ? 'Aucune alerte pour ces filtres.' : 'Aucune alerte enregistrée.'}</EtatVide>
        )}
        {liste.map(alerte => (
          <CarteAlerte key={alerte.id} alerte={alerte}
            historique={historiques[alerte.id]} surHistorique={surHistorique} />
        ))}
        {registre.isFetchNextPageError && <Alerte ton="danger">{messageErreur(registre.error)}</Alerte>}
        {registre.hasNextPage && (
          <Bouton variante="secondaire" disabled={registre.isFetching} enCours={registre.isFetchingNextPage}
            onClick={() => registre.fetchNextPage()}>
            Charger plus d’alertes
          </Bouton>
        )}
      </section>
    </section>
  )
}
