import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import { CLES_TAUX, lireHistoriqueTaux } from '../../services/taux.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'
import { parametresPeriode } from '../../utils/periodes.js'

/** Historique des taux (FXR-03), du plus récent au plus ancien ; année en cours par défaut. */
export default function HistoriqueTaux() {
  const [periode, setPeriode] = useState({ periode: 'ANNEE', debut: '', fin: '' })
  const filtres = parametresPeriode(periode)
  const historique = useInfiniteQuery({
    queryKey: CLES_TAUX.historique(filtres),
    queryFn: ({ pageParam }) => lireHistoriqueTaux({ ...filtres, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
    enabled: filtres !== null,
  })
  const lignes = historique.data?.pages.flatMap((p) => p.elements) ?? []
  const champs = historique.error?.champs ?? {}
  return (
    <section className="taux__historique" aria-labelledby="titre-historique">
      <h2 id="titre-historique">Historique des taux</h2>
      <div className="filtres"><ChoixPeriode valeur={periode} onChange={setPeriode} erreurs={champs} /></div>
      {filtres === null && <p className="legende">Choisissez les deux dates de la période.</p>}
      {historique.isError && Object.keys(champs).length === 0 && (
        <p className="bandeau-erreur" role="alert">{messageErreur(historique.error)}</p>
      )}
      {historique.data && lignes.length === 0 && <p className="legende">Aucun taux fixé sur cette période.</p>}
      {lignes.length > 0 && (
        <ol className="historique-taux">
          {lignes.map((t) => (
            <li key={t.id}>
              <span className="legende">{formaterDate(t.fixe_le)}</span>
              <span className="historique-taux__valeur">
                {t.ancien_taux ? `${formaterTaux(t.ancien_taux)} → ${formaterTaux(t.taux)}` : `Départ à ${formaterTaux(t.taux)}`}
              </span>
              <span className="legende">{t.motif ?? (t.ancien_taux ? '' : 'Initialisation')}</span>
            </li>
          ))}
        </ol>
      )}
      {historique.hasNextPage && (
        <Bouton variante="secondaire" onClick={() => historique.fetchNextPage()} disabled={historique.isFetchingNextPage}>
          Afficher plus
        </Bouton>
      )}
    </section>
  )
}
