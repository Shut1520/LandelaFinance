import Champ from './Champ.jsx'
import { PERIODES_CONSULTATION } from '../utils/libelles.js'
import './ChoixPeriode.css'

/**
 * Choix d'une période de consultation (contrat d'API, « Périodes »).
 * Valeur '' : période par défaut des paramètres. PERSONNALISEE affiche deux dates.
 * valeur = { periode, debut, fin } ; la requête n'est complète que si les deux dates sont là.
 */
export default function ChoixPeriode({ valeur, onChange, erreurs = {} }) {
  const changer = (modif) => onChange({ ...valeur, ...modif })
  return (
    <div className="lf-periode" role="group" aria-label="Période de consultation">
      <Champ libelle="Période" erreur={erreurs.periode}>
        <select value={valeur.periode} onChange={(e) => changer({ periode: e.target.value, debut: '', fin: '' })}>
          <option value="">Période par défaut</option>
          {Object.entries(PERIODES_CONSULTATION).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
        </select>
      </Champ>
      {valeur.periode === 'PERSONNALISEE' && (
        <>
          <Champ libelle="Du" obligatoire erreur={erreurs.debut}>
            <input type="date" value={valeur.debut} onChange={(e) => changer({ debut: e.target.value })} />
          </Champ>
          <Champ libelle="Au" obligatoire erreur={erreurs.fin}>
            <input type="date" value={valeur.fin} onChange={(e) => changer({ fin: e.target.value })} />
          </Champ>
        </>
      )}
    </div>
  )
}
