import Alerte from '../../components/Alerte.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import Montant from '../../components/Montant.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { AUTRE_DEVISE } from '../../services/taux.js'
import { DEVISES, messageErreur } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'

export default function Conversion({ tauxConnu, source, choisirSource, saisirMontant, resultat, erreur, enCalcul }) {
  const cible = AUTRE_DEVISE[source]
  const arrondi = DEVISES[cible].decimales === 0 ? 'arrondi à l’unité' : 'arrondi au centime'

  return (
    <Carte balise="section" aria-labelledby="titre-convertir">
      <h2 id="titre-convertir">Convertir un montant</h2>
      <fieldset className="taux__champs conversion__champs" disabled={!tauxConnu}>
        <Champ libelle="Montant">
          <MontantInput key={source} decimales={DEVISES[source].decimales} onChange={saisirMontant} />
        </Champ>
        <Champ libelle="De">
          <select value={source} onChange={e => choisirSource(e.target.value)}>
            {Object.keys(AUTRE_DEVISE).map(code => <option key={code} value={code}>{code}</option>)}
          </select>
        </Champ>
        <Champ libelle="Vers">
          <select value={cible} onChange={e => choisirSource(AUTRE_DEVISE[e.target.value])}>
            {Object.keys(AUTRE_DEVISE).map(code => <option key={code} value={code}>{code}</option>)}
          </select>
        </Champ>
      </fieldset>
      {!tauxConnu && <p className="legende">La conversion sera possible une fois le taux fixé.</p>}
      {erreur && <Alerte ton="danger">{messageErreur(erreur)}</Alerte>}
      <div aria-live="polite">
        {enCalcul && !resultat && <p className="legende">Calcul de l’estimation…</p>}
        {resultat && (
          <div className="conversion__resultat">
            <p className="legende">Estimation</p>
            <p><Montant {...resultat.cible} taille="grande" /></p>
            <p className="legende">Au taux de {formaterTaux(resultat.taux)}, {arrondi}. Simple calcul : rien n’est enregistré.</p>
          </div>
        )}
      </div>
    </Carte>
  )
}
