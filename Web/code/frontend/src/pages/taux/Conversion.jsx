import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import Champ from '../../components/Champ.jsx'
import Montant from '../../components/Montant.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { simulerConversion } from '../../services/taux.js'
import { DEVISES, messageErreur } from '../../utils/libelles.js'
import { formaterTaux } from '../../utils/montants.js'

const AUTRE = { USD: 'CDF', CDF: 'USD' }
const DELAI_SAISIE_MS = 300 // un calcul quand la saisie se pose, pas un par chiffre

/** Valeur recopiée après un temps de repos ; une valeur nulle passe tout de suite (effacement). */
function useValeurPosee(valeur, delai) {
  const [posee, setPosee] = useState(valeur)
  useEffect(() => {
    const minuterie = setTimeout(() => setPosee(valeur), valeur === null ? 0 : delai)
    return () => clearTimeout(minuterie)
  }, [valeur, delai])
  return valeur === null ? null : posee
}

/** Simuler une conversion (FXR-04) au taux courant : simple calcul, rien n'est enregistré. */
export default function Conversion({ tauxConnu }) {
  const [montant, setMontant] = useState(null)
  const [source, setSource] = useState('USD')
  const cible = AUTRE[source]
  const montantPose = useValeurPosee(montant, DELAI_SAISIE_MS)
  const simulation = useQuery({
    queryKey: ['taux', 'simulation', montantPose, source],
    queryFn: () => simulerConversion({ montant: montantPose, devise_source: source, devise_cible: cible }),
    enabled: tauxConnu && montantPose !== null,
    // Le résultat précédent reste affiché pendant le calcul suivant : pas de clignotement ni de relecture.
    placeholderData: (precedent, requete) => (requete?.queryKey[3] === source ? keepPreviousData(precedent) : undefined),
    retry: false,
  })
  const r = simulation.data
  const arrondi = DEVISES[cible].decimales === 0 ? 'arrondi à l’unité' : 'arrondi au centime'
  return (
    <section aria-labelledby="titre-convertir">
      <h2 id="titre-convertir">Convertir un montant</h2>
      <div className="conversion__champs">
        <Champ libelle="Montant">
          <MontantInput key={source} decimales={DEVISES[source].decimales} onChange={setMontant} disabled={!tauxConnu} />
        </Champ>
        <Champ libelle="De">
          <select value={source} onChange={(e) => { setSource(e.target.value); setMontant(null) }} disabled={!tauxConnu}>
            {Object.keys(AUTRE).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Champ>
        <Champ libelle="Vers">
          <select value={cible} onChange={(e) => { setSource(AUTRE[e.target.value]); setMontant(null) }} disabled={!tauxConnu}>
            {Object.keys(AUTRE).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Champ>
      </div>
      <div aria-live="polite">
        {!tauxConnu && <p className="legende">La conversion sera possible une fois le taux fixé.</p>}
        {simulation.isError && <p className="bandeau-erreur">{messageErreur(simulation.error)}</p>}
        {r && montantPose !== null && (
          <>
            <p className="conversion__resultat"><Montant {...r.cible} taille="grande" /></p>
            <p className="legende">Au taux de {formaterTaux(r.taux)}, {arrondi}. Simple calcul : rien n’est enregistré.</p>
          </>
        )}
      </div>
    </section>
  )
}
