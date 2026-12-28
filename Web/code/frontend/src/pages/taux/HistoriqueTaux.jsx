import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { formaterDate } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'

export default function HistoriqueTaux({ requete, periode, choisirPeriode, erreurPeriode }) {
  const lignes = requete.data?.pages.flatMap(page => page.elements) ?? []
  const champs = requete.error?.champs ?? {}
  const pagination = requete.hasNextPage || (requete.data?.pages.length ?? 0) > 1
  const bloque = requete.isFetching || !requete.hasNextPage

  return (
    <Carte balise="section" className="taux__historique" aria-labelledby="titre-historique">
      <h2 id="titre-historique">Historique des taux</h2>
      <ChoixPeriode valeur={periode} onChange={choisirPeriode} erreurs={champs} />
      {erreurPeriode ? <p className="legende" role="status">{erreurPeriode}</p> : (
        <>
          {Object.keys(champs).length === 0 && <EtatRequete requete={requete} chargement="Chargement de l’historique…" />}
          {requete.isError && requete.data && !requete.isFetchNextPageError && (
            <p className="legende" role="status">Dernier historique chargé. L’actualisation a échoué.</p>
          )}
          {requete.data && !lignes.length && <EtatVide>Aucun taux fixé sur cette période.</EtatVide>}
          {lignes.length > 0 && (
            <>
              <p className="legende">Valeurs en CDF pour 1 USD</p>
              <ol className="historique-taux" role="list" aria-label="Versions du taux">
                {lignes.map(t => (
                  <li key={t.id}>
                    <time dateTime={t.fixe_le} className="legende">{formaterDate(t.fixe_le)}</time>
                    <span className="historique-taux__valeur">
                      {t.ancien_taux ? `${formaterTaux(t.ancien_taux)} → ${formaterTaux(t.taux)}` : `Départ à ${formaterTaux(t.taux)}`}
                    </span>
                    <span className="legende">{t.motif ?? (t.ancien_taux ? '' : 'Initialisation')}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {requete.isFetchNextPageError && <Alerte ton="danger">Impossible de charger les taux suivants.</Alerte>}
          {pagination && (
            <div className="taux__actions">
              <Bouton variante="secondaire" aria-disabled={bloque || undefined}
                onClick={() => { if (!bloque) requete.fetchNextPage() }}>
                {requete.hasNextPage ? 'Afficher plus' : 'Fin des résultats'}
              </Bouton>
              {requete.isFetchingNextPage && <p className="legende" role="status">Chargement des taux suivants…</p>}
            </div>
          )}
        </>
      )}
    </Carte>
  )
}
