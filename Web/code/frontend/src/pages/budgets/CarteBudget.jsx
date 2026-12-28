import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, formaterPourcentageServeur } from '../../utils/libelles.js'
import { ModificationBudget } from './FormulairesBudget.jsx'

function Indicateurs({ suivi, libelle, seuil }) {
  const pct = Number(suivi.consommation_pct)
  const limitePositive = Number(suivi.limite.montant) > 0
  const avecPourcentage = limitePositive && suivi.consommation_pct?.trim() && Number.isFinite(pct)
  const depasse = Number(suivi.reste.montant) < 0
  const atteint = limitePositive && Number(suivi.reste.montant) === 0
  const seuilAtteint = avecPourcentage && seuil != null && pct >= seuil
  const ton = depasse ? 'danger' : atteint || seuilAtteint ? 'attention' : 'info'

  return (
    <div className="budgets__indicateurs">
      <dl className="budgets__mesures">
        <div><dt>Limite</dt><dd><Montant {...suivi.limite} /></dd></div>
        <div><dt>Dépensé</dt><dd><Montant {...suivi.depense} /></dd></div>
        <div><dt>Restant</dt><dd><Montant {...suivi.reste} /></dd></div>
      </dl>
      <div className="budgets__ligne">
        <span className="legende">
          {avecPourcentage ? `${formaterPourcentageServeur(suivi.consommation_pct)} consommé` : 'Pourcentage indisponible'}
        </span>
        {depasse && <Badge ton="danger">Limite dépassée</Badge>}
        {!depasse && atteint && <Badge ton="attention">Limite atteinte</Badge>}
        {!depasse && !atteint && seuilAtteint && <Badge ton="attention">Seuil d’alerte atteint</Badge>}
      </div>
      {avecPourcentage && (
        <progress
          className="budgets__progression"
          aria-label={`Consommation de ${libelle}`}
          data-ton={ton}
          max="100"
          value={Math.min(100, Math.max(0, pct))}
        />
      )}
    </div>
  )
}

function LimitesVersion({ version }) {
  return (
    <>
      {version.montant_global && <p>Limite globale · <Montant {...version.montant_global} /></p>}
      {version.limites.length > 0 && (
        <dl className="budgets__limites-version">
          {version.limites.map(limite => (
            <div key={limite.categorie_id}>
              <dt>{limite.categorie}</dt>
              <dd><Montant {...limite.montant} /></dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

export default function CarteBudget({
  budget, suivi, historique, historiqueOuvert, surHistorique, surCloture,
  categories, modification, cloture,
}) {
  const actif = budget.statut === 'ACTIF'
  const versions = historiqueOuvert ? historique.data?.versions : undefined
  const periode = `${formaterDate(budget.periode_debut)} – ${formaterDate(budget.periode_fin)}`
  return (
    <Carte className="budgets__carte" aria-labelledby={`budget-${budget.id}`}>
      <header className="budgets__entete-carte">
        <h3 id={`budget-${budget.id}`}>{budget.libelle}</h3>
        <Badge ton={actif ? 'info' : 'neutre'}>{actif ? 'Actif' : 'Clôturé'}</Badge>
        <p className="legende">
          {periode} · {budget.portee === 'GLOBAL' ? 'Global' : 'Par catégorie'} · {budget.devise} · Version {budget.version.numero}
        </p>
      </header>

      <EtatRequete requete={suivi} chargement="Calcul du suivi…" />
      {suivi.data && suivi.isError && <p className="legende" role="status">Dernier suivi disponible. L’actualisation a échoué.</p>}
      {!suivi.data && <LimitesVersion version={budget.version} />}
      {suivi.data && (
        <>
          <Indicateurs suivi={suivi.data} libelle={budget.libelle} seuil={budget.seuil_alerte_pct} />
          {suivi.data.projection_fin_periode && actif && (
            <p className="legende">Projection à la fin de la période · <Montant {...suivi.data.projection_fin_periode} /></p>
          )}
          {suivi.data.par_categorie.length > 0 && (
            <ul className="budgets__categories" aria-label="Suivi par catégorie">
              {suivi.data.par_categorie.map(ligne => (
                <li key={ligne.categorie_id}>
                  <h4>{ligne.categorie}</h4>
                  <Indicateurs suivi={ligne} libelle={`${ligne.categorie} dans ${budget.libelle}`} seuil={budget.seuil_alerte_pct} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <details className="budgets__details" open={historiqueOuvert} onToggle={e => {
        if (e.currentTarget.open !== historiqueOuvert) surHistorique(budget.id, e.currentTarget.open)
      }}>
        <summary>Historique des versions</summary>
        {historiqueOuvert && (
          <>
            <EtatRequete requete={historique} chargement="Chargement des versions…" />
            {versions?.length === 0 && <EtatVide>Aucune version disponible.</EtatVide>}
            {versions?.length > 0 && (
              <ol className="budgets__versions">
                {[...versions].sort((a, b) => b.numero - a.numero).map(version => (
                  <li key={version.numero}>
                    <h4>Version {version.numero}</h4>
                    <p className="legende">
                      {formaterDate(version.valide_du)}{version.valide_au ? ` – ${formaterDate(version.valide_au)}` : ''}
                    </p>
                    {version.motif && <p>{version.motif}</p>}
                    <LimitesVersion version={version} />
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </details>

      {actif && (
        <div className="budgets__actions">
          <details className="budgets__details">
            <summary>Modifier</summary>
            {modification.isSuccess && modification.variables?.id === budget.id && (
              <p role="status">Nouvelle version enregistrée.</p>
            )}
            <ModificationBudget key={budget.version.numero} budget={budget} categories={categories} modification={modification} />
          </details>
          <Bouton variante="secondaire" onClick={() => surCloture(budget)} disabled={cloture.isPending || modification.isPending}>
            Clôturer
          </Bouton>
        </div>
      )}
    </Carte>
  )
}
