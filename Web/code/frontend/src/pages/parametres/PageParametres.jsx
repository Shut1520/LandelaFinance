import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLE_PARAMETRES, lireParametres } from '../../services/parametres.js'
import { MESSAGES_ERREUR } from '../../utils/libelles.js'
import { trierParametres } from './definitions.js'
import FormulaireMotDePasse from './FormulaireMotDePasse.jsx'
import FormulaireNotifications from './FormulaireNotifications.jsx'
import LigneParametre from './LigneParametre.jsx'
import './Parametres.css'

/** Paramètres (PAR-01, PAR-02) et mot de passe (AUT-05). Écran à dessiner (INC-08). */
export default function PageParametres() {
  useTitrePage('Paramètres')
  const parametres = useQuery({ queryKey: CLE_PARAMETRES, queryFn: lireParametres })
  return (
    <section className="parametres">
      <h1>Paramètres</h1>
      <section aria-labelledby="titre-preferences">
        <h2 id="titre-preferences">Préférences</h2>
        <p><Link to="/alertes">Consulter le centre d’alertes</Link></p>
        {parametres.isPending && <p className="legende" role="status">Chargement…</p>}
        {parametres.isError && (
          <div role="alert">
            <p className="bandeau-erreur">{MESSAGES_ERREUR[parametres.error.code] ?? parametres.error.message}</p>
            <Bouton variante="secondaire" onClick={() => parametres.refetch()}>Réessayer</Bouton>
          </div>
        )}
        {parametres.data && trierParametres(parametres.data).map((p) => (
          <LigneParametre key={p.cle} parametre={p} />
        ))}
      </section>
      <section aria-labelledby="titre-notifications">
        <h2 id="titre-notifications">Notifications externes</h2>
        <FormulaireNotifications />
      </section>
      <section aria-labelledby="titre-mot-de-passe">
        <h2 id="titre-mot-de-passe">Mot de passe</h2>
        <FormulaireMotDePasse />
      </section>
    </section>
  )
}
