import Carte from '../../components/Carte.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { formaterDate } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'
import Conversion from './Conversion.jsx'
import FormulaireTaux from './FormulaireTaux.jsx'
import HistoriqueTaux from './HistoriqueTaux.jsx'
import './Taux.css'

export default function Taux({ courant, fixation, conversion, historique }) {
  const aucun = courant.error?.code === 'TAUX_NON_INITIALISE'
  const taux = aucun ? null : courant.data

  return (
    <section className="taux" aria-labelledby="titre-page-taux">
      <h1 id="titre-page-taux">Taux de change</h1>
      <Carte balise="section" className="taux__actuel" aria-labelledby="titre-taux-actuel">
        <h2 id="titre-taux-actuel">Taux actuel</h2>
        {!aucun && <EtatRequete requete={courant} chargement="Chargement du taux actuel…" />}
        {aucun && <p>Aucun taux n’est encore fixé. Renseignez le taux de départ pour convertir entre USD et CDF.</p>}
        {taux && (
          <>
            <p className="taux__valeur">1 USD = {formaterTaux(taux.taux)} CDF</p>
            <p className="legende">
              Fixé par vous le {formaterDate(taux.fixe_le)}{taux.motif ? `, motif : « ${taux.motif} »` : ''}.
            </p>
            {courant.isError && <p className="legende" role="status">Dernier taux chargé. L’actualisation a échoué.</p>}
          </>
        )}
      </Carte>
      {(taux || aucun) && (
        <div className="taux__outils">
          <FormulaireTaux courant={taux} fixation={fixation} />
          <Conversion {...conversion} tauxConnu={Boolean(taux)} />
        </div>
      )}
      <HistoriqueTaux {...historique} />
    </section>
  )
}
