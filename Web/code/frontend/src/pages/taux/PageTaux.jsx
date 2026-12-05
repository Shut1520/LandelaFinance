import { useQuery } from '@tanstack/react-query'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_TAUX, lireTauxCourant } from '../../services/taux.js'
import { formaterDate } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'
import Conversion from './Conversion.jsx'
import FormulaireTaux from './FormulaireTaux.jsx'
import HistoriqueTaux from './HistoriqueTaux.jsx'
import './Taux.css'

/** Taux USD/CDF (FXR-01 à FXR-04) : toujours fixé par l'utilisateur, jamais mis à jour tout seul. */
export default function PageTaux() {
  useTitrePage('Taux de change')
  const courant = useQuery({ queryKey: CLES_TAUX.courant, queryFn: lireTauxCourant })
  // Aucun taux n'est un état normal du premier usage, pas une panne.
  const aucun = courant.error?.code === 'TAUX_NON_INITIALISE'
  const taux = aucun ? null : courant.data
  return (
    <section className="taux">
      <h1>Taux de change</h1>
      <section className="taux__actuel" aria-labelledby="titre-taux-actuel">
        <h2 id="titre-taux-actuel" className="legende">Taux actuel</h2>
        {!aucun && <EtatRequete requete={courant} />}
        {aucun && <p>Aucun taux n’est encore fixé. Fixez le taux de départ ci-dessous pour convertir entre USD et CDF.</p>}
        {taux && (
          <>
            <p className="taux__valeur">1 USD = {formaterTaux(taux.taux)} CDF</p>
            <p className="legende">
              Fixé par vous le {formaterDate(taux.fixe_le)}{taux.motif ? `, motif : « ${taux.motif} »` : ''}. Il ne change jamais
              tout seul, et les anciennes opérations gardent le taux de leur époque.
            </p>
          </>
        )}
      </section>
      {(taux || aucun) && (
        <div className="taux__outils">
          <FormulaireTaux courant={taux} />
          <Conversion tauxConnu={taux !== null} />
        </div>
      )}
      <HistoriqueTaux />
    </section>
  )
}
